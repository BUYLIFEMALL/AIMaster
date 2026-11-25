// N3e 최종 저널 정리 — 메모리 시험용 소유자·상호 배제 저널(clearIfSame 포함)만. Q1·Q2·Q4~Q6·U1·U2(문서 13-1).
import { test } from "node:test";
import assert from "node:assert/strict";
import { finishAdoptJournal } from "../src/adoptFinish.mjs";
import { ADOPT_LOCK_NAME } from "../src/adoptLock.mjs";

const TO_ID = "1:10";
const LOCK = "1:100";
const code = (c) => Object.assign(new Error(c), { code: c });
const id = (t) => {
  const [d, i] = t.split(":");
  return { dev: BigInt(d), ino: BigInt(i) };
};
function ownerOf(lock) {
  const st = { lock, reads: 0 };
  st.owner = {
    async readLock(t, toId, name) {
      st.reads += 1;
      assert.equal(name, ADOPT_LOCK_NAME);
      if (st.lock === null) throw code("ENOENT");
      if (st.lock === "err") throw code("EACCES");
      return { id: id(st.lock), text: "job?" };
    },
  };
  return st;
}
function journalOf(cur) {
  let chain = Promise.resolve();
  const lock = (task) => {
    const run = chain.then(task);
    chain = run.catch(() => {});
    return run;
  };
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const j = {
    cur,
    guarded: true,
    log: [],
    update(fn) {
      return lock(async () => {
        const r = await fn(clone(j.cur));
        if (r && r.next) j.cur = r.next;
        j.log.push("update");
        return r;
      });
    },
    clearIfSame(token) {
      return lock(async () => {
        j.log.push("clear");
        if (j.cur === null) return { cleared: false };
        if (j.cur.jobId !== token.jobId || j.cur.genBefore !== token.genBefore || JSON.stringify(j.cur) !== token.fp) return { cleared: false };
        j.cur = null;
        return { cleared: true };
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
const rec = (reason, x = {}) => ({ jobId: "job1", toId: TO_ID, lockId: LOCK, reason, settingsCheck: reason === "completed" ? "post" : "pre", ...x });
const J = (extra = {}) => ({ jobId: "job1", genBefore: 3, adopt: { toId: TO_ID, attemptId: "a1a1a1a1a1a1a1a1", lockId: LOCK, ...extra } });
const DONE = (reason) => J({ releaseIntent: rec(reason), releaseDone: rec(reason) });
const run = (o, j, reason) => finishAdoptJournal({ target: "E:\\R\\Image_Model", toId: TO_ID, jobId: "job1", genBefore: 3, lockId: LOCK, reason, owner: o.owner, journal: j });

test("Q1·U2 — 해제 의도·완료 일치 + 원래 잠금 없음: 조건부로 저널 정리(completed·reverted 모두)", async () => {
  for (const reason of ["completed", "reverted"]) {
    const o = ownerOf(null);
    const j = journalOf(DONE(reason));
    assert.deepEqual({ ...(await run(o, j, reason)) }, { ok: true, action: "cleared" });
    assert.equal(j.cur, null);
    assert.deepEqual(j.log, ["update", "clear"]);
  }
});

test("Q2 — 그 자리에 다른 정체성의 새 잠금: 잠금은 그대로 두고 내 저널만 정리", async () => {
  const o = ownerOf("1:555");
  const j = journalOf(DONE("completed"));
  assert.deepEqual({ ...(await run(o, j, "completed")) }, { ok: true, action: "cleared", keepLock: true });
  assert.equal(o.lock, "1:555");
});

test("Q4~Q6·U1 — 기록 불완전·불일치·원래 잠금 남음·불명은 보류, 저널 그대로", async () => {
  const cases = [
    [J({ releaseIntent: rec("completed") }), null, "release-incomplete"], // U1
    [J({ releaseDone: rec("completed") }), null, "release-incomplete"], // Q4
    [J({ releaseIntent: rec("completed"), releaseDone: rec("completed", { lockId: "1:101" }) }), null, "release-record-mismatch"],
    [J({ releaseIntent: rec("completed"), releaseDone: { ...rec("completed"), extra: 1 } }), null, "release-record-mismatch"],
    [DONE("reverted"), null, "release-record-mismatch"], // 이번 reason과 다름
    [DONE("completed"), LOCK, "original-lock-present"], // Q6
    [DONE("completed"), "err", "lock-unknown"],
    [{ ...DONE("completed"), genBefore: 4 }, null, "journal-identity"],
  ];
  for (const [jv, lock, why] of cases) {
    const o = ownerOf(lock);
    const j = journalOf(jv);
    const before = JSON.stringify(j.cur);
    const r = await run(o, j, "completed");
    assert.equal(r.why, why, why);
    assert.equal(JSON.stringify(j.cur), before);
    assert.equal(j.log.includes("clear"), false);
  }
});

test("확인 구간과 정리 사이 다른 기록자 변경 — 지문 불일치로 정리 0", async () => {
  const o = ownerOf(null);
  const j = journalOf(DONE("completed"));
  const upd = j.update;
  j.update = async (fn) => {
    const r = await upd(fn);
    await j.external((c) => (c.note = "other"));
    return r;
  };
  const r = await run(o, j, "completed");
  assert.equal(r.why, "journal-changed");
  assert.equal(j.cur.note, "other");
});

test("성공 근거 — 보호 구간 콜백 생략·정리 결과 비정확·예외는 보류", async () => {
  for (const fake of [() => ({ keep: "checked" }), () => undefined]) {
    const j = journalOf(DONE("completed"));
    j.update = async () => fake();
    assert.equal((await run(ownerOf(null), j, "completed")).why, "guard-unconfirmed");
    assert.notEqual(j.cur, null);
  }
  for (const [ret, why] of [[{ cleared: true, extra: 1 }, "clear-unconfirmed"], [undefined, "clear-unconfirmed"], [{ cleared: "yes" }, "clear-unconfirmed"]]) {
    const j = journalOf(DONE("completed"));
    j.clearIfSame = async () => ret;
    assert.equal((await run(ownerOf(null), j, "completed")).why, why);
  }
  const j = journalOf(DONE("completed"));
  j.clearIfSame = async () => {
    throw code("JOURNAL_CLEAR_UNKNOWN");
  };
  assert.equal((await run(ownerOf(null), j, "completed")).why, "clear-unknown");
});

test("입구 — 잘못된 reason·식별값, guarded 미선언·어댑터 없음은 호출 0", async () => {
  const o = ownerOf(null);
  for (const reason of ["toString", "constructor", "", undefined]) {
    assert.equal((await run(o, journalOf(DONE("completed")), reason)).why, "invalid-input");
  }
  const j = journalOf(DONE("completed"));
  j.guarded = false;
  assert.equal((await run(o, j, "completed")).why, "ownership-unprovable");
  const j2 = journalOf(DONE("completed"));
  delete j2.clearIfSame;
  assert.equal((await run(o, j2, "completed")).why, "ownership-unprovable");
  assert.equal(o.reads, 0);
  assert.deepEqual([...j.log, ...j2.log], []);
});

test("Master 재현 — 정리 응답에 getter·숨은 키·심볼·상속 값이 섞이면 보류, false는 단일 데이터 속성일 때만 journal-changed", async () => {
  let getterRuns = 0;
  const odd = [
    () => Object.defineProperty({}, "cleared", { get: () => (getterRuns++, true), enumerable: true }),
    () => Object.defineProperty({ cleared: true }, "hidden", { value: 1, enumerable: false }),
    () => ({ cleared: true, [Symbol("x")]: 1 }),
    () => Object.create({ cleared: true }),
    () => Object.defineProperty({ cleared: false }, "hidden", { value: 1, enumerable: false }), // false도 숨은 키 있으면 불명
    () => new Proxy({ cleared: true }, { getOwnPropertyDescriptor: () => { throw new Error("trap"); } }),
  ];
  for (const make of odd) {
    const j = journalOf(DONE("completed"));
    j.clearIfSame = async () => make();
    assert.equal((await run(ownerOf(null), j, "completed")).why, "clear-unconfirmed");
  }
  assert.equal(getterRuns, 0);
  const jf = journalOf(DONE("completed"));
  jf.clearIfSame = async () => ({ cleared: false });
  assert.equal((await run(ownerOf(null), jf, "completed")).why, "journal-changed");
  assert.equal((await run(ownerOf(null), journalOf(DONE("completed")), "completed")).ok, true);
});

test("Master 재현 — 복사 없이 넘기는 저널에서 해제 기록 칸이 상속·숨은 키·심볼이면 정리 0", async () => {
  const mk = (cur) => {
    const j = journalOf(cur);
    j.update = async (fn) => fn(j.cur); // 복사하지 않고 그대로 넘김
    return j;
  };
  const tricks = [
    Object.assign(Object.create({ settingsCheck: "post" }), { jobId: "job1", toId: TO_ID, lockId: LOCK, reason: "completed", unused: 1 }),
    Object.defineProperty({ ...rec("completed") }, "h", { value: 1, enumerable: false }),
    { ...rec("completed"), [Symbol("x")]: 1 },
  ];
  for (const t of tricks) {
    for (const which of ["releaseDone", "releaseIntent"]) {
      const j = mk(J({ releaseIntent: rec("completed"), releaseDone: rec("completed"), [which]: t }));
      const r = await run(ownerOf(null), j, "completed");
      assert.equal(r.why, "release-record-mismatch", which);
      assert.equal(j.log.includes("clear"), false);
    }
  }
  assert.equal((await run(ownerOf(null), mk(DONE("completed")), "completed")).ok, true);
});
