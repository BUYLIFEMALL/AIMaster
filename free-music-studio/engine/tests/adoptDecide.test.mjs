// N3b 복구 판정 — 순수 함수 시험(문서 13-1 판정 순서·판단표·C·P·Q·U 줄).
import { test } from "node:test";
import assert from "node:assert/strict";
import { decideAdoptRecovery } from "../src/adoptDecide.mjs";

const FROM = "C:\\Data\\ImageModels";
const TO = "E:\\Free_AI_Model\\Image_Model";
const adopt = { toId: "1:10", attemptId: "a1a1a1a1a1a1a1a1", lockId: "1:100" };
const J = (extra = {}) => ({ state: "ok", value: { jobId: "job1", genBefore: 3, adopt: { ...adopt, ...extra } } });
const owned = { state: "present", id: "1:100", owned: true };
const pre = { state: "ok", gen: 3, lastJob: "old", path: FROM };
const post = { state: "ok", gen: 4, lastJob: "job1", path: TO };
const rel = (reason, extra = {}) => ({ jobId: "job1", toId: "1:10", lockId: "1:100", reason, settingsCheck: reason === "completed" ? "post" : "pre", ...extra });
const d = (o) => ({ ...decideAdoptRecovery({ journal: J(), lock: owned, settings: pre, from: FROM, to: TO, marker: "absent", onlyLock: true, ...o }) });

test("판단표 — C1 완료(확정 전이면 설정 교체), 확정 뒤면 교체 없이, 미완료면 되돌리기", () => {
  assert.deepEqual(d({ marker: "valid" }), { action: "complete", commitSettings: true });
  assert.deepEqual(d({ marker: "valid", settings: post }), { action: "complete", commitSettings: false });
  assert.deepEqual(d({}), { action: "revert" });
});

test("C2·C3 — 완료 표식 불명, 잠금 교체·소유 아님은 보류", () => {
  assert.equal(d({ marker: "unknown" }).why, "marker-unknown");
  assert.equal(d({ marker: "valid", lock: { state: "present", id: "1:999", owned: false } }).why, "lock-replaced");
  assert.equal(d({ marker: "valid", lock: { ...owned, owned: false } }).why, "not-owner");
  assert.equal(d({ lock: { state: "unknown" } }).why, "lock-unknown");
  assert.equal(d({ lock: { state: "absent" } }).why, "lock-missing");
});

test("P1~P3 — 설정 사전검증", () => {
  assert.equal(d({ settings: { ...pre, path: "D:\\Other" } }).why, "same-gen-path-mismatch");
  assert.equal(d({ settings: post }).why, "committed-without-marker"); // P2 표식 없음
  assert.equal(d({ settings: { state: "unknown" } }).why, "settings-unknown");
  assert.equal(d({ settings: { state: "ok", gen: 5, lastJob: "job9", path: TO } }).why, "settings-other");
  assert.equal(d({ settings: { ...post, path: "D:\\X" }, marker: "valid" }).why, "committed-path-mismatch");
});

test("저널 — 불명·lockId 없음(획득 도중 끊김)은 보류", () => {
  assert.equal(d({ journal: { state: "unknown" } }).why, "journal-unknown");
  assert.equal(d({ journal: { state: "ok", value: { jobId: "job1", genBefore: 3 } } }).why, "journal-unknown");
  const { lockId, ...noLock } = adopt;
  assert.equal(d({ journal: { state: "ok", value: { jobId: "job1", genBefore: 3, adopt: noLock } } }).why, "no-lock-id");
});

test("Q1·Q2 — 해제 의도·완료 일치 + 원래 잠금 없음이면 판단표 보지 않고 저널 정리만, 새 잠금 보존", () => {
  const j = J({ releaseIntent: rel("reverted"), releaseDone: rel("reverted") });
  // 설정·표식이 무엇이든(불명이어도) 우선 단계에서 끝
  assert.deepEqual(d({ journal: j, lock: { state: "absent" }, marker: "unknown", settings: { state: "unknown" } }), { action: "journal-cleanup", reason: "reverted", keepLock: false });
  assert.deepEqual(d({ journal: j, lock: { state: "present", id: "1:555", owned: false } }), { action: "journal-cleanup", reason: "reverted", keepLock: true });
  const jc = J({ releaseIntent: rel("completed"), releaseDone: rel("completed") });
  assert.deepEqual(d({ journal: jc, lock: { state: "absent" } }), { action: "journal-cleanup", reason: "completed", keepLock: false });
});

test("Q3~Q6 — lockId 하나로는 종결하지 않음", () => {
  // Q4 해제 완료만
  assert.equal(d({ journal: J({ releaseDone: rel("completed") }), lock: { state: "absent" } }).why, "release-done-without-intent");
  // Q3·Q5 칸 불일치
  for (const bad of [{ lockId: "1:101" }, { toId: "1:11" }, { jobId: "job2" }, { reason: "x" }, { settingsCheck: "pre" }]) {
    const r = d({ journal: J({ releaseIntent: rel("completed"), releaseDone: rel("completed", bad) }), lock: { state: "absent" } });
    assert.equal(r.why, "release-record-mismatch", JSON.stringify(bad));
  }
  // 해제 의도와 완료의 reason이 다름
  assert.equal(d({ journal: J({ releaseIntent: rel("reverted"), releaseDone: rel("completed") }), lock: { state: "absent" } }).why, "release-record-mismatch");
  // Q6 같은 lockId 잠금이 아직 있음
  assert.equal(d({ journal: J({ releaseIntent: rel("completed"), releaseDone: rel("completed") }) }).why, "original-lock-present");
  // 잠금 불명
  assert.equal(d({ journal: J({ releaseIntent: rel("completed"), releaseDone: rel("completed") }), lock: { state: "unknown" } }).why, "lock-unknown");
});

test("Master 재현 — 해제 기록이 모두 맞아도 「있음」 잠금의 정체성이 없거나 0:0이면 lock-unknown·정리 0", () => {
  const j = J({ releaseIntent: rel("reverted"), releaseDone: rel("reverted") });
  for (const id of [undefined, null, "", "0:0", "5:0", "1:010", 100, "x:1"]) {
    const r = d({ journal: j, lock: { state: "present", id, owned: false } });
    assert.deepEqual(r, { action: "hold", why: "lock-unknown" }, String(id));
  }
  // 회귀: 같은 lockId → 보류, 확인된 다른 lockId → 보존+정리, 명시 absent → 정상 종결
  assert.equal(d({ journal: j, lock: { state: "present", id: "1:100", owned: true } }).why, "original-lock-present");
  assert.deepEqual(d({ journal: j, lock: { state: "present", id: "0:5", owned: false } }), { action: "journal-cleanup", reason: "reverted", keepLock: true });
  assert.deepEqual(d({ journal: j, lock: { state: "absent" } }), { action: "journal-cleanup", reason: "reverted", keepLock: false });
  // 해제 기록이 없는 일반 경로에서도 정체성 없는 「있음」은 불명
  assert.equal(d({ lock: { state: "present", owned: true } }).why, "lock-unknown");
});

test("Master 재현 — 설정 lastJob이 비정상 값이면 revert·release-retry 대신 settings-unknown 보류", () => {
  for (const lastJob of [{}, null, 0, 7, "", [], true]) {
    const s = { ...pre, lastJob };
    assert.deepEqual(d({ settings: s }), { action: "hold", why: "settings-unknown" }, JSON.stringify(lastJob));
    assert.deepEqual(d({ settings: s, journal: J({ releaseIntent: rel("reverted") }) }), { action: "hold", why: "settings-unknown" }, JSON.stringify(lastJob));
    assert.equal(d({ settings: s, marker: "valid" }).why, "settings-unknown");
  }
  // 회귀: 구형 미기록(lastJob 칸 없음)은 확정 전으로 인정, 이전 작업 문자열·이 작업(확정 뒤)도 그대로
  const { lastJob: _drop, ...legacy } = pre;
  assert.deepEqual(d({ settings: legacy }), { action: "revert" });
  assert.deepEqual(d({ settings: { ...pre, lastJob: undefined }, journal: J({ releaseIntent: rel("reverted") }) }), { action: "release-retry", reason: "reverted" });
  assert.deepEqual(d({ settings: { ...pre, lastJob: "job0" } }), { action: "revert" });
  assert.deepEqual(d({ settings: post, marker: "valid" }), { action: "complete", commitSettings: false });
  // 검증된 종료 증거 분기는 설정을 보지 않음(비정상 lastJob이어도 정리)
  const jr = J({ releaseIntent: rel("reverted"), releaseDone: rel("reverted") });
  assert.deepEqual(d({ journal: jr, lock: { state: "absent" }, settings: { ...pre, lastJob: {} } }), { action: "journal-cleanup", reason: "reverted", keepLock: false });
});

test("U1 — 해제 의도만 있고 잠금 없음: 성공 처리·재삭제 0", () => {
  assert.equal(d({ journal: J({ releaseIntent: rel("completed") }), lock: { state: "absent" }, settings: post, marker: "valid" }).why, "released-without-done");
  assert.equal(d({ journal: J({ releaseIntent: rel("reverted") }), lock: { state: "present", id: "1:7", owned: false } }).why, "released-without-done");
});

test("U3~U5 — 해제 의도 뒤·삭제 전 끊김은 reason별 재검증 뒤에만 다시 해제", () => {
  assert.deepEqual(d({ journal: J({ releaseIntent: rel("completed") }), settings: post, marker: "valid" }), { action: "release-retry", reason: "completed" });
  assert.deepEqual(d({ journal: J({ releaseIntent: rel("reverted") }) }), { action: "release-retry", reason: "reverted" });
  // U5 completed인데 설정 확정 전·표식 없음
  assert.equal(d({ journal: J({ releaseIntent: rel("completed") }), marker: "valid" }).why, "retry-recheck-failed");
  assert.equal(d({ journal: J({ releaseIntent: rel("completed") }), settings: post, marker: "absent" }).why, "retry-recheck-failed");
  // U4 reverted인데 대상에 잠금 외 항목(또는 불명)
  assert.equal(d({ journal: J({ releaseIntent: rel("reverted") }), onlyLock: false }).why, "retry-recheck-failed");
  assert.equal(d({ journal: J({ releaseIntent: rel("reverted") }), onlyLock: "unknown" }).why, "retry-recheck-failed");
  // 소유 아님이면 재시도도 0
  assert.equal(d({ journal: J({ releaseIntent: rel("reverted") }), lock: { ...owned, owned: false } }).why, "not-owner");
});

test("결과는 동결 객체, 잘못된 입력은 보류", () => {
  assert.equal(Object.isFrozen(decideAdoptRecovery({})), true);
  assert.equal(decideAdoptRecovery().why, "journal-unknown");
});

test("Master 재현 — 해제 기록의 칸이 상속·접근자·숨은 키·심볼이면 정리 판정 0(접근자 실행 0)", () => {
  let getterRuns = 0;
  const base = rel("reverted");
  const tricks = [
    () => Object.assign(Object.create({ settingsCheck: "pre" }), { jobId: "job1", toId: "1:10", lockId: "1:100", reason: "reverted", unused: 1 }), // Master 재현
    () => Object.defineProperty({ ...base, settingsCheck: undefined }, "settingsCheck", { get: () => (getterRuns++, "pre"), enumerable: true }),
    () => Object.defineProperty({ ...base }, "hidden", { value: 1, enumerable: false }),
    () => ({ ...base, [Symbol("x")]: 1 }),
    () => Object.defineProperty({ ...base }, "reason", { value: "reverted", enumerable: false }),
  ];
  for (const make of tricks) {
    for (const which of ["releaseDone", "releaseIntent"]) {
      const adopt = { releaseIntent: rel("reverted"), releaseDone: rel("reverted"), [which]: make() };
      const j = { state: "ok", value: { jobId: "job1", genBefore: 3, adopt: { toId: "1:10", attemptId: "a1a1a1a1a1a1a1a1", lockId: "1:100", ...adopt } } };
      assert.equal(d({ journal: j, lock: { state: "absent" } }).why, "release-record-mismatch", which);
    }
  }
  assert.equal(getterRuns, 0);
  // U3 재시도도 해제 의도를 같은 규칙으로(상속 reason이면 재시도 0)
  const ri = Object.assign(Object.create({ reason: "reverted" }), { jobId: "job1", toId: "1:10", lockId: "1:100", settingsCheck: "pre", x: 1 });
  const ju = { state: "ok", value: { jobId: "job1", genBefore: 3, adopt: { toId: "1:10", attemptId: "a1a1a1a1a1a1a1a1", lockId: "1:100", releaseIntent: ri } } };
  assert.equal(d({ journal: ju }).why, "release-record-mismatch");
  // 정상 JSON 기록은 그대로
  assert.deepEqual(d({ journal: J({ releaseIntent: rel("reverted"), releaseDone: rel("reverted") }), lock: { state: "absent" } }), { action: "journal-cleanup", reason: "reverted", keepLock: false });
});
