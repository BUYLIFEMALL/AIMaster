// N5 3단계 — 모델 루트 상태 스냅숏(주입형) 시험. 메모리 모의만(실제 폴더·설정·엔진 0).
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { createModelRootView, moveJournalSummary } from "../src/modelRootView.mjs";
import { createMoveJournal } from "../src/persist.mjs";
import { rootMoveOps } from "../src/modelRoot.mjs";

const p = path.win32;
const err = (code) => Object.assign(new Error(code), { code });
/** 메모리 파일 시스템: tree 경로 → "dir"(빈 폴더) | ["a.bin"](내용 있는 폴더) | "file"(일반 파일) | "broken"(끊어진 링크). 드라이브 뿌리는 폴더 */
function memFs(tree) {
  const keys = Object.keys(tree);
  const isRoot = (x) => /^[A-Za-z]:\\$/.test(x);
  const underFile = (x) => keys.some((k) => tree[k] === "file" && x.toLowerCase().startsWith(k.toLowerCase() + "\\"));
  return {
    async lstat(x) {
      if (isRoot(x)) return { isSymbolicLink: () => false, isDirectory: () => true, dev: 1n, ino: 999n };
      if (underFile(x)) throw err("ENOTDIR");
      if (!(x in tree)) throw err("ENOENT");
      const t = tree[x];
      return { isSymbolicLink: () => t === "broken", isDirectory: () => t !== "file" && t !== "broken", dev: 1n, ino: BigInt(keys.indexOf(x) + 1) };
    },
    async realpath(x) {
      if (isRoot(x)) return x; // 드라이브 뿌리는 있음
      if (underFile(x)) throw err("ENOTDIR");
      if (!(x in tree) || tree[x] === "broken") throw err("ENOENT");
      return x;
    },
    async readdir(x) {
      if (!(x in tree)) throw err("ENOENT");
      return Array.isArray(tree[x]) ? tree[x] : [];
    },
  };
}
const OLD_IMG = "C:\\Users\\u\\AppData\\Local\\AIMaster\\ImageModels";
const OLD_MUS = "C:\\Data";
function mk({ status = { ok: true, value: {} }, journal = null, moving = false, held = false, tree = {}, counts, songs = "D:\\AI-Music" } = {}) {
  const c = counts ?? { status: 0, journal: 0, moving: 0 };
  const view = createModelRootView({
    readStatus: async () => (c.status++, typeof status === "function" ? status() : status),
    bootHeld: () => held,
    journalState: async () => (c.journal++, typeof journal === "function" ? journal() : journal),
    movingNow: () => (c.moving++, moving),
    fs: memFs(tree),
    dataDir: "C:\\Data",
    localAppData: "C:\\Users\\u\\AppData\\Local",
    oldDirs: () => ({ image: OLD_IMG, music: OLD_MUS }),
    songsDir: () => songs,
    p,
  });
  return { view, c };
}

test("12절 상태 칸 — modelsTogether·outputsUnderRoot는 실제 경로 비교, move는 저널 없음+이동 없음만 idle", async () => {
  const R = "E:\\Free_AI_Model";
  // 모델 둘 다 루트 안(새 기본), 결과: 그림 기본(루트\Image_Output) 안 + 노래 D:\AI-Music 밖 → false
  let v = await mk({ status: { ok: true, value: { modelRoot: R } }, tree: { [OLD_MUS]: "dir" } }).view();
  assert.equal(v.music.dir, `${R}\\Music_Model`);
  assert.equal(v.image.dir, `${R}\\Image_Model`);
  assert.deepEqual([v.modelsTogether, v.outputsUnderRoot], [true, false]);
  assert.deepEqual({ ...v.move }, { state: "idle" });
  // 노래도 루트 안 → true
  v = await mk({ status: { ok: true, value: { modelRoot: R } }, songs: `${R}\\Music_Output` }).view();
  assert.equal(v.outputsUnderRoot, true);
  // 그림이 옛 기본(루트 밖)에 내용 → modelsTogether false
  v = await mk({ status: { ok: true, value: { modelRoot: R } }, tree: { [OLD_IMG]: ["a.gguf"] } }).view();
  assert.equal(v.modelsTogether, false);
  // 선택이 확인 필요(둘 다 내용) → modelsTogether 불명
  v = await mk({ status: { ok: true, value: { modelRoot: R } }, tree: { [OLD_IMG]: ["a"], [`${R}\\Image_Model`]: ["b"] } }).view();
  assert.equal(v.modelsTogether, undefined);
  // 노래 폴더를 모르면 outputsUnderRoot 불명
  v = await mk({ status: { ok: true, value: { modelRoot: R } }, songs: "" }).view();
  assert.equal(v.outputsUnderRoot, undefined);
  // 실제 경로가 다른 곳(정션)으로 풀리면 그 기준 — 대소문자 무시
  const view = createModelRootView({
    readStatus: async () => ({ ok: true, value: { modelRoot: R, imageDir: "d:\\link", modelsDir: `${R}\\Music_Model` } }),
    bootHeld: () => false,
    journalState: async () => null,
    movingNow: () => false,
    fs: { ...memFs({}), realpath: async (x) => (x === "d:\\link" ? "e:\\free_ai_model\\Image_Model" : x), lstat: async () => ({ isSymbolicLink: () => false, isDirectory: () => true, dev: 1n, ino: 5n }) }, // 확인된 정상 정션 — 실제 대상은 폴더
    oldDirs: () => ({ image: OLD_IMG, music: OLD_MUS }),
    songsDir: () => `${R}\\Music_Output`,
    p,
  });
  assert.equal((await view()).modelsTogether, true);
  // realpath가 ENOENT 말고 다른 오류 → 둘 다 불명
  const bad = createModelRootView({
    readStatus: async () => ({ ok: true, value: { modelRoot: R } }),
    bootHeld: () => false,
    journalState: async () => null,
    movingNow: () => false,
    fs: { ...memFs({}), realpath: async () => { throw err("EACCES"); } },
    oldDirs: () => ({ image: OLD_IMG, music: OLD_MUS }),
    songsDir: () => "D:\\M",
    p,
  });
  const bv = await bad();
  assert.deepEqual([bv.modelsTogether, bv.outputsUnderRoot], [undefined, undefined]);
  // move: 저널 기록 → 그 상태, 이동 중인데 저널 없음 → 불명
  assert.deepEqual({ ...(await mk({ journal: { state: "recovering" } }).view()).move }, { state: "recovering" });
  assert.equal((await mk({ moving: true }).view()).move, undefined);
});

test("Master 반례 — 결과 폴더가 일반 파일 아래(ENOTDIR)·끊어진 링크·폴더 아닌 대상이면 outputsUnderRoot 불명, 정상 미생성 하위는 true", async () => {
  const R = "E:\\Free_AI_Model";
  const base = { [R]: "dir" };
  const run = (tree, songs = `${R}\\Music_Output`) => mk({ status: { ok: true, value: { modelRoot: R } }, tree: { ...base, ...tree }, songs }).view();
  // 정상: 루트는 있고 결과 폴더들은 아직 없음 → 상위(루트) 기준으로 true
  assert.equal((await run({})).outputsUnderRoot, true);
  // 루트의 일반 파일 아래 output → realpath ENOTDIR → 불명
  assert.equal((await run({ [`${R}\\blocker`]: "file" }, `${R}\\blocker\\songs`)).outputsUnderRoot, undefined);
  // 끊어진 링크(lstat 링크 성공 / realpath ENOENT) → 불명
  assert.equal((await run({ [`${R}\\Music_Output`]: "broken" })).outputsUnderRoot, undefined);
  // 결과 폴더 이름의 일반 파일(실제 대상이 폴더 아님) → 불명
  assert.equal((await run({ [`${R}\\Music_Output`]: "file" })).outputsUnderRoot, undefined);
  // 모델 쪽도 같은 규칙 — 설정 imageDir이 일반 파일이면 modelsTogether 불명
  const v = await mk({ status: { ok: true, value: { modelRoot: R, imageDir: `${R}\\Image_Model` } }, tree: { ...base, [`${R}\\Image_Model`]: "file" } }).view();
  assert.equal(v.modelsTogether, undefined);
  // 권한 오류(EACCES) → 불명, 원문 오류는 밖으로 안 나감(값만 undefined)
  const denied = createModelRootView({
    readStatus: async () => ({ ok: true, value: { modelRoot: R } }),
    bootHeld: () => false,
    journalState: async () => null,
    movingNow: () => false,
    fs: { ...memFs(base), realpath: async (x) => (x.includes("Music_Output") ? Promise.reject(err("EACCES")) : x) },
    oldDirs: () => ({ image: OLD_IMG, music: OLD_MUS }),
    songsDir: () => `${R}\\Music_Output`,
    p,
  });
  const dv = await denied();
  assert.equal(dv.outputsUnderRoot, undefined);
  assert.equal(JSON.stringify(dv).includes("EACCES"), false);
});

test("Mac·Master 반례 — readStatus가 공유 객체를 주고 journalState를 기다리는 사이 원본이 바뀌어도 첫 반환 시점 값만 사용", async () => {
  const shared = { ok: true, value: { modelRoot: "E:\\Good", custom: { music: true } } };
  const jShared = { state: "idle" };
  let calls = 0;
  const view = createModelRootView({
    readStatus: async () => shared,
    bootHeld: () => false,
    journalState: async () => {
      calls += 1;
      // readStatus 반환 뒤·다음 조회 중에 원본 변경
      shared.value.modelRoot = "E:\\Bad";
      shared.value.custom.image = true;
      shared.value.imageDir = "F:\\Evil";
      return jShared;
    },
    movingNow: () => {
      jShared.state = "copying"; // 저널 요약도 반환 뒤 변경
      return false;
    },
    fs: memFs({ "E:\\Good": "dir" }),
    oldDirs: () => ({ image: OLD_IMG, music: OLD_MUS }),
    songsDir: () => "E:\\Good\\Music_Output",
    p,
  });
  const v = await view();
  assert.equal(calls, 1);
  assert.equal(v.root, "E:\\Good");
  assert.deepEqual({ ...v.custom }, { image: false, music: true });
  assert.notEqual(v.image.dir, "F:\\Evil");
  // busy와 공개 move가 같은(반환 직후) 저널 값
  assert.equal(v.busy, false);
  assert.deepEqual({ ...v.move }, { state: "idle" });
  // N4 patch도 첫 시점 사본 기준
  assert.deepEqual({ ...v.pickPatch("image", "D:\\P").patch.custom }, { music: true, image: true });
  // 반환 뒤 결과 객체도 바꿀 수 없음
  assert.equal(Object.isFrozen(v.custom) && Object.isFrozen(v.image) && Object.isFrozen(v.move), true);
  // 설정이 틀린 모양이어도 조회 횟수는 그대로(세 입력 각 1회) 뒤 hold
  const c = { status: 0, journal: 0, moving: 0 };
  const h = await mk({ status: { ok: false, why: "corrupt-parse" }, counts: c }).view();
  assert.equal(h.hold, "settings");
  assert.deepEqual([c.status, c.journal, c.moving], [1, 1, 1]);
});

test("Mac 반례 — 저널 요약 state 접근자를 한 번만 읽음: 첫 값 recovering이면 busy·move 모두 recovering", async () => {
  let reads = 0;
  const j = {};
  Object.defineProperty(j, "state", { get: () => (++reads === 1 ? "recovering" : "idle"), enumerable: true });
  const v = await mk({ journal: j }).view();
  assert.equal(reads, 1);
  assert.equal(v.busy, true);
  assert.deepEqual({ ...v.move }, { state: "recovering" });
  // 반대로 첫 값 idle이면 둘 다 idle(두 번째 값 recovering 무시)
  let r2 = 0;
  const j2 = {};
  Object.defineProperty(j2, "state", { get: () => (++r2 === 1 ? "idle" : "recovering"), enumerable: true });
  const v2 = await mk({ journal: j2 }).view();
  assert.equal(r2, 1);
  assert.deepEqual([v2.busy, v2.move.state], [false, "idle"]);
  // 문자열이 아닌 첫 값 → hold(journal)
  const j3 = {};
  Object.defineProperty(j3, "state", { get: () => 7, enumerable: true });
  assert.equal((await mk({ journal: j3 }).view()).hold, "journal");
});

test("실제 작업 기록 읽기 — 파일 없음만 idle, 유효 기록은 진행·복구(busy), 손상·모양 틀림·읽기 실패는 불명(hold)", async () => {
  const FILE = "C:\\Data\\model-root-move.json";
  const STEPS = [{ kind: "image", method: "rename", from: "C:\\Old\\ImageModels", to: "E:\\R\\ImageModels", fromId: "5:11" }];
  const valid = JSON.stringify({ jobId: "job1", genBefore: 0, steps: STEPS, ops: rootMoveOps({ ok: true, noop: false, steps: STEPS }), intents: [] });
  const journalWith = (content) =>
    createMoveJournal({
      file: FILE,
      fs: {
        async readFile(f) {
          if (content instanceof Error) throw content;
          if (content === undefined) throw err("ENOENT");
          return content;
        },
      },
    });
  assert.equal(await moveJournalSummary(journalWith(undefined)), null);
  assert.deepEqual({ ...(await moveJournalSummary(journalWith(valid))) }, { state: "recovering" });
  for (const c of ["{not json", "[]", JSON.stringify({ jobId: "x" }), err("EACCES")]) {
    await assert.rejects(moveJournalSummary(journalWith(c)));
  }
  // 스냅숏에 연결하면: 없음 → busy false·idle / 유효 → busy·recovering / 손상 → hold
  const viewWith = (content) =>
    createModelRootView({
      readStatus: async () => ({ ok: true, value: {} }),
      bootHeld: () => false,
      journalState: () => moveJournalSummary(journalWith(content)),
      movingNow: () => false,
      fs: memFs({}),
      dataDir: "C:\\Data",
      oldDirs: () => ({ image: OLD_IMG, music: OLD_MUS }),
      songsDir: () => "D:\\M",
      p,
    });
  const a = await viewWith(undefined)();
  assert.equal(a.hold, undefined, JSON.stringify(a));
  assert.deepEqual([a.busy, a.move.state], [false, "idle"]);
  const b = await viewWith(valid)();
  assert.deepEqual([b.busy, b.move.state], [true, "recovering"]);
  const c = await viewWith("{x")();
  assert.equal(c.busy, true);
  assert.ok(c.hold);
});

test("한 번씩 캡처 — 설정·저널·진행 상태를 요청당 한 번만 읽고, 같은 사본으로 N1 선택", async () => {
  const { view, c } = mk({ status: { ok: true, value: { modelRoot: "E:\\Free_AI_Model" } }, tree: { [OLD_IMG]: ["z.gguf"], [OLD_MUS]: "dir" } });
  const v = await view();
  assert.deepEqual([c.status, c.journal, c.moving], [1, 1, 1]);
  assert.equal(v.busy, false);
  assert.equal(v.root, "E:\\Free_AI_Model");
  assert.deepEqual({ ...v.custom }, { image: false, music: false });
  assert.equal(v.image.dir, OLD_IMG); // 옛 기본에 내용 → 규칙 3
  assert.equal(v.image.rule, 3);
  assert.equal(v.music.dir, "E:\\Free_AI_Model\\Music_Model"); // 둘 다 비었거나 없음 → 새 기본(규칙 6)
  assert.equal(Object.isFrozen(v), true);
});

test("루트 — 설정 modelRoot가 없으면 imageDir·modelsDir·LOCALAPPDATA 순서의 기존 기본값", async () => {
  assert.equal((await mk({ status: { ok: true, value: { imageDir: "D:\\Pics\\ImageModels" } } }).view()).root, "D:\\Pics");
  assert.equal((await mk({ status: { ok: true, value: { modelsDir: "F:\\M" } } }).view()).root, "F:\\AIMaster");
  assert.equal((await mk().view()).root, "C:\\Users\\u\\AppData\\Local\\AIMaster");
});

test("보류·바쁨 — 기동 보류·설정 불명·저널 불명·custom 형식 불명은 hold, 이동·채택 진행·진행 불명은 busy", async () => {
  assert.equal((await mk({ held: true }).view()).hold, "boot");
  for (const status of [{ ok: false, why: "corrupt-parse" }, null, { ok: true, value: [] }]) assert.equal((await mk({ status }).view()).hold, "settings");
  for (const journal of [{ state: 1 }, "x", () => { throw new Error("C:\\secret"); }]) {
    const v = await mk({ journal }).view();
    assert.equal(v.busy, true);
    assert.ok(v.hold);
  }
  assert.equal((await mk({ status: { ok: true, value: { custom: { image: "yes" } } } }).view()).hold, "custom");
  assert.equal((await mk({ journal: { state: "copying" } }).view()).busy, true);
  assert.equal((await mk({ journal: { state: "idle" } }).view()).busy, false);
  assert.equal((await mk({ moving: true }).view()).busy, true);
  assert.equal((await mk({ moving: null }).view()).busy, true); // 모르면 바쁨(기본값이 끼지 않게 null)
  // 주입이 빠지면 unwired 보류
  assert.equal((await createModelRootView({})()).hold, "unwired");
});

test("N2 계획 미리보기 — 같은 사본의 선택·custom으로, 바쁘거나 선택이 확인 필요면 409, 적용 0", async () => {
  const tree = { [OLD_IMG]: ["z.gguf"], [OLD_MUS]: ["m.bin"] };
  const v = await mk({ status: { ok: true, value: { modelsDir: "C:\\Data", custom: { music: true } } }, tree }).view();
  const plan = v.plan("E:\\Free_AI_Model", { sizes: { image: 1 }, free: () => 1e15, sameVolume: () => false });
  assert.equal(plan.ok, true);
  assert.deepEqual(plan.steps.map((s) => [s.kind, s.to]), [["image", "E:\\Free_AI_Model\\Image_Model"]]); // 따로 고른 음악은 빠짐
  const busy = await mk({ moving: true, tree }).view();
  assert.equal(busy.plan("E:\\R").reason, "busy");
  const both = await mk({ tree: { ...tree, "C:\\Users\\u\\AppData\\Local\\AIMaster\\Image_Model": ["y.gguf"] } }).view();
  // 루트 기본값 C:\…\AIMaster 아래 새 기본에도 내용 → 그림 규칙 5(확인 필요) → 계획 보류
  assert.equal(both.image.needsCheck, true);
  assert.equal(both.plan("E:\\R").reason, "needs-check");
});

test("N4 patch — 같은 사본 기준으로 만들기만, 바쁘면 거절", async () => {
  const v = await mk({ status: { ok: true, value: { custom: { music: true }, tier: "x" } } }).view();
  assert.deepEqual({ ...v.pickPatch("image", "D:\\Pics").patch }, { imageDir: "D:\\Pics", custom: { music: true, image: true } });
  assert.deepEqual({ ...v.resetPatch("music").patch }, { modelsDir: undefined, custom: undefined });
  const b = await mk({ moving: true }).view();
  assert.equal(b.pickPatch("image", "D:\\Pics").why, "busy");
  assert.equal(b.resetPatch("music").why, "busy");
});

test("사본 고정 — 캡처 뒤 원본 설정이 바뀌어도 patch·선택은 캡처한 값", async () => {
  const value = { custom: { music: true } };
  const v = await mk({ status: { ok: true, value } }).view();
  value.custom.image = true; // 캡처 뒤 원본 변경
  assert.deepEqual({ ...v.custom }, { image: false, music: true });
  assert.deepEqual({ ...v.pickPatch("image", "D:\\P").patch.custom }, { music: true, image: true });
});
