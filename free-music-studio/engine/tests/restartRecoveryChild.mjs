// ENGINE-STARTUP-P5-RESTART-FIXTURE — 자식 프로세스 fixture(restartRecovery.test.mjs 전용).
// 시험 전용 환경값(FMS_RESTART_FIXTURE=1)이 없으면 아무것도 하지 않고 끝난다(node --test tests/로 잡혀도 무동작).
// 모든 파일은 부모가 만든 mkdtemp 폴더(FMS_RESTART_DIR) 안의 합성 파일뿐 — 실제 모델·사용자 폴더·운영 포트 0.
//   ROLE=mover   : 실제 createMoveJournal·createSettingsStore로 폴더 옮기기 진행, FMS_RESTART_PAUSE 지점에서 멈춤(부모가 강제 종료)
//   ROLE=recover : 다시 켠 엔진처럼 실제 planRecovery + createRecoveryDispatcher로 복구, 효과(fx)와 결과를 보고 후 종료
// 합성 모델 폴더의 정체성 = 폴더 안 .id 파일 값(dev 1). 이 작업 표시 = .aimaster-move-<jobId>, 완료 표시 = .complete-<jobId>.
import { copyFile, mkdir, readdir, readFile, realpath, rename, rm, stat, writeFile } from "node:fs/promises";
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
if (!DIR || !path.isAbsolute(DIR) || !path.basename(DIR).startsWith("fms-restart-fixture-")) {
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

async function recover() {
  const probe = {
    async stat(d) {
      try {
        const s = await stat(d);
        if (!s.isDirectory()) return { exists: true, dev: 1, ino: 0 };
      } catch (e) {
        if (e.code === "ENOENT" || e.code === "ENOTDIR") return { exists: false };
        throw e;
      }
      return { exists: true, dev: 1, ino: Number(await readFile(path.join(d, ".id"), "utf8")) };
    },
    realpath: (d) => realpath(d),
    marker: (d, jobId) => exists(path.join(d, `.aimaster-move-${jobId}`)),
    complete: (d, jobId) => exists(path.join(d, `.complete-${jobId}`)),
  };
  const fx = {
    async rename(a, b) {
      say({ event: "fx", op: "rename", from: path.relative(DIR, a), to: path.relative(DIR, b) });
      await rename(a, b);
    },
    async removeMarked(d, jobId) {
      say({ event: "fx", op: "remove-marked", path: path.relative(DIR, d) });
      if (!(await exists(path.join(d, `.aimaster-move-${jobId}`)))) throw new Error("표시 없음");
      await rm(d, { recursive: true });
    },
    async removeOriginal(d) {
      say({ event: "fx", op: "remove-original", path: path.relative(DIR, d) });
      await rm(d, { recursive: true });
    },
  };
  const plan = () => planRecovery({ settings, journal, probe });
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
