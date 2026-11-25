// 폴더 옮기기 중단 복구 — 관측과 판단만(ENGINE-MODEL-ROOT-EXEC-OBSERVE, 2026-11-25, Master msg_ef0e7ac95497).
// 작업 기록(createMoveJournal)·설정(createSettingsStore)을 다시 읽고, 주입한 읽기 전용 probe로 경로를 관측한 뒤
// recoverFromObservation으로 「할 일」 목록만 돌려준다. 여기서는 아무것도 옮기거나 지우거나 쓰지 않는다.
// 실제 파일 어댑터(Node fs의 stat({bigint})·realpath·표시 파일 읽기)와 수행은 다음 단계. main·gateway는 아직 부르지 않는다.
import nodePath from "node:path";
import { recoverFromObservation } from "./modelRoot.mjs";
import { recoveryInput } from "./persist.mjs";

const needsCheck = (detail) => ({ state: "failed", reason: "needs-check", detail, ops: [] });
const isMissing = (e) => e && (e.code === "ENOENT" || e.code === "ENOTDIR");
const idPart = (v) => (typeof v === "bigint" ? v >= 0n : Number.isSafeInteger(v) && v >= 0);

/**
 * 설정의 세대 — 계약: gen 칸이 없는 예전 설정은 0으로 본다(createSettingsStore.commit과 같은 규칙, 작업 기록의 genBefore도 그 값으로 시작).
 * 칸이 있는데 0 이상 안전 정수가 아니면 null(→ needs-check).
 */
export function settingsGen(settings) {
  if (settings.gen === undefined) return 0;
  return Number.isSafeInteger(settings.gen) && settings.gen >= 0 ? settings.gen : null;
}

/**
 * 경로 하나 관측 — { exists, id, marker, complete }. id = "dev:ino"(정체성).
 * probe 오류(없음 제외)·정체성 칸 없음·표시 읽기 실패는 던진다(→ needs-check).
 */
async function observeDir(probe, dir, jobId) {
  let st;
  try {
    st = await probe.stat(dir);
  } catch (e) {
    if (isMissing(e)) return { exists: false };
    throw Object.assign(new Error("state-unknown"), { detail: "state-unknown" });
  }
  if (!st || st.exists === false) return { exists: false };
  if (!idPart(st.dev) || !idPart(st.ino)) throw Object.assign(new Error("identity-missing"), { detail: "identity-missing" });
  let marker;
  let complete;
  try {
    marker = (await probe.marker(dir, jobId)) === true;
    complete = (await probe.complete(dir, jobId)) === true;
  } catch {
    throw Object.assign(new Error("state-unknown"), { detail: "state-unknown" });
  }
  return { exists: true, id: `${st.dev}:${st.ino}`, marker, complete };
}

/**
 * 다시 켤 때 복구 판단. 반환 { state: idle|recovering|failed, reason?, detail?, ops, committed? } — ops는 수행하지 않은 계획.
 * - 작업 기록 없음 → idle / 손상·모호 → needs-check
 * - 설정 손상·gen 칸 이상 → needs-check
 * - 경로 관측: 오류·정체성 없음 → needs-check, 실제 경로(realpath)로 풀었을 때 출발·대상이 같거나 상하위·두 대상이 겹침 → needs-check(path-conflict)
 * - 그 밖은 recoverFromObservation 판단(설정 교체 뒤 gen === genBefore+1·lastJob === jobId·두 경로가 대상일 때만 「저장됨」)
 */
export async function planRecovery({ settings, journal, probe, p = nodePath }) {
  const input = recoveryInput(await journal.read());
  if (input.state === "idle") return { state: "idle", ops: [] };
  if (input.state === "failed") return { ...needsCheck(input.detail ?? "journal"), ops: [] };
  const j = input.journal;
  const sr = await settings.read();
  if (sr.corrupt !== undefined) return needsCheck("settings-corrupt");
  const gen = settingsGen(sr.value);
  if (gen === null) return needsCheck("settings-gen");
  const paths = [...new Set(j.steps.flatMap((s) => [s.from, s.to]).filter((x) => typeof x === "string" && x))];
  const dirs = {};
  const reals = {};
  try {
    for (const x of paths) {
      dirs[x] = await observeDir(probe, x, j.jobId);
      if (dirs[x].exists) reals[x] = await probe.realpath(x);
    }
  } catch (e) {
    return needsCheck(e?.detail ?? "state-unknown");
  }
  // 실제 경로 겹침(정션·링크 별칭 포함) — 존재하는 것끼리만 비교
  const key = (x) => {
    let k = p.resolve(String(reals[x] ?? x));
    if (k.length > p.parse(k).root.length) k = k.replace(/[\\/]+$/, "");
    return p.sep === "\\" ? k.toLowerCase() : k;
  };
  const inside = (a, b) => {
    const ka = key(a);
    const kb = key(b);
    if (ka === kb) return true;
    const rel = p.relative(kb, ka);
    return !!rel && rel !== ".." && !rel.startsWith(`..${p.sep}`) && !rel.startsWith("../") && !p.isAbsolute(rel);
  };
  const overlap = (a, b) => inside(a, b) || inside(b, a);
  const live = (x) => typeof x === "string" && x && dirs[x]?.exists;
  for (const s of j.steps) {
    if (s.method !== "set" && live(s.from) && live(s.to) && overlap(s.from, s.to)) return needsCheck("path-conflict");
  }
  for (let a = 0; a < j.steps.length; a++)
    for (let b = a + 1; b < j.steps.length; b++) if (live(j.steps[a].to) && live(j.steps[b].to) && overlap(j.steps[a].to, j.steps[b].to)) return needsCheck("path-conflict");
  const s = sr.value;
  const observed = { settings: { gen, lastJob: s.lastJob, imageDir: s.imageDir, modelsDir: s.modelsDir }, dirs };
  return recoverFromObservation({ journal: j, observed });
}

/**
 * 내부 단조 세대(설계, 실제 실행기에서 사용 예정): 실행기는 메모리에 holdGen을 두고 상태가 「보류 아님 → 보류」로 들어갈 때마다 +1 한다.
 * 줄어들거나 되돌아가지 않으며, 게이트웨이는 선택 창 시작·반환 때 이 값이 다르면 그 선택을 무효로 한다(요청 사이 보류 포함).
 * 응답에는 내보내지 않는다. prev가 0 이상 안전 정수가 아니면 TypeError.
 */
export function nextHoldGen(prev, wasHold, isHold) {
  if (!Number.isSafeInteger(prev) || prev < 0) throw new TypeError("세대 값이 올바르지 않습니다.");
  return !wasHold && isHold ? prev + 1 : prev;
}
