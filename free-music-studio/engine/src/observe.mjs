// 폴더 옮기기 중단 복구 — 관측과 판단만(ENGINE-MODEL-ROOT-EXEC-OBSERVE, 2026-11-25, Master msg_ef0e7ac95497).
// 작업 기록(createMoveJournal)·설정(createSettingsStore)을 다시 읽고, 주입한 읽기 전용 probe로 경로를 관측한 뒤
// recoverFromObservation으로 「할 일」 목록만 돌려준다. 여기서는 아무것도 옮기거나 지우거나 쓰지 않는다.
// 실제 파일 어댑터(Node fs의 stat({bigint})·realpath·표시 파일 읽기)와 수행은 다음 단계. main·gateway는 아직 부르지 않는다.
import nodePath from "node:path";
import { recoverFromObservation } from "./modelRoot.mjs";
import { journalShapeOk } from "./persist.mjs";

const needsCheck = (detail) => ({ state: "failed", reason: "needs-check", detail, ops: [] });
const isMissing = (e) => e && (e.code === "ENOENT" || e.code === "ENOTDIR");
const idPart = (v) => (typeof v === "bigint" ? v >= 0n : Number.isSafeInteger(v) && v >= 0);

/**
 * 작업 기록 읽기 응답 분류 — 한 곳에서(Master msg_bb4121827a2c). 계속 진행할 수 있는 것은 둘뿐:
 *   null(정확한 없음) → absent, { journal: 검증된 정상 기록 }(다른 칸 없음) → journal.
 * 그 밖은 모두 needs-check — 손상 표식({ corrupt: 비어 있지 않은 문자열 })은 journal-<사유>,
 * 빈 값·false·null 같은 모호한 손상 표식, journal·corrupt가 함께 온 응답, 모르는 칸, 객체 아님, 모양 검사 실패.
 */
export function classifyJournalRead(jr) {
  if (jr === null) return { kind: "absent" };
  if (!jr || typeof jr !== "object" || Array.isArray(jr)) return { kind: "unknown", detail: "journal-unknown" };
  const keys = Object.keys(jr);
  const hasJ = Object.hasOwn(jr, "journal");
  const hasC = Object.hasOwn(jr, "corrupt");
  if (keys.length !== 1 || hasJ === hasC) return { kind: "unknown", detail: "journal-unknown" };
  if (hasC) return typeof jr.corrupt === "string" && jr.corrupt ? { kind: "corrupt", detail: `journal-${jr.corrupt}` } : { kind: "unknown", detail: "journal-unknown" };
  // 주입된 기록 저장소가 모양 검사를 건너뛰었어도 여기서 다시 본다 — 잘못된 steps/ops/intents는 항상 needs-check
  if (!journalShapeOk(jr.journal)) return { kind: "unknown", detail: "journal-shape" };
  return { kind: "journal", journal: jr.journal };
}

/**
 * realpath 결과를 「확정된 완전 경로」로 볼 수 있는가(Master msg_bef4bd04a0e5).
 * 윈도우: 드라이브 완전 경로(C:\… 또는 C:/…)와 서버·공유 이름이 모두 있는 UNC(\\서버\공유\…)만.
 *   볼륨 없는 루트 상대(\foo)·드라이브 상대(C:foo)·불완전 UNC(\\서버, \\서버\)는 아님.
 *   장치 경로(\\?\…, \\.\…)는 실제 어댑터가 지원을 확인하기 전까지 모호(아님).
 * POSIX: /로 시작하는 절대 경로.
 */
export function isFullRealPath(r, p = nodePath) {
  if (typeof r !== "string" || !r || r.includes("\0")) return false;
  if (p.sep !== "\\") return r.startsWith("/");
  if (/^[\\/]{2}[?.][\\/]/.test(r)) return false; // 장치 경로 — 모호
  if (/^[A-Za-z]:[\\/]/.test(r)) return true;
  const unc = /^[\\/]{2}([^\\/]+)[\\/]+([^\\/]+)/.exec(r);
  return !!unc && unc[1] !== "." && unc[1] !== "?";
}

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
  // 확정 부재는 명시적 exists:false(또는 위의 ENOENT/ENOTDIR)뿐 — null·객체 아님·exists 칸 불명은 상태 불명(Master msg_48e2935a4ee5)
  if (!st || typeof st !== "object" || Array.isArray(st)) throw Object.assign(new Error("state-unknown"), { detail: "state-unknown" });
  if (st.exists === false) return { exists: false };
  if (st.exists !== true) throw Object.assign(new Error("state-unknown"), { detail: "state-unknown" });
  if (!idPart(st.dev) || !idPart(st.ino) || typeof st.dev !== typeof st.ino) throw Object.assign(new Error("identity-missing"), { detail: "identity-missing" });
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
  // 기록·설정 읽기가 거절(권한 등)되거나 모양을 알 수 없으면 확정 부재로 보지 않고 needs-check(Master msg_48e2935a4ee5)
  let jr;
  try {
    jr = await journal.read();
  } catch {
    return needsCheck("journal-read");
  }
  const cls = classifyJournalRead(jr);
  if (cls.kind === "absent") return { state: "idle", ops: [] };
  if (cls.kind !== "journal") return needsCheck(cls.detail);
  const j = cls.journal;
  let sr;
  try {
    sr = await settings.read();
  } catch {
    return needsCheck("settings-read");
  }
  if (!sr || typeof sr !== "object") return needsCheck("settings-unknown");
  if (sr.corrupt !== undefined) return needsCheck("settings-corrupt");
  if (!sr.value || typeof sr.value !== "object" || Array.isArray(sr.value)) return needsCheck("settings-unknown");
  const gen = settingsGen(sr.value);
  if (gen === null) return needsCheck("settings-gen");
  const paths = [...new Set(j.steps.flatMap((s) => [s.from, s.to]).filter((x) => typeof x === "string" && x))];
  const dirs = {};
  const reals = {};
  try {
    for (const x of paths) {
      dirs[x] = await observeDir(probe, x, j.jobId);
      if (!dirs[x].exists) continue;
      let r;
      try {
        r = await probe.realpath(x);
      } catch {
        throw Object.assign(new Error("realpath"), { detail: "realpath-unknown" });
      }
      if (!isFullRealPath(r, p)) throw Object.assign(new Error("realpath"), { detail: "realpath-unknown" });
      reals[x] = r;
    }
  } catch (e) {
    return needsCheck(e?.detail ?? "state-unknown");
  }
  // 실제 경로 겹침(정션·링크 별칭 포함) — 존재하는 것끼리만 비교
  const key = (x) => {
    let k = p.resolve(String(reals[x]));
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
  // 전체 후보 판단: 지금 존재하는 서로 다른 경로끼리(같은 단계 출발·대상, 교차 단계 그림 출발 ↔ 음악 대상, 두 출발, 두 대상 모두)
  // 실제 경로가 같거나 상하위이거나, 정체성(dev:ino)이 같으면 별칭 — 정상 상태에서는 생길 수 없으므로 needs-check
  const live = paths.filter((x) => dirs[x].exists);
  for (let a = 0; a < live.length; a++)
    for (let b = a + 1; b < live.length; b++) {
      if (overlap(live[a], live[b])) return needsCheck("path-conflict");
      if (dirs[live[a]].id === dirs[live[b]].id) return needsCheck("identity-alias");
    }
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
