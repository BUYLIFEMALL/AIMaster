// N3d 조건부 잠금 해제 — 메모리 안 시험용 소유자·상호 배제 저널만(실제 폴더·엔진 0). U1~U5·V1·Q1~Q6(문서 13-1).
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { releaseAdoptLock } from "../src/adoptRelease.mjs";
import { ADOPT_LOCK_NAME } from "../src/adoptLock.mjs";

const p = path.win32;
const T = "E:\\Free_AI_Model\\Image_Model";
const FROM = "C:\\Data\\ImageModels";
const TO_ID = "1:10";
const LOCK = "1:100";
const code = (c) => Object.assign(new Error(c), { code: c });
const id = (t) => {
  const [d, i] = t.split(":");
  return { dev: BigInt(d), ino: BigInt(i) };
};

function world(extra = {}) {
  const tree = new Map(Object.entries({ [ADOPT_LOCK_NAME]: { id: LOCK, text: "job1" }, ...extra }));
  const dir = { v: id(TO_ID) };
  const calls = [];
  const owner = {
    async dirId() {
      return dir.v;
    },
    async readLock(t, toId, name) {
      const e = tree.get(name);
      if (!e) throw code("ENOENT");
      return { id: id(e.id), text: e.text };
    },
    async list() {
      return [...tree].map(([rel, e]) => ({ rel, kind: "file", id: id(e.id) }));
    },
    // 시험용 원자 조건부 제거 — 확인과 삭제 사이에 await가 없어 같은 경계(삽입이 끼어들 수 없음)
    async removeLockGuarded({ toId, name, lockId, text, onlyLock }) {
      calls.push("remove");
      if (toId.dev !== dir.v.dev || toId.ino !== dir.v.ino) throw code("TARGET_MISMATCH");
      const e = tree.get(name);
      if (!e) throw code("ENOENT");
      const cur = id(e.id);
      if (cur.dev !== lockId.dev || cur.ino !== lockId.ino || e.text !== text) throw code("OWNER_MISMATCH");
      if (onlyLock && tree.size !== 1) throw code("NOT_ONLY");
      tree.delete(name);
      return { removed: true };
    },
  };
  owner.atomicRemove = true;
  return { owner, tree, dir, calls };
}
function journalOf(cur) {
  let chain = Promise.resolve();
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const lock = (task) => {
    const run = chain.then(task);
    chain = run.catch(() => {});
    return run;
  };
  const j = {
    cur,
    guarded: true,
    log: [],
    failWriteAt: 0,
    n: 0,
    async read() {
      return clone(j.cur);
    },
    update(fn) {
      return lock(async () => {
        j.n += 1;
        const r = await fn(clone(j.cur));
        if (j.failWriteAt === j.n) throw new Error("disk");
        if (r && r.next) j.cur = r.next;
        j.log.push("update");
        return r;
      });
    },
    external(mut) {
      return lock(async () => {
        mut(j.cur);
        j.log.push("external");
      });
    },
  };
  return j;
}
const items = [{ rel: "a.bin", kind: "file", id: "1:202" }];
const J = (extra = {}) => ({ jobId: "job1", genBefore: 3, adopt: { toId: TO_ID, attemptId: "a1a1a1a1a1a1a1a1", lockId: LOCK, items, ...extra } });
const REVERTED = { revert: { done: ["a.bin"] } };
const post = { settings: { gen: 4, lastJob: "job1", path: T }, marker: "valid" };
const pre = { settings: { gen: 3, lastJob: "old", path: FROM }, marker: "absent" };
const rec = (reason, x = {}) => ({ jobId: "job1", toId: TO_ID, lockId: LOCK, reason, settingsCheck: reason === "completed" ? "post" : "pre", ...x });
const run = (w, j, reason, obs) =>
  releaseAdoptLock({ target: T, toId: TO_ID, jobId: "job1", genBefore: 3, lockId: LOCK, reason, from: FROM, to: T, owner: w.owner, journal: j, observe: async () => obs, p });

test("completed 정상 — 해제 의도 → 증거 재확인 → 그 잠금만 삭제 → 없음 확인 → 다섯 칸 같은 해제 완료", async () => {
  const w = world();
  const j = journalOf(J());
  const r = await run(w, j, "completed", post);
  assert.deepEqual({ ...r }, { ok: true, action: "released" });
  assert.deepEqual(w.calls, ["remove"]);
  assert.equal(w.tree.has(ADOPT_LOCK_NAME), false);
  assert.deepEqual(j.cur.adopt.releaseIntent, rec("completed"));
  assert.deepEqual(j.cur.adopt.releaseDone, rec("completed"));
  assert.deepEqual(j.log, ["update", "update"]);
});

test("reverted 정상 — 확정 전 설정·출발 경로·되돌리기 완료 기록·원래 잠금 단독일 때만", async () => {
  const w = world();
  const j = journalOf(J(REVERTED));
  assert.deepEqual({ ...(await run(w, j, "reverted", pre)) }, { ok: true, action: "released" });
  assert.deepEqual(j.cur.adopt.releaseDone, rec("reverted"));
  // 구형 미기록 lastJob도 확정 전으로 인정
  const w2 = world();
  const { lastJob, ...legacy } = pre.settings;
  assert.equal((await run(w2, journalOf(J(REVERTED)), "reverted", { settings: legacy, marker: "absent" })).ok, true);
});

test("같은 완료 기록 재시도 — 재삭제 0(이미 해제), 새 잠금이 있으면 보존", async () => {
  const w = world();
  const j = journalOf(J());
  await run(w, j, "completed", post);
  w.calls.length = 0;
  assert.deepEqual({ ...(await run(w, j, "completed", post)) }, { ok: true, action: "released", already: true });
  assert.deepEqual(w.calls, []);
  w.tree.set(ADOPT_LOCK_NAME, { id: "1:555", text: "job2" }); // 다른 작업의 새 잠금
  assert.deepEqual({ ...(await run(w, j, "completed", post)) }, { ok: true, action: "released", already: true, keepLock: true });
  assert.deepEqual(w.calls, []);
  assert.equal(w.tree.get(ADOPT_LOCK_NAME).id, "1:555");
});

test("Q3~Q6 — 해제 완료 기록 불일치·원래 잠금 남음·잠금 불명은 보류", async () => {
  const cases = [
    [J({ releaseIntent: rec("completed"), releaseDone: rec("completed", { lockId: "1:101" }) }), "release-record-mismatch"],
    [J({ releaseDone: rec("completed") }), "release-record-mismatch"], // 의도 없음
    [J({ releaseIntent: rec("reverted"), releaseDone: rec("reverted") }), "release-record-mismatch"], // 이번 reason과 다름
    [J({ releaseIntent: rec("completed"), releaseDone: rec("completed") }), "original-lock-present"],
  ];
  for (const [jv, why] of cases) {
    const w = world();
    const r = await run(w, journalOf(jv), "completed", post);
    assert.equal(r.why, why);
    assert.deepEqual(w.calls, []);
  }
});

test("U1 — 해제 의도만 있고 원래 잠금 없음: 성공 처리·재삭제 0", async () => {
  const w = world();
  w.tree.delete(ADOPT_LOCK_NAME);
  const j = journalOf(J({ releaseIntent: rec("completed") }));
  const r = await run(w, j, "completed", post);
  assert.equal(r.why, "released-without-done");
  assert.deepEqual(w.calls, []);
  assert.equal(j.cur.adopt.releaseDone, undefined);
});

test("U3 — 해제 의도 뒤·삭제 전 끊김: 이유별 재검증 통과하면 이어서 해제, U4·U5는 보류", async () => {
  const w = world();
  const j = journalOf(J({ releaseIntent: rec("completed") }));
  assert.equal((await run(w, j, "completed", post)).ok, true);
  assert.deepEqual(w.calls, ["remove"]);
  // U5 completed인데 설정 확정 전
  const w5 = world();
  assert.equal((await run(w5, journalOf(J({ releaseIntent: rec("completed") })), "completed", { ...post, settings: pre.settings })).why, "settings-mismatch");
  assert.deepEqual(w5.calls, []);
  // U4 reverted인데 대상에 늦은 항목
  const w4 = world({ "late.bin": { id: "1:900" } });
  assert.equal((await run(w4, journalOf(J({ ...REVERTED, releaseIntent: rec("reverted") })), "reverted", pre)).why, "late-entry");
  assert.deepEqual(w4.calls, []);
});

test("이유·설정·표식 불일치는 보류(의도 기록 0)", async () => {
  const cases = [
    ["completed", { ...post, marker: "absent" }, "marker-mismatch", J()],
    ["completed", { ...post, marker: "unknown" }, "marker-mismatch", J()],
    ["completed", { ...post, settings: { ...post.settings, path: "D:\\X" } }, "settings-mismatch", J()],
    ["completed", { ...post, settings: { ...post.settings, lastJob: {} } }, "settings-unknown", J()],
    ["completed", { marker: "valid" }, "settings-unknown", J()],
    ["reverted", { ...pre, marker: "valid" }, "marker-mismatch", J(REVERTED)],
    ["reverted", { ...pre, settings: { ...pre.settings, lastJob: "job1" } }, "settings-mismatch", J(REVERTED)],
    ["reverted", pre, "revert-incomplete", J()], // 되돌리기 완료 기록 없음
    ["reverted", pre, "revert-incomplete", J({ revert: { done: ["a.bin"], deleting: "a.bin" } })],
  ];
  for (const [reason, obs, why, jv] of cases) {
    const w = world();
    const j = journalOf(jv);
    const r = await run(w, j, reason, obs);
    assert.equal(r.why, why, `${reason} ${why}`);
    assert.deepEqual(w.calls, []);
    assert.equal(j.cur.adopt.releaseIntent, undefined);
  }
});

test("V1 — reverted 해제 직전 늦은 항목: 잠금·저널 보존", async () => {
  const w = world({ "late.txt": { id: "1:901" } });
  const j = journalOf(J(REVERTED));
  assert.equal((await run(w, j, "reverted", pre)).why, "late-entry");
  assert.equal(w.tree.has(ADOPT_LOCK_NAME), true);
});

test("교체된 잠금·소유 교체·대상 교체는 보류", async () => {
  const w = world();
  w.tree.set(ADOPT_LOCK_NAME, { id: "1:777", text: "job1" });
  assert.equal((await run(w, journalOf(J()), "completed", post)).why, "lock-replaced");
  const w2 = world();
  w2.tree.get(ADOPT_LOCK_NAME).text = "job2";
  assert.equal((await run(w2, journalOf(J()), "completed", post)).why, "not-owner");
  const w3 = world();
  w3.dir.v = id("1:11");
  assert.equal((await run(w3, journalOf(J()), "completed", post)).why, "target-replaced");
  assert.deepEqual([...w.calls, ...w2.calls, ...w3.calls], []);
});

test("늦은 저널 변경 — 구간 1 뒤 다른 기록자가 바꾸면 구간 2에서 삭제 0, 의도·잠금 보존", async () => {
  const w = world();
  const j = journalOf(J());
  const upd = j.update;
  let n = 0;
  j.update = async (fn) => {
    n += 1;
    const r = await upd(fn);
    if (n === 1) await j.external((c) => (c.note = "other"));
    return r;
  };
  const r = await run(w, j, "completed", post);
  assert.equal(r.why, "journal-changed");
  assert.deepEqual(w.calls, []);
  assert.deepEqual(j.cur.adopt.releaseIntent, rec("completed"));
  assert.equal(j.cur.note, "other");
});

test("해제 중 소유 교체 — 구간 2 증거 관측 중 잠금 내용·정체성이 바뀌면 삭제 0(소유 확인이 삭제 바로 직전)", async () => {
  for (const change of [(w) => (w.tree.get(ADOPT_LOCK_NAME).text = "job9"), (w) => w.tree.set(ADOPT_LOCK_NAME, { id: "1:888", text: "job1" })]) {
    const w = world();
    const j = journalOf(J());
    let calls = 0;
    const r = await releaseAdoptLock({
      target: T, toId: TO_ID, jobId: "job1", genBefore: 3, lockId: LOCK, reason: "completed", from: FROM, to: T, owner: w.owner, journal: j, p,
      observe: async () => {
        calls += 1;
        if (calls === 2) change(w); // 구간 2의 이유별 증거 관측 중
        return post;
      },
    });
    assert.equal(r.ok, false);
    assert.equal(["not-owner", "lock-replaced"].includes(r.why), true, r.why);
    assert.deepEqual(w.calls, []);
    assert.equal(w.tree.has(ADOPT_LOCK_NAME), true);
    assert.equal(j.cur.adopt.releaseDone, undefined);
  }
});

test("완료 기록 중단 — 잠금 삭제 뒤 해제 완료 쓰기가 실패하면 보류, 다시 시도하면 U1(재삭제 0)", async () => {
  const w = world();
  const j = journalOf(J());
  j.failWriteAt = 2;
  const r = await run(w, j, "completed", post);
  assert.equal(r.why, "unknown");
  assert.equal(w.tree.has(ADOPT_LOCK_NAME), false);
  assert.equal(j.cur.adopt.releaseDone, undefined);
  j.failWriteAt = 0;
  w.calls.length = 0;
  assert.equal((await run(w, j, "completed", post)).why, "released-without-done");
  assert.deepEqual(w.calls, []);
});

test("의도 기록 중단 — 구간 1 쓰기 실패면 삭제 0, 다시 시도하면 처음부터 정상", async () => {
  const w = world();
  const j = journalOf(J());
  j.failWriteAt = 1;
  assert.equal((await run(w, j, "completed", post)).why, "unknown");
  assert.deepEqual(w.calls, []);
  j.failWriteAt = 0;
  assert.equal((await run(w, j, "completed", post)).ok, true);
});

test("보호 구간 실행·커밋 근거 불명·어댑터 없음 — 보류, 호출 0", async () => {
  for (const fake of [() => ({ keep: "unavailable" }), () => undefined, () => ({ next: { x: 1 } })]) {
    const w = world();
    const j = journalOf(J());
    j.update = async () => fake();
    const r = await run(w, j, "completed", post);
    assert.equal(r.why, "guard-unconfirmed");
    assert.deepEqual(w.calls, []);
  }
  // 구간 2만 건너뜀
  const w = world();
  const j = journalOf(J());
  const upd = j.update;
  let n = 0;
  j.update = async (fn) => (++n === 2 ? { next: {} } : upd(fn));
  assert.equal((await run(w, j, "completed", post)).why, "guard-unconfirmed");
  assert.deepEqual(w.calls, []);
  // 상호 배제 미선언·어댑터 없음·observe 없음·잘못된 reason
  const w2 = world();
  const j2 = journalOf(J());
  j2.guarded = false;
  assert.equal((await run(w2, j2, "completed", post)).why, "ownership-unprovable");
  assert.equal((await releaseAdoptLock({ target: T, toId: TO_ID, jobId: "job1", genBefore: 3, lockId: LOCK, reason: "completed", from: FROM, to: T, owner: w2.owner, journal: journalOf(J()), p })).why, "ownership-unprovable");
  assert.equal((await run(w2, journalOf(J()), "done", post)).why, "invalid-input");
  assert.deepEqual(w2.calls, []);
  assert.equal(j2.log.length, 0);
});

test("Master 반례 1 — reverted 구간2 소유 확인 readLock 도중 늦은 항목 삽입: 원자 제거 경계에서 거절, 삭제 0·늦은 항목·잠금·의도 보존", async () => {
  const w = world();
  const j = journalOf(J(REVERTED));
  const rl = w.owner.readLock;
  let n = 0;
  w.owner.readLock = async (...a) => {
    n += 1;
    const r = await rl(...a);
    if (n >= 4 && !w.tree.has("late.bin")) w.tree.set("late.bin", { id: "1:950" }); // 구간2 마지막 list 뒤 소유 확인 중
    return r;
  };
  const r = await run(w, j, "reverted", pre);
  assert.equal(r.ok, false);
  assert.equal(r.why, "late-entry");
  assert.equal(w.tree.has(ADOPT_LOCK_NAME) && w.tree.has("late.bin"), true);
  assert.deepEqual(j.cur.adopt.releaseIntent, rec("reverted"));
  assert.equal(j.cur.adopt.releaseDone, undefined);
  // 원자 제거를 선언하지 않은 어댑터면 reverted는 처음부터 삭제 0
  const w2 = world();
  w2.owner.atomicRemove = false;
  const j2 = journalOf(J(REVERTED));
  assert.equal((await run(w2, j2, "reverted", pre)).why, "only-lock-unprovable");
  assert.deepEqual(w2.calls, []);
  assert.equal(j2.log.length, 0);
  // completed는 단독 조건이 없으므로 선언 없이도 가능(정체성·내용 확인은 그대로)
  const w3 = world();
  w3.owner.atomicRemove = false;
  assert.equal((await run(w3, journalOf(J()), "completed", post)).ok, true);
  // 제거 결과가 정확히 {removed:true}가 아니면 보류
  for (const ret of [undefined, { removed: 1 }, { removed: true, extra: 1 }]) {
    const w4 = world();
    w4.owner.removeLockGuarded = async () => ret;
    assert.equal((await run(w4, journalOf(J()), "completed", post)).why, "remove-unconfirmed");
  }
});

test("Master 반례 2 — reason은 정확히 completed·reverted만(상속 속성 거절)", async () => {
  for (const reason of ["toString", "constructor", "__proto__", "hasOwnProperty", "Completed", "", undefined]) {
    const w = world();
    const j = journalOf(J());
    assert.equal((await run(w, j, reason, post)).why, "invalid-input", String(reason));
    assert.deepEqual(w.calls, []);
    assert.equal(j.log.length, 0);
  }
});

test("Master 반례 3 — reverted 기록 형식 훼손은 보류, 빈 대상·구형 기록 의미는 유지", async () => {
  const bad = [
    { items: [{ rel: "a.bin", kind: "file", id: "unknown" }], revert: { done: ["a.bin"] } }, // Master 재현
    { items: [{ rel: "a.bin", kind: "file", id: "0:0" }], revert: { done: ["a.bin"] } },
    { items: [{ rel: "../x", kind: "file", id: "1:202" }], revert: { done: ["../x"] } },
    { items: [{ rel: "a.bin", kind: "link", id: "1:202" }], revert: { done: ["a.bin"] } },
    { items: [{ rel: "a.bin", kind: "file", id: "1:202" }, { rel: "a.bin", kind: "file", id: "1:203" }], revert: { done: ["a.bin"] } },
    { items: [{ rel: ADOPT_LOCK_NAME, kind: "file", id: "1:202" }], revert: { done: [ADOPT_LOCK_NAME] } },
    { items: [{ rel: "a.bin", kind: "file", id: "1:202" }], revert: { done: ["a.bin", "other.bin"] } },
    { items: [{ rel: "a.bin", kind: "file", id: "1:202" }], revert: { done: ["a.bin", "a.bin"] } },
    { items: [{ rel: "a.bin", kind: "file", id: "1:202" }], revert: { done: "a.bin" } },
    { items: [{ rel: "a.bin", kind: "file", id: "1:202" }], revert: [] },
    { items: "a.bin" },
  ];
  for (const x of bad) {
    const w = world();
    const j = journalOf(J(x));
    const r = await run(w, j, "reverted", pre);
    assert.equal(r.why, "journal-items", JSON.stringify(x));
    assert.deepEqual(w.calls, []);
    assert.equal(j.cur.adopt.releaseIntent, undefined);
  }
  // 정상 빈 대상(항목 없음·revert 칸 없음), 의도만 있는 항목(정체성 미기록), 구형(items 칸 없음)
  for (const x of [{ items: [] }, { items: [{ rel: "never.bin", kind: "file" }] }, { items: undefined }]) {
    const w = world();
    assert.equal((await run(w, journalOf(J(x)), "reverted", pre)).ok, true, JSON.stringify(x));
  }
});

test("Master 재현 — 제거 응답에 getter·숨은 키·심볼·상속 값이 섞이면 완료 기록 0, getter 실행 0", async () => {
  let getterRuns = 0;
  const responses = [
    () => Object.defineProperty({}, "removed", { get: () => (getterRuns++, true), enumerable: true }), // 열거형 getter
    () => Object.defineProperty({ removed: true }, "hidden", { value: 1, enumerable: false }), // 비열거형 추가 필드
    () => ({ removed: true, [Symbol("x")]: 1 }), // 심볼 추가 필드
    () => Object.create({ removed: true }), // 상속 값
    () => new Proxy({ removed: true }, { ownKeys: () => { throw new Error("trap"); } }), // 판정 중 예외
    () => ({ removed: "true" }),
  ];
  for (const make of responses) {
    const w = world();
    const j = journalOf(J());
    w.owner.removeLockGuarded = async () => make();
    const r = await run(w, j, "completed", post);
    assert.equal(r.why, "remove-unconfirmed");
    assert.equal(j.cur.adopt.releaseDone, undefined);
  }
  assert.equal(getterRuns, 0);
  // 정상 응답은 그대로 성공
  assert.equal((await run(world(), journalOf(J()), "completed", post)).ok, true);
});

test("Master 재현 — 복사 없이 넘기는 저널에서 해제 완료 칸이 상속·숨은 키면 already 0·재삭제 0, 정상은 그대로", async () => {
  const live = (cur) => ({ cur, guarded: true, log: [], async read() { return this.cur; }, async update(fn) { const r = await fn(this.cur); if (r && r.next) this.cur = r.next; return r; } });
  const trick = Object.assign(Object.create({ settingsCheck: "post" }), { jobId: "job1", toId: TO_ID, lockId: LOCK, reason: "completed", unused: 1 });
  const w = world();
  w.tree.delete(ADOPT_LOCK_NAME);
  const j = live(J({ releaseIntent: rec("completed"), releaseDone: trick }));
  const r = await run(w, j, "completed", post);
  assert.equal(r.why, "release-record-mismatch");
  assert.deepEqual(w.calls, []);
  const hidden = Object.defineProperty({ ...rec("completed") }, "h", { value: 1, enumerable: false });
  const j2 = live(J({ releaseIntent: hidden, releaseDone: rec("completed") }));
  assert.equal((await run(w, j2, "completed", post)).why, "release-record-mismatch");
  const j3 = live(J({ releaseIntent: rec("completed"), releaseDone: rec("completed") }));
  assert.deepEqual({ ...(await run(w, j3, "completed", post)) }, { ok: true, action: "released", already: true });
});

test("Master 재현 — 두 번째 구간에서 해제 의도에 숨은 칸이 붙거나 해제 완료가 늦게 생기면 JSON이 같아도 제거·완료 기록 0", async () => {
  // 복사 없이 넘기는 상호 배제 저널(두 번째 구간 콜백에 들어가기 직전 바꿈)
  const liveJ = (cur, before2) => {
    let n = 0;
    const j = { cur, guarded: true, async read() { return j.cur; }, async update(fn) { n += 1; if (n === 2) before2(j.cur); const r = await fn(j.cur); if (r && r.next) j.cur = r.next; return r; } };
    return j;
  };
  let getterRuns = 0;
  const muts = [
    (c) => Object.defineProperty(c.adopt.releaseIntent, "lateExtra", { value: true }), // Master 재현(비열거·JSON 동일)
    (c) => (c.adopt.releaseIntent[Symbol("x")] = 1),
    (c) => Object.defineProperty(c.adopt, "releaseDone", { value: { ...rec("completed") }, enumerable: false }), // 늦은 완료(JSON에 안 보임)
    (c) => Object.defineProperty(c.adopt, "releaseIntent", { get: () => (getterRuns++, rec("completed")), enumerable: true }),
  ];
  for (const m of muts) {
    for (const start of ["fresh", "u3"]) {
      const w = world();
      const j = liveJ(start === "u3" ? J({ releaseIntent: rec("completed") }) : J(), m);
      const r = await run(w, j, "completed", post);
      assert.equal(r.ok, false, start);
      assert.deepEqual(w.calls, [], start);
      assert.equal(w.tree.has(ADOPT_LOCK_NAME), true);
      assert.equal(Object.prototype.hasOwnProperty.call(j.cur.adopt, "releaseDone") && Object.getOwnPropertyDescriptor(j.cur.adopt, "releaseDone").enumerable, false);
    }
  }
  assert.equal(getterRuns, 0);
  // 정상 처음 실행·U3 재시도는 그대로
  const okLive = (cur) => liveJ(cur, () => {});
  assert.deepEqual({ ...(await run(world(), okLive(J()), "completed", post)) }, { ok: true, action: "released" });
  assert.deepEqual({ ...(await run(world(), okLive(J({ releaseIntent: rec("completed") })), "completed", post)) }, { ok: true, action: "released" });
});
