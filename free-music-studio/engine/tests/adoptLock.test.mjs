// N3a 채택 잠금 획득·소유 확인 — 메모리 안 시험용 소유자·저널만(실제 폴더·엔진 0). 합성 확인표 L1~L8·W1·W3~W5·X1(문서 13-1).
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { acquireAdoptLock, checkAdoptOwnership, ADOPT_LOCK_NAME } from "../src/adoptLock.mjs";

const p = path.win32;
const T = "E:\\Free_AI_Model\\Image_Model";
const TO = "1:10";
const A1 = "a1a1a1a1a1a1a1a1";
const A2 = "b2b2b2b2b2b2b2b2";
const code = (c) => Object.assign(new Error(c), { code: c });

/** 시험용 소유자 — 대상 폴더 정체성 표 + 메모리 파일. opts.short: 한 글자 덜 씀, opts.badStat: 정체성 불명 */
function world(opts = {}) {
  const dirs = { [T]: { dev: 1n, ino: 10n } };
  const files = new Map();
  const calls = [];
  let nextIno = 100n;
  const owner = {
    async createExclusive(target, toId, name) {
      calls.push("create");
      const d = dirs[target];
      if (!d || d.dev !== toId.dev || d.ino !== toId.ino) throw code("OWNER_MISMATCH");
      const k = `${target}|${name}`;
      if (files.has(k)) throw code("EEXIST");
      const f = { id: { dev: 1n, ino: nextIno++ }, text: "" };
      files.set(k, f);
      return {
        async write(t) {
          const s = opts.short ? t.slice(0, -1) : t;
          f.text += s;
          return Buffer.byteLength(s);
        },
        async sync() {},
        async stat() {
          return opts.badStat ? { dev: 1n, ino: 0n } : f.id;
        },
        async close() {},
      };
    },
    async dirId(target) {
      calls.push("dirId");
      return dirs[target];
    },
    async readLock(target, toId, name) {
      calls.push("read");
      const f = files.get(`${target}|${name}`);
      if (!f) throw code("ENOENT");
      return { id: f.id, text: f.text };
    },
  };
  return { owner, dirs, files, calls, lock: () => files.get(`${T}|${ADOPT_LOCK_NAME}`) };
}

/** 시험용 저널 — update는 최신본 사본으로 mutator를 부르고 next면 바꾼다. failAt: n번째 update에서 throw, beforeUpdate: n번째 직전 끼어들기 */
function journalOf(cur, { failAt, beforeUpdate } = {}) {
  let n = 0;
  const j = {
    cur,
    updates: 0,
    async read() {
      return j.cur === null ? null : JSON.parse(JSON.stringify(j.cur));
    },
    async update(fn) {
      n += 1;
      j.updates = n;
      if (beforeUpdate && beforeUpdate[n]) beforeUpdate[n](j);
      if (failAt === n) throw new Error("disk");
      const r = await fn(j.cur === null ? null : JSON.parse(JSON.stringify(j.cur)));
      if (r && r.next) j.cur = r.next;
      return r;
    },
  };
  return j;
}
const base = (jobId = "job1") => ({ jobId, genBefore: 3, steps: [] });
const args = (w, j, extra = {}) => ({ target: T, toId: TO, jobId: "job1", genBefore: 3, attemptId: A1, owner: w.owner, journal: j, p, ...extra });

test("X1 — 어댑터·저널이 없거나 모양이 틀리면 ownership-unprovable, 어떤 호출도 0", async () => {
  const w = world();
  const j = journalOf(base());
  for (const bad of [undefined, null, {}, { createExclusive() {}, dirId() {} }]) {
    const r = await acquireAdoptLock(args(w, j, { owner: bad }));
    assert.equal(r.reason, "ownership-unprovable");
  }
  assert.equal((await acquireAdoptLock(args(w, j, { journal: { update() {} } }))).reason, "ownership-unprovable");
  assert.equal(w.calls.length, 0);
  assert.equal(j.updates, 0);
  assert.equal((await checkAdoptOwnership({ ...args(w, j, { owner: null }), lockId: "1:100" })).reason, "ownership-unprovable");
});

test("소유 확인은 조회 어댑터(dirId·readLock)만으로 동작, 획득은 여전히 createExclusive 필요", async () => {
  const w = world();
  const j = journalOf(base());
  const { lockId } = await acquireAdoptLock(args(w, j));
  const look = { dirId: w.owner.dirId, readLock: w.owner.readLock };
  assert.equal((await checkAdoptOwnership({ ...args(w, j, { owner: look }), lockId })).owner, true);
  for (const bad of [{ dirId: w.owner.dirId }, { readLock: w.owner.readLock }, null]) {
    assert.equal((await checkAdoptOwnership({ ...args(w, j, { owner: bad }), lockId })).reason, "ownership-unprovable");
  }
  const j2 = journalOf(base());
  assert.equal((await acquireAdoptLock(args(w, j2, { owner: look }))).reason, "ownership-unprovable");
  assert.equal(j2.updates, 0);
});

test("입력 검사 — 틀리면 invalid-input, 호출 0", async () => {
  const w = world();
  const j = journalOf(base());
  for (const extra of [{ toId: "0:0" }, { toId: "1:010" }, { attemptId: "short" }, { attemptId: "ZZZZZZZZZZZZZZZZ" }, { target: "rel\\x" }, { jobId: "" }, { genBefore: -1 }, { genBefore: 1.5 }]) {
    assert.equal((await acquireAdoptLock(args(w, j, extra))).reason, "invalid-input", JSON.stringify(extra));
  }
  assert.equal(w.calls.length + j.updates, 0);
});

test("L1 — 획득: 같은 핸들에 작업 번호 전부, 같은 핸들 정체성을 lockId로 저널 기록, 소유 확인 통과", async () => {
  const w = world();
  const j = journalOf(base());
  const r = await acquireAdoptLock(args(w, j));
  assert.equal(r.ok, true);
  assert.equal(r.lockId, "1:100");
  assert.equal(w.lock().text, "job1");
  assert.deepEqual(j.cur.adopt, { toId: TO, attemptId: A1, lockId: "1:100" });
  assert.deepEqual(w.calls, ["create"]); // 획득 중 잠금 읽기 0
  const o = await checkAdoptOwnership({ ...args(w, j), lockId: r.lockId });
  assert.deepEqual({ ...o }, { owner: true });
});

test("L2·W1 — 두 작업 경합: 둘째는 busy, 첫 잠금 읽기·바꾸기 0, 둘째의 이번 시도 의도만 정리", async () => {
  const w = world();
  const j1 = journalOf(base("job1"));
  const j2 = journalOf(base("job2"));
  assert.equal((await acquireAdoptLock(args(w, j1))).ok, true);
  const before = { ...w.lock() };
  w.calls.length = 0;
  const r = await acquireAdoptLock(args(w, j2, { jobId: "job2", attemptId: A2 }));
  assert.equal(r.reason, "busy");
  assert.equal(r.status, 409);
  assert.equal(r.cleaned, true);
  assert.deepEqual(w.calls, ["create"]); // EEXIST 뒤 read·dirId 0
  assert.deepEqual({ ...w.lock() }, before);
  assert.equal("adopt" in j2.cur, false);
});

test("W2 — EEXIST 뒤 저널 최신본이 바뀌었으면 정리 0", async () => {
  const w = world();
  assert.equal((await acquireAdoptLock(args(w, journalOf(base("job1"))))).ok, true);
  const j2 = journalOf(base("job2"), { beforeUpdate: { 2: (j) => (j.cur.adopt = { ...j.cur.adopt, note: "x" }) } });
  const r = await acquireAdoptLock(args(w, j2, { jobId: "job2", attemptId: A2 }));
  assert.equal(r.reason, "busy");
  assert.equal(r.cleaned, false);
  assert.deepEqual(j2.cur.adopt, { toId: TO, attemptId: A2, note: "x" });
});

test("Master 재현 — adopt는 그대로 두고 다른 저널 칸만 바뀌면 EEXIST 정리 0·lockId 첫 확정 0(증거 보존)", async () => {
  // EEXIST 전에 intents에 다른 기록 추가 → 정리 0, 내 의도 그대로
  const w = world();
  assert.equal((await acquireAdoptLock(args(w, journalOf(base("job1"))))).ok, true);
  const j2 = journalOf(base("job2"), { beforeUpdate: { 2: (j) => (j.cur.intents = [{ name: "other" }]) } });
  const r = await acquireAdoptLock(args(w, j2, { jobId: "job2", attemptId: A2 }));
  assert.equal(r.reason, "busy");
  assert.equal(r.cleaned, false);
  assert.deepEqual(j2.cur.adopt, { toId: TO, attemptId: A2 });
  assert.deepEqual(j2.cur.intents, [{ name: "other" }]);
  // 잠금을 만든 뒤 lockId 기록 직전에 다른 칸 변경 → journal-changed, lockId 없음, 잠금 파일 보존
  const w3 = world();
  const j3 = journalOf(base(), { beforeUpdate: { 2: (j) => (j.cur.steps = [{ kind: "image" }]) } });
  const r3 = await acquireAdoptLock(args(w3, j3));
  assert.equal(r3.reason, "journal-changed");
  assert.deepEqual(j3.cur.adopt, { toId: TO, attemptId: A1 });
  assert.equal(w3.lock().text, "job1");
  // 변화 없으면 정상 획득·정상 경합 정리는 그대로(회귀)
  const w4 = world();
  assert.equal((await acquireAdoptLock(args(w4, journalOf(base("job1"))))).ok, true);
  const j5 = journalOf(base("job2"));
  assert.equal((await acquireAdoptLock(args(w4, j5, { jobId: "job2", attemptId: A2 }))).cleaned, true);
});

test("W4·W5 — 저널에 이전 시도 기록이 있으면 새 획득 0(wx 0), 기록 보존, needs-check", async () => {
  for (const prior of [{ toId: TO, attemptId: A2 }, { toId: TO, attemptId: A2, lockId: "1:100" }, { toId: TO }]) {
    const w = world();
    const j = journalOf({ ...base(), adopt: prior });
    const r = await acquireAdoptLock(args(w, j));
    assert.equal(r.reason, "prior-attempt");
    assert.equal(r.needsCheck, true);
    assert.equal(w.calls.length, 0);
    assert.deepEqual(j.cur.adopt, prior);
  }
});

test("L3 — lockId 기록 전 중단: 잠금·의도 보존, 다시 시도하면 prior-attempt(새 wx 0)", async () => {
  const w = world();
  const j = journalOf(base(), { failAt: 2 });
  const r = await acquireAdoptLock(args(w, j));
  assert.equal(r.reason, "failed");
  assert.equal(r.needsCheck, true);
  assert.equal(w.lock().text, "job1");
  assert.deepEqual(j.cur.adopt, { toId: TO, attemptId: A1 });
  const again = await acquireAdoptLock(args(w, journalOf(j.cur), { attemptId: A2 }));
  assert.equal(again.reason, "prior-attempt");
  // W3 — 잠금 내용이 내 jobId여도 lockId 기록이 없으므로 소유 아님
  assert.equal((await checkAdoptOwnership({ ...args(w, j), lockId: "1:100" })).owner, false);
});

test("L4 — 짧게 써짐(부분 잠금)·정체성 불명: 보류, 잠금·의도 보존", async () => {
  const w = world({ short: true });
  const j = journalOf(base());
  assert.equal((await acquireAdoptLock(args(w, j))).reason, "partial-lock");
  assert.equal(w.lock().text, "job");
  assert.deepEqual(j.cur.adopt, { toId: TO, attemptId: A1 });
  const w2 = world({ badStat: true });
  const j2 = journalOf(base());
  assert.equal((await acquireAdoptLock(args(w2, j2))).reason, "lock-id-unknown");
  assert.deepEqual(j2.cur.adopt, { toId: TO, attemptId: A1 });
});

test("대상 바꿔치기(정체성 다름) — 생성 0, target-replaced, 의도 보존", async () => {
  const w = world();
  w.dirs[T] = { dev: 1n, ino: 11n };
  const j = journalOf(base());
  const r = await acquireAdoptLock(args(w, j));
  assert.equal(r.reason, "target-replaced");
  assert.equal(w.files.size, 0);
  assert.deepEqual(j.cur.adopt, { toId: TO, attemptId: A1 });
});

test("lockId 기록 직전 저널이 바뀜 — journal-changed, 소유 성립 0", async () => {
  const w = world();
  const j = journalOf(base(), { beforeUpdate: { 2: (jj) => (jj.cur.adopt = { toId: TO, attemptId: A2 }) } });
  const r = await acquireAdoptLock(args(w, j));
  assert.equal(r.reason, "journal-changed");
  assert.deepEqual(j.cur.adopt, { toId: TO, attemptId: A2 });
});

test("소유 확인 — L5 잠금 교체·L6 다른 작업 번호·L7 저널 식별 다름·대상 교체는 소유 아님, L8 정상 저널 갱신은 소유 유지", async () => {
  const w = world();
  const j = journalOf(base());
  const { lockId } = await acquireAdoptLock(args(w, j));
  const check = (jj = j) => checkAdoptOwnership({ ...args(w, jj), lockId });
  // L8: 저널에 다른 칸이 늘어도(의도·완료 기록) 식별 넷이 같으면 소유 유지
  j.cur = { ...j.cur, intents: [{ name: "a.bin" }], note: 1 };
  assert.equal((await check()).owner, true);
  // L7: genBefore·toId·lockId 중 하나가 다름
  assert.equal((await check(journalOf({ ...j.cur, genBefore: 4 }))).reason, "journal-identity");
  assert.equal((await check(journalOf({ ...j.cur, adopt: { ...j.cur.adopt, lockId: "1:101" } }))).reason, "journal-identity");
  // L6: 잠금 내용이 다른 작업 번호·덧붙음
  w.lock().text = "job2";
  assert.equal((await check()).reason, "lock-content");
  w.lock().text = "job1\n";
  assert.equal((await check()).reason, "lock-content");
  w.lock().text = "job1";
  // L5: 같은 이름의 다른 파일로 교체
  w.lock().id = { dev: 1n, ino: 999n };
  assert.equal((await check()).reason, "lock-replaced");
  w.lock().id = { dev: 1n, ino: 100n };
  // 대상 폴더 교체
  w.dirs[T] = { dev: 1n, ino: 12n };
  assert.equal((await check()).reason, "target-replaced");
  // 확인은 아무것도 바꾸지 않음
  assert.equal(w.files.size, 1);
});
