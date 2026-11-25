// ENGINE-MODEL-ROOT-P6-READ-PROBE(Master msg_7b8782c346ce) — 실제 파일 읽기 probe 시험.
// 지정 mkdtemp 폴더의 합성 파일과 주입 오류만 쓴다(사용자 폴더·이동·쓰기 어댑터·운영 포트 0).
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { lstat, mkdir, mkdtemp, open, readFile, realpath, rm, stat, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { COMPLETE_PREFIX, MARKER_PREFIX, createModelProbe, isJobId } from "../src/modelProbe.mjs";
import { createMoveJournal, createSettingsStore } from "../src/persist.mjs";
import { rootMoveOps } from "../src/modelRoot.mjs";
import { planRecovery } from "../src/observe.mjs";

const PREFIX = "fms-probe-fixture-";
const dirs = new Set();
after(async () => {
  const tmp = await realpath(os.tmpdir());
  for (const d of dirs) {
    if (path.dirname(d) !== tmp || !path.basename(d).startsWith(PREFIX)) throw new Error(`시험 폴더가 아님: ${d}`);
    await rm(d, { recursive: true, force: true });
  }
});
const linkType = process.platform === "win32" ? "junction" : "dir";

/** 시험 루트 — old·R 아래 그림·음악 모델 폴더 자리 */
async function rig() {
  const root = await realpath(await mkdtemp(path.join(os.tmpdir(), PREFIX)));
  dirs.add(root);
  const L = (...p) => path.join(root, ...p);
  const P = { oldImg: L("old", "ImageModels"), oldMus: L("old", "MusicModels"), newImg: L("R", "ImageModels"), newMus: L("R", "MusicModels") };
  await mkdir(P.oldImg, { recursive: true });
  await mkdir(P.oldMus, { recursive: true });
  await mkdir(L("R"), { recursive: true });
  await writeFile(path.join(P.oldImg, "model.bin"), "IMG");
  await writeFile(path.join(P.oldMus, "model.bin"), "MUS");
  return { root, L, P, allowed: Object.values(P) };
}
/** 호출을 세는 fs 대역(기본은 실제 fs) */
function spyFs(over = {}) {
  const calls = [];
  const wrap = (name, fn) => async (...a) => {
    calls.push([name, a[0]]);
    return (over[name] ?? fn)(...a);
  };
  return { calls, fs: { lstat: wrap("lstat", lstat), realpath: wrap("realpath", realpath), open: wrap("open", open) } };
}
const mark = (dir, prefix, job, text = job) => writeFile(path.join(dir, `${prefix}${job}`), text);
const code = (c) => (e) => e?.code === c;

test("정상 — bigint 정체성(같은 폴더 같은 값·다른 폴더 다른 값), 실제 경로 그대로, 올바른 표시는 true", async () => {
  const { P, allowed } = await rig();
  const probe = createModelProbe({ allowed });
  const a = await probe.stat(P.oldImg);
  const b = await probe.stat(P.oldImg);
  const c = await probe.stat(P.oldMus);
  assert.equal(a.exists, true);
  assert.equal(typeof a.dev, "bigint");
  assert.equal(typeof a.ino, "bigint");
  assert.ok(a.ino > 0n);
  assert.deepEqual(a, b);
  assert.notEqual(`${a.dev}:${a.ino}`, `${c.dev}:${c.ino}`);
  assert.equal(await probe.realpath(P.oldImg), P.oldImg);
  await mkdir(P.newMus);
  await mark(P.newMus, MARKER_PREFIX, "job1");
  await mark(P.newMus, COMPLETE_PREFIX, "job1", "job1\r\n"); // 끝 줄바꿈 허용
  assert.equal(await probe.marker(P.newMus, "job1"), true);
  assert.equal(await probe.complete(P.newMus, "job1"), true);
  assert.equal(await probe.marker(P.oldMus, "job1"), false); // 표시 없음
});

test("부재 — 없는 폴더·부모가 파일(ENOTDIR)은 exists:false, 없는 폴더의 표시는 false", async () => {
  const { L, P, root } = await rig();
  await writeFile(L("filep"), "x");
  const viaFile = path.join(root, "filep", "Models");
  const probe = createModelProbe({ allowed: [P.newImg, viaFile] });
  assert.deepEqual(await probe.stat(P.newImg), { exists: false });
  assert.deepEqual(await probe.stat(viaFile), { exists: false });
  assert.equal(await probe.marker(P.newImg, "job1"), false);
  assert.equal(await probe.complete(viaFile, "job1"), false);
});

test("허용 목록 밖·상대·비정규 경로와 잘못된 작업 번호는 파일 시스템을 부르기 전에 거절", async () => {
  const { P, root, allowed } = await rig();
  const s = spyFs();
  const probe = createModelProbe({ allowed, fs: s.fs });
  for (const bad of [path.join(root, "old"), path.join(root, "R", "Other"), "old/ImageModels", `${P.oldImg}${path.sep}`, `${P.oldImg}${path.sep}.`, path.join(root, "old", "..", "old", "ImageModels").replace(path.join("old", "ImageModels"), `old${path.sep}..${path.sep}old${path.sep}ImageModels`), 5, null]) {
    await assert.rejects(probe.stat(bad), code("PROBE_NOT_ALLOWED"), String(bad));
    await assert.rejects(probe.realpath(bad), code("PROBE_NOT_ALLOWED"));
    await assert.rejects(probe.marker(bad, "job1"), code("PROBE_NOT_ALLOWED"));
  }
  for (const job of ["", "../x", "a/b", "a\\b", ".hidden", "-lead", "x".repeat(65), "공백 있음", 7, null]) {
    await assert.rejects(probe.marker(P.oldImg, job), code("PROBE_BAD_JOB"), String(job));
    await assert.rejects(probe.complete(P.oldImg, job), code("PROBE_BAD_JOB"));
  }
  assert.deepEqual(s.calls, []);
  assert.ok(isJobId("job1") && isJobId("a-B_9") && isJobId("x".repeat(64)));
  // 허용 목록 자체도 정규화된 절대 경로만
  for (const bad of [[], ["rel/x"], [`${P.oldImg}${path.sep}`], [""], [5]]) assert.throws(() => createModelProbe({ allowed: bad }), TypeError);
});

test("파일·링크·정션·정체성 불명·권한·실제 경로 불일치는 오류(→ needs-check), 없음으로 보지 않음", async () => {
  const { L, P, root, allowed } = await rig();
  // 파일
  await writeFile(P.newImg, "not a dir");
  // 정션(링크) — 루트 밖이 아니라도 쓰지 않음
  await symlink(P.oldMus, P.newMus, linkType);
  const probe = createModelProbe({ allowed });
  await assert.rejects(probe.stat(P.newImg), code("PROBE_NOT_DIR"));
  await assert.rejects(probe.stat(P.newMus), code("PROBE_LINK"));
  await assert.rejects(probe.marker(P.newMus, "job1"), code("PROBE_LINK"));
  // 정체성 불명(주입)
  const zeroIno = spyFs({ lstat: async (f, o) => Object.assign(await lstat(f, o), { ino: 0n }) });
  await assert.rejects(createModelProbe({ allowed, fs: zeroIno.fs }).stat(P.oldImg), code("PROBE_IDENTITY"));
  const numIno = spyFs({ lstat: async (f) => Object.assign(await lstat(f), {}) }); // bigint 아님
  await assert.rejects(createModelProbe({ allowed, fs: numIno.fs }).stat(P.oldImg), code("PROBE_IDENTITY"));
  // 권한(주입) — 없음이 아니라 오류 그대로
  const deny = spyFs({ lstat: async () => Promise.reject(Object.assign(new Error("EACCES"), { code: "EACCES" })) });
  await assert.rejects(createModelProbe({ allowed, fs: deny.fs }).stat(P.oldImg), code("EACCES"));
  await assert.rejects(createModelProbe({ allowed, fs: deny.fs }).marker(P.oldImg, "job1"), code("EACCES"));
  // 실제 경로 불일치(주입 — 대소문자·별칭)
  const alias = spyFs({ realpath: async (f) => f.toUpperCase() });
  await assert.rejects(createModelProbe({ allowed, fs: alias.fs }).realpath(P.oldImg), code("PROBE_REALPATH_MISMATCH"));
  void L;
  void root;
});

test("손상 표시 — 다른 작업 번호·빈 파일·너무 큼·폴더·링크면 오류(false로 보지 않음)", async () => {
  const { P, allowed } = await rig();
  await mkdir(P.newMus);
  const probe = createModelProbe({ allowed });
  const f = path.join(P.newMus, `${MARKER_PREFIX}job1`);
  for (const [name, setup] of [
    ["다른 작업", () => writeFile(f, "job2")],
    ["빈 파일", () => writeFile(f, "")],
    ["너무 큼", () => writeFile(f, "job1".padEnd(300, " "))],
    ["앞뒤 공백", () => writeFile(f, " job1")],
    ["폴더", () => mkdir(f)],
    ["링크", () => symlink(P.oldMus, f, linkType)],
  ]) {
    await rm(f, { recursive: true, force: true });
    await setup();
    await assert.rejects(probe.marker(P.newMus, "job1"), code("PROBE_MARK_BAD"), name);
  }
  await rm(f, { recursive: true, force: true });
});

// ── 관측기 결합 — 실제 createMoveJournal·createSettingsStore·planRecovery + 이 probe ──
async function withJournal(r, { intents }) {
  const fsA = { readFile: (f) => readFile(f, "utf8"), writeFile, rename: (await import("node:fs/promises")).rename, rm };
  const settings = createSettingsStore({ file: r.L("engine-settings.json"), fs: fsA });
  const journal = createMoveJournal({ file: r.L("model-root-move.json"), fs: fsA });
  await writeFile(r.L("engine-settings.json"), JSON.stringify({ gen: 7, lastJob: "old", imageDir: r.P.oldImg, modelsDir: r.P.oldMus }));
  const probe = createModelProbe({ allowed: r.allowed });
  const idOf = async (d) => {
    const s = await probe.stat(d);
    return `${s.dev}:${s.ino}`;
  };
  const steps = [
    { kind: "image", method: "rename", from: r.P.oldImg, to: r.P.newImg, fromId: await idOf(r.P.oldImg) },
    { kind: "music", method: "copy", from: r.P.oldMus, to: r.P.newMus, fromId: await idOf(r.P.oldMus) },
  ];
  const ops = rootMoveOps({ ok: true, noop: false, steps });
  await journal.start({ jobId: "job1", genBefore: 7, steps, ops });
  for (const [i, done] of intents) {
    await journal.intent(i, ops[i].op, ops[i].kind);
    if (done) await journal.done(i);
  }
  return { settings, journal, probe };
}

test("관측기 결합 — 준비 완료 복사만 정리 후보, 준비 미확정·손상 표시·경로 변경은 보류", async () => {
  // 정상: prepare 끝·copy 의도, 복사 대상에 올바른 표시
  {
    const r = await rig();
    const j = await withJournal(r, { intents: [[0, true], [1, false]] });
    await mkdir(r.P.newMus);
    await mark(r.P.newMus, MARKER_PREFIX, "job1");
    const pl = await planRecovery({ settings: j.settings, journal: j.journal, probe: j.probe });
    assert.deepEqual([pl.state, pl.ops], ["recovering", [{ op: "remove-marked", kind: "music", path: r.P.newMus }]]);
  }
  // 복사 대상이 없어도 준비 의도만 남으면 보류
  {
    const r = await rig();
    const j = await withJournal(r, { intents: [[0, false]] });
    const pl = await planRecovery({ settings: j.settings, journal: j.journal, probe: j.probe });
    assert.deepEqual([pl.state, pl.reason, pl.detail, pl.ops], ["failed", "needs-check", "prepare-pending", []]);
  }
  // 손상 표시: 다른 작업 번호
  {
    const r = await rig();
    const j = await withJournal(r, { intents: [[0, true], [1, false]] });
    await mkdir(r.P.newMus);
    await mark(r.P.newMus, MARKER_PREFIX, "job1", "job2");
    const pl = await planRecovery({ settings: j.settings, journal: j.journal, probe: j.probe });
    assert.deepEqual([pl.state, pl.reason, pl.detail, pl.ops], ["failed", "needs-check", "state-unknown", []]);
  }
  // 경로 변경: 복사 대상 자리가 정션으로 바뀜
  {
    const r = await rig();
    const j = await withJournal(r, { intents: [[0, true], [1, false]] });
    const elsewhere = await realpath(await mkdtemp(path.join(os.tmpdir(), PREFIX)));
    dirs.add(elsewhere);
    await mark(elsewhere, MARKER_PREFIX, "job1");
    await symlink(elsewhere, r.P.newMus, linkType);
    const pl = await planRecovery({ settings: j.settings, journal: j.journal, probe: j.probe });
    assert.deepEqual([pl.state, pl.reason, pl.ops], ["failed", "needs-check", []]);
    assert.equal(await stat(path.join(elsewhere, `${MARKER_PREFIX}job1`)).then(() => true), true); // 바깥 그대로
    await rm(r.P.newMus, { force: true }); // 정션만 제거
  }
  // 경로 변경: 준비가 끝났고 실제 경로가 기록과 다름(주입)
  {
    const r = await rig();
    const j = await withJournal(r, { intents: [[0, true]] });
    let realpathCalls = 0;
    const aliased = createModelProbe({ allowed: r.allowed, fs: { lstat, open, realpath: async (f) => {
      realpathCalls += 1;
      return `${f}-alias`;
    } } });
    const pl = await planRecovery({ settings: j.settings, journal: j.journal, probe: aliased });
    // 표시를 읽기 전에 실제 경로를 먼저 확인하므로(Master msg_70a2ff2f1d90) 표시 단계에서 멈춤 — 어느 쪽이든 needs-check·할 일 0
    assert.deepEqual([pl.state, pl.reason, pl.detail, pl.ops], ["failed", "needs-check", "state-unknown", []]);
    assert.equal(realpathCalls, 1);
  }
});

// ── Master msg_70a2ff2f1d90 — 표시 읽기 전 실제 경로 선확인, 확인 뒤 바뀜·커짐 대비 ──
test("상위 링크·정션 — 표시 파일 lstat·열기·읽기 0으로 실제 경로 불일치 오류", async () => {
  const r = await rig();
  // R(상위)을 바깥 폴더를 가리키는 정션으로 — 그 안에 올바른 표시가 있는 MusicModels
  const outside = await realpath(await mkdtemp(path.join(os.tmpdir(), PREFIX)));
  dirs.add(outside);
  await mkdir(path.join(outside, "MusicModels"));
  await mark(path.join(outside, "MusicModels"), MARKER_PREFIX, "job1");
  await mark(path.join(outside, "MusicModels"), COMPLETE_PREFIX, "job1");
  await rm(r.L("R"), { recursive: true });
  await symlink(outside, r.L("R"), linkType);
  try {
    const s = spyFs();
    const probe = createModelProbe({ allowed: r.allowed, fs: s.fs });
    await assert.rejects(probe.marker(r.P.newMus, "job1"), code("PROBE_REALPATH_MISMATCH"));
    await assert.rejects(probe.complete(r.P.newMus, "job1"), code("PROBE_REALPATH_MISMATCH"));
    const markerTouches = s.calls.filter(([, f]) => typeof f === "string" && path.basename(f).startsWith(".aimaster-"));
    assert.deepEqual(markerTouches, []); // 표시 파일에는 한 번도 접근하지 않음
    assert.equal(s.calls.filter(([n]) => n === "open").length, 0);
  } finally {
    await rm(r.L("R"), { force: true }); // 정션만 제거
  }
});

test("확인 뒤 바뀜·커짐 — 연 핸들이 다른 파일이거나 일반 파일이 아니거나 한도를 넘게 읽히면 오류(보류)", async () => {
  const { P, allowed } = await rig();
  await mkdir(P.newMus);
  await mark(P.newMus, MARKER_PREFIX, "job1");
  const realOpen = open;
  const withHandle = (patch) => ({
    lstat,
    realpath,
    open: async (f, m) => {
      const h = await realOpen(f, m);
      return Object.assign(Object.create(h), { stat: (o) => patch.stat?.(h, o) ?? h.stat(o), read: (...a) => patch.read?.(h, ...a) ?? h.read(...a), close: () => h.close() });
    },
  });
  // 바꿔치기(다른 정체성)
  const swapped = withHandle({ stat: async (h, o) => Object.assign(await h.stat(o), { ino: 999999999n }) });
  await assert.rejects(createModelProbe({ allowed, fs: swapped }).marker(P.newMus, "job1"), code("PROBE_MARK_BAD"));
  // 일반 파일 아님
  const notFile = withHandle({ stat: async (h, o) => Object.assign(await h.stat(o), { isFile: () => false }) });
  await assert.rejects(createModelProbe({ allowed, fs: notFile }).marker(P.newMus, "job1"), code("PROBE_MARK_BAD"));
  // 확인 뒤 커짐 — 한도+1바이트까지만 읽고 넘으면 오류
  const grown = withHandle({ read: async (h, buf) => {
    buf.fill(0x61);
    return { bytesRead: buf.length, buffer: buf };
  } });
  await assert.rejects(createModelProbe({ allowed, fs: grown }).marker(P.newMus, "job1"), code("PROBE_MARK_BAD"));
  // 확인 뒤 비워짐
  const emptied = withHandle({ read: async (h, buf) => ({ bytesRead: 0, buffer: buf }) });
  await assert.rejects(createModelProbe({ allowed, fs: emptied }).marker(P.newMus, "job1"), code("PROBE_MARK_BAD"));
  // 정상 핸들은 그대로 true
  assert.equal(await createModelProbe({ allowed, fs: withHandle({}) }).marker(P.newMus, "job1"), true);
});

// ── Master msg_e2496c1d8051 — 확정 정체성 + 확인된 전체 내용일 때만 true ──
test("완전 읽기 — 크기보다 짧게 끝나는 읽기(유효 접두만)·정체성 0/불명·크기 변화·확인 크기보다 긴 파일은 보류, 나눠 읽혀도 전체면 true", async () => {
  const { P, allowed } = await rig();
  await mkdir(P.newMus);
  // 12바이트 파일: "job1" + 줄바꿈 + 공백 7 → 앞 4바이트만 보면 유효해 보임(Master 재현)
  await writeFile(path.join(P.newMus, `${MARKER_PREFIX}job1`), "job1\n       ");
  const realOpen = open;
  /** 핸들 대역 — stat·read를 바꿔 끼움 */
  const fsWith = ({ lst, hstat, read } = {}) => ({
    lstat: lst ?? lstat,
    realpath,
    open: async (f, m) => {
      const h = await realOpen(f, m);
      return { stat: (o) => (hstat ? hstat(h, o) : h.stat(o)), read: (...a) => (read ? read(h, ...a) : h.read(...a)), close: () => h.close() };
    },
  });
  const probeWith = (o) => createModelProbe({ allowed, fs: fsWith(o) });
  const bad = (o, why) => assert.rejects(probeWith(o).marker(P.newMus, "job1"), code("PROBE_MARK_BAD"), why);
  // 실제 12바이트 내용은 공백이 붙어 손상 → 보류(정상 파일 판정 그대로)
  await bad({}, "실제 12바이트 손상");
  // 재현: 앞 4바이트만 읽히고 끝(0) — 이전 판은 true
  let n = 0;
  await bad({ read: async (h, buf, off, len, pos) => (n++ === 0 ? (buf.write("job1", off), { bytesRead: 4, buffer: buf }) : { bytesRead: 0, buffer: buf }) }, "부분 읽기 뒤 끝");
  // 정체성 0 — lstat·핸들 모두 ino 0(이전 판은 true)
  await writeFile(path.join(P.newMus, `${MARKER_PREFIX}job1`), "job1");
  await bad({ lst: async (f, o) => Object.assign(await lstat(f, o), { ino: 0n }), hstat: async (h, o) => Object.assign(await h.stat(o), { ino: 0n }) }, "정체성 0");
  await bad({ hstat: async (h, o) => Object.assign(await h.stat(o), { dev: undefined }) }, "핸들 정체성 불명");
  await bad({ lst: async (f) => lstat(f) }, "bigint 아닌 정체성");
  // 크기 변화 — 핸들 크기가 확인 때와 다름 / 읽은 뒤 크기가 바뀜
  await bad({ hstat: async (h, o) => Object.assign(await h.stat(o), { size: 5n }) }, "핸들 크기 다름");
  let calls = 0;
  await bad({ hstat: async (h, o) => (calls++ === 0 ? h.stat(o) : Object.assign(await h.stat(o), { size: 6n })) }, "읽은 뒤 크기 바뀜");
  // 확인한 크기보다 김 — 파일 끝 확인에서 1바이트가 더 읽힘
  await bad({ read: async (h, buf, off, len, pos) => (pos >= 4 ? (buf[off] = 0x61, { bytesRead: 1, buffer: buf }) : h.read(buf, off, len, pos)) }, "끝 뒤 추가 바이트");
  // 요청보다 많이 읽혔다는 응답·음수
  await bad({ read: async (h, buf) => ({ bytesRead: 9, buffer: buf }) }, "요청 초과");
  await bad({ read: async (h, buf) => ({ bytesRead: -1, buffer: buf }) }, "음수");
  // 나눠 읽혀도(1바이트씩) 전체가 맞으면 true
  const oneByte = { read: async (h, buf, off, len, pos) => h.read(buf, off, Math.min(1, len), pos) };
  assert.equal(await probeWith(oneByte).marker(P.newMus, "job1"), true);
  // 끝 줄바꿈 포함 256바이트 한도 안 정상
  assert.equal(await probeWith({}).marker(P.newMus, "job1"), true);
});
