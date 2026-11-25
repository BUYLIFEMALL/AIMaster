// ENGINE-STARTUP-P5-RESTART-FIXTURE — 자식 프로세스 fixture(restartRecovery.test.mjs 전용).
// 시험 전용 환경값(FMS_RESTART_FIXTURE=1)이 없으면 아무것도 하지 않고 끝난다(node --test tests/로 잡혀도 무동작).
// 모든 파일은 부모가 만든 mkdtemp 폴더(FMS_RESTART_DIR) 안의 합성 파일뿐 — 실제 모델·사용자 폴더·운영 포트 0.
//   ROLE=mover   : 실제 createMoveJournal·createSettingsStore로 폴더 옮기기 진행, FMS_RESTART_PAUSE 지점에서 멈춤(부모가 강제 종료)
//   ROLE=recover : 다시 켠 엔진처럼 실제 planRecovery + createRecoveryDispatcher로 복구, 효과(fx)와 결과를 보고 후 종료
// 합성 모델 폴더의 정체성 = 폴더 안 .id 파일 값(dev 1). 이 작업 표시 = .aimaster-move-<jobId>, 완료 표시 = .complete-<jobId>.
import { copyFile, lstat, mkdir, readdir, readFile, realpath, rename, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createMoveJournal, createSettingsStore } from "../src/persist.mjs";
import { rootMoveOps } from "../src/modelRoot.mjs";
import { planRecovery } from "../src/observe.mjs";
import { createRecoveryDispatcher } from "../src/dispatch.mjs";

if (process.env.FMS_RESTART_FIXTURE !== "1") process.exit(0);

const DIR = process.env.FMS_RESTART_DIR;
const ROLE = process.env.FMS_RESTART_ROLE;
const PAUSE = Number(process.env.FMS_RESTART_PAUSE || 0);
const say = (o) => process.stdout.write(`${JSON.stringify({ pid: process.pid, ...o })}\n`);
// P5-CONTAINMENT(Master msg_59289206ed70): 시험 루트는 실제 OS 임시 폴더 바로 아래의 진짜 폴더여야 한다
// (접두사, 실제 경로 = 받은 경로, 링크·정션 아님). 아니면 아무것도 하지 않고 종료 2.
const rootOk = async () => {
  if (!DIR || !path.isAbsolute(DIR) || !path.basename(DIR).startsWith("fms-restart-fixture-")) return false;
  try {
    const st = await lstat(DIR);
    if (!st.isDirectory() || st.isSymbolicLink()) return false;
    if ((await realpath(DIR)) !== DIR) return false;
    return (await realpath(path.dirname(DIR))) === (await realpath(os.tmpdir()));
  } catch {
    return false;
  }
};
if (!(await rootOk())) {
  say({ event: "bad-args" });
  process.exit(2);
}

const JOB = "job1";
const L = (...p) => path.join(DIR, ...p);
const P = {
  settings: L("engine-settings.json"),
  journal: L("model-root-move.json"),
  oldImg: L("old", "ImageModels"),
  oldMus: L("old", "MusicModels"),
  newImg: L("R", "ImageModels"),
  newMus: L("R", "MusicModels"),
};
const STEPS = [
  { kind: "image", method: "rename", from: P.oldImg, to: P.newImg, fromId: "1:100" },
  { kind: "music", method: "copy", from: P.oldMus, to: P.newMus, fromId: "1:200" },
];
const OPS = rootMoveOps({ ok: true, noop: false, steps: STEPS });
const fsAdapter = { readFile: (f) => readFile(f, "utf8"), writeFile, rename, rm };
const settings = createSettingsStore({ file: P.settings, fs: fsAdapter });
const journal = createMoveJournal({ file: P.journal, fs: fsAdapter });
const marker = (d) => path.join(d, `.aimaster-move-${JOB}`);
const completeMark = (d) => path.join(d, `.complete-${JOB}`);
const exists = (f) => stat(f).then(() => true, () => false);

/** 멈춤 — 부모가 강제 종료할 때까지 살아 있음 */
async function pauseAt(n) {
  if (PAUSE !== n) return;
  say({ event: "paused", at: n });
  setInterval(() => {}, 1 << 30);
  await new Promise(() => {});
}

async function mover() {
  const sv = (await settings.read()).value;
  await journal.start({ jobId: JOB, genBefore: sv.gen, steps: STEPS, ops: OPS });
  const run = async (i, fn) => {
    const o = OPS[i];
    await journal.intent(i, o.op, o.kind);
    if (o.op === "rename") await pauseAt(1); // 지점 1: 의도 기록 뒤·동작 전
    await fn();
    if (o.op === "rename") await pauseAt(2); // 지점 2: rename 뒤·done 전
    if (o.op === "commit") await pauseAt(3); // 지점 3: 설정 교체 뒤·응답(done) 전
    await journal.done(i);
  };
  await run(0, async () => {
    await mkdir(P.newMus, { recursive: true });
    await writeFile(path.join(P.newMus, ".id"), "300");
    await writeFile(marker(P.newMus), JOB);
  });
  await run(1, async () => {
    for (const f of await readdir(P.oldMus)) if (f !== ".id") await copyFile(path.join(P.oldMus, f), path.join(P.newMus, f));
  });
  await run(2, async () => {
    await mkdir(path.dirname(P.newImg), { recursive: true });
    await rename(P.oldImg, P.newImg);
  });
  await run(3, async () => writeFile(completeMark(P.newMus), JOB));
  await run(4, async () => settings.commit({ jobId: JOB, set: { imageDir: P.newImg, modelsDir: P.newMus }, genBefore: sv.gen }));
  await run(5, async () => rm(P.oldMus, { recursive: true }));
  await pauseAt(4); // 지점 4: 정리 done 뒤·기록 삭제 전
  const r = await journal.read();
  await journal.clearIfSame({ jobId: JOB, genBefore: sv.gen, fp: JSON.stringify(r.journal) });
  say({ event: "moved" });
}

// P5-CONTAINMENT: 복구가 보고 바꿀 수 있는 경로는 fixture가 만든 네 모델 폴더뿐(정확한 문자열), 부모도 루트 안 진짜 폴더
const ALLOWED = new Set([P.oldImg, P.oldMus, P.newImg, P.newMus]);
const allowed = (x) => typeof x === "string" && ALLOWED.has(x);
const outside = (why) => Object.assign(new Error(`outside-root:${why}`), { code: "OUTSIDE_ROOT" });
/** 부모 폴더 — 있으면 루트 바로 아래의 진짜 폴더(실제 경로 = 그 경로)여야, 없으면 null */
async function realParent(x) {
  const parent = path.dirname(x);
  if (path.dirname(parent) !== DIR) throw outside("parent");
  try {
    if ((await realpath(parent)) !== parent) throw outside("parent-link");
    return parent;
  } catch (e) {
    if (e.code === "ENOENT") return null;
    throw e;
  }
}
/** 대상 — 허용 목록, 부모 확인, 있으면 링크·정션 아니고 실제 경로가 그대로여야. { exists } */
async function contained(x) {
  if (!allowed(x)) throw outside("not-allowed");
  const parent = await realParent(x);
  if (!parent) return { exists: false };
  let st;
  try {
    st = await lstat(x);
  } catch (e) {
    if (e.code === "ENOENT") return { exists: false };
    throw e;
  }
  if (st.isSymbolicLink() || (await realpath(x)) !== x) throw outside("link");
  return { exists: true, dir: st.isDirectory() };
}

async function recover() {
  const probe = {
    async stat(d) {
      const c = await contained(d); // 허용 목록 밖·링크·정션 → 오류(planRecovery가 needs-check)
      if (!c.exists) return { exists: false };
      if (!c.dir) return { exists: true, dev: 1, ino: 0 };
      return { exists: true, dev: 1, ino: Number(await readFile(path.join(d, ".id"), "utf8")) };
    },
    async realpath(d) {
      const c = await contained(d);
      if (!c.exists) throw outside("missing");
      return d; // contained가 실제 경로 = d임을 확인함
    },
    marker: async (d, jobId) => (await contained(d), exists(path.join(d, `.aimaster-move-${jobId}`))),
    complete: async (d, jobId) => (await contained(d), exists(path.join(d, `.complete-${jobId}`))),
  };
  // 동작 직전 재확인 — 대상·부모가 루트 안(허용 목록·링크 없음)이 아니면 동작 0으로 오류
  const fx = {
    async rename(a, b) {
      if (!(await contained(a)).exists) throw outside("rename-source");
      if ((await contained(b)).exists || !(await realParent(b))) throw outside("rename-target");
      say({ event: "fx", op: "rename", from: path.relative(DIR, a), to: path.relative(DIR, b) });
      await rename(a, b);
    },
    async removeMarked(d, jobId) {
      if (!(await contained(d)).exists) throw outside("remove-marked");
      if (!(await exists(path.join(d, `.aimaster-move-${jobId}`)))) throw new Error("표시 없음");
      say({ event: "fx", op: "remove-marked", path: path.relative(DIR, d) });
      await rm(d, { recursive: true });
    },
    async removeOriginal(d) {
      if (!(await contained(d)).exists) throw outside("remove-original");
      say({ event: "fx", op: "remove-original", path: path.relative(DIR, d) });
      await rm(d, { recursive: true });
    },
  };
  // 동작 전 계획 전체 검사 — 하나라도 허용 목록 밖이면 할 일 0(동작·기록 삭제 0)
  const plan = async () => {
    const pl = await planRecovery({ settings, journal, probe });
    const ops = Array.isArray(pl?.ops) ? pl.ops : [];
    for (const o of ops) {
      const paths = o?.op === "rename" ? [o.from, o.to] : [o?.path];
      if (!paths.every(allowed)) return { state: "failed", reason: "needs-check", detail: "outside-root", ops: [] };
    }
    return pl;
  };
  const r = await createRecoveryDispatcher({ plan, fx, journal }).run();
  say({ event: "result", result: r });
}

say({ event: "ready" });
try {
  if (ROLE === "mover") await mover();
  else if (ROLE === "recover") await recover();
  else say({ event: "bad-role" });
  process.exit(0);
} catch (e) {
  say({ event: "error", message: String(e?.message ?? e).replaceAll(DIR, "<dir>") });
  process.exit(1);
}
