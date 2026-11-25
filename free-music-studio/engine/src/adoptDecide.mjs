// 사전 존재 빈 대상 채택 작업의 복구 판정(ENGINE-089-N3B, 문서 13-1 「복구 판정 순서」·「완료 표식과 잠금」·U1~U5·Q1~Q6·P1~P3).
// 순수 함수 — 이미 관측한 사실 스냅숏만 받아 다음 행동 하나를 고른다. 파일 시스템·저널 쓰기·잠금 해제·삭제·설정 쓰기 0. 미연결.
//
// 입력(모두 관측 결과, 부르는 쪽이 한 번 읽어 굳힌 값):
//   journal: { state: "ok", value } | { state: "unknown" }
//     value = { jobId, genBefore, adopt: { toId, attemptId, lockId?, releaseIntent?, releaseDone? } }
//     releaseIntent·releaseDone = { jobId, toId, lockId, reason: "completed"|"reverted", settingsCheck: "post"|"pre" }
//   lock: { state: "absent" } | { state: "present", id: "dev:ino", owned: boolean } | { state: "unknown" }
//     owned = checkAdoptOwnership 4조건 결과(N3a)
//   settings: { state: "ok", gen, lastJob, path } | { state: "unknown" }   — 그 종류의 설정 칸
//   from, to: 출발·대상 경로(문자열, 부르는 쪽이 같은 규칙으로 비교 가능한 형태)
//   marker: "valid" | "absent" | "unknown"   — 완료 표식(P6 읽기 동작 규칙 통과분만 valid)
//   onlyLock: true | false | "unknown"       — 대상 안 항목이 잠금 하나뿐인가(같은 보호 경계에서 관측)
// 출력(동결 객체):
//   { action: "journal-cleanup", reason, keepLock }   — 영속 해제 증거로 종결, 저널 정리만(새 잠금 보존)
//   { action: "complete", commitSettings }              — 설정 교체(필요하면) → 잠금 조건부 해제로
//   { action: "release-retry", reason }                 — 해제 의도 뒤·삭제 전 끊김(U3) 재검증 통과 → 해제 다시
//   { action: "revert" }                                 — 채택 대상 되돌리기(N3c)
//   { action: "hold", why }                              — 효과 0·needs-check
const REASONS = new Set(["completed", "reverted"]);
const CHECKS = new Set(["post", "pre"]);
const ID_TEXT = /^(0|[1-9][0-9]*):[1-9][0-9]*$/;
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const hold = (why) => Object.freeze({ action: "hold", why });
const out = (o) => Object.freeze(o);

/** 해제 기록 하나가 모양이 맞고 저널 작업 식별과 같은가 */
function releaseRec(r, j) {
  return (
    isObj(r) &&
    r.jobId === j.jobId &&
    r.toId === j.adopt.toId &&
    r.lockId === j.adopt.lockId &&
    REASONS.has(r.reason) &&
    CHECKS.has(r.settingsCheck) &&
    ((r.reason === "completed" && r.settingsCheck === "post") || (r.reason === "reverted" && r.settingsCheck === "pre"))
  );
}
const sameRelease = (a, b) => ["jobId", "toId", "lockId", "reason", "settingsCheck"].every((k) => a[k] === b[k]);

export function decideAdoptRecovery({ journal, lock, settings, from, to, marker, onlyLock } = {}) {
  // 1. 저널 최신본
  if (!isObj(journal) || journal.state !== "ok" || !isObj(journal.value)) return hold("journal-unknown");
  const j = journal.value;
  if (typeof j.jobId !== "string" || !j.jobId || !Number.isSafeInteger(j.genBefore) || j.genBefore < 0 || !isObj(j.adopt)) return hold("journal-unknown");
  const a = j.adopt;
  if (typeof a.toId !== "string" || !ID_TEXT.test(a.toId)) return hold("journal-unknown");
  // lockId 없는 채택 기록 = 획득 도중 끊김(L3·W3·W5) — 소유 증거 없음
  if (typeof a.lockId !== "string" || !ID_TEXT.test(a.lockId)) return hold("no-lock-id");
  if (!isObj(lock) || !["absent", "present", "unknown"].includes(lock.state)) return hold("lock-unknown");
  if (lock.state === "unknown") return hold("lock-unknown");
  // 「있음」 관측은 정체성이 확정 식별자(양의 inode)일 때만 믿는다 — 없거나 0:0이면 원래 잠금인지 새 잠금인지 모름(Master msg_67725e549730)
  if (lock.state === "present" && (typeof lock.id !== "string" || !ID_TEXT.test(lock.id))) return hold("lock-unknown");
  const lockIsOriginal = lock.state === "present" && lock.id === a.lockId;

  // 2. 영속 해제 증거가 먼저 — 단 lockId 하나로는 끝내지 않는다(Q1~Q6)
  if (a.releaseDone !== undefined) {
    if (a.releaseIntent === undefined) return hold("release-done-without-intent"); // Q4
    if (!releaseRec(a.releaseDone, j) || !releaseRec(a.releaseIntent, j) || !sameRelease(a.releaseDone, a.releaseIntent)) return hold("release-record-mismatch"); // Q3·Q5
    if (lockIsOriginal) return hold("original-lock-present"); // Q6
    // 원래 잠금 부재 확인: 자리 없음 또는 정체성이 다른 새 잠금(보존)
    return out({ action: "journal-cleanup", reason: a.releaseDone.reason, keepLock: lock.state === "present" });
  }
  if (a.releaseIntent !== undefined) {
    if (!releaseRec(a.releaseIntent, j)) return hold("release-record-mismatch");
    // U1: 해제 의도만 있고 잠금이 없음 — 없음만으로 성공 처리·재삭제 0
    if (!lockIsOriginal) return hold("released-without-done");
  }
  // 여기부터 원래 잠금을 소유하고 있어야 한다
  if (!lockIsOriginal) return hold(lock.state === "absent" ? "lock-missing" : "lock-replaced");
  if (lock.owned !== true) return hold("not-owner");

  // 3. 설정 사전검증
  if (!isObj(settings) || settings.state !== "ok") return hold("settings-unknown");
  const { gen, lastJob, path } = settings;
  if (!Number.isSafeInteger(gen) || typeof path !== "string" || typeof from !== "string" || typeof to !== "string") return hold("settings-unknown");
  // lastJob은 persist가 작업 번호 문자열로만 쓴다 — 처음 확정 전 미기록(undefined, 구형 호환)이거나 비어 있지 않은 문자열만 인정.
  // null·{}·숫자·빈 문자열·배열 등은 「확정 전」으로 보지 않고 보류(일반 분기·U3 재시도 모두, Master msg_5c2c2bc096ea)
  if (lastJob !== undefined && (typeof lastJob !== "string" || lastJob.length === 0)) return hold("settings-unknown");
  let phase;
  if (gen === j.genBefore && lastJob !== j.jobId) {
    if (path !== from) return hold("same-gen-path-mismatch"); // P1
    phase = "pre";
  } else if (lastJob === j.jobId && gen === j.genBefore + 1) {
    if (path !== to) return hold("committed-path-mismatch");
    phase = "post";
  } else return hold("settings-other"); // P3

  // 3-1. 해제 의도 뒤·삭제 전 끊김(U3) — 기록된 reason별 재검증
  if (a.releaseIntent !== undefined) {
    const r = a.releaseIntent.reason;
    if (r === "completed") {
      if (phase !== "post" || marker !== "valid") return hold("retry-recheck-failed"); // U5
      return out({ action: "release-retry", reason: r });
    }
    if (phase !== "pre" || marker !== "absent" || onlyLock !== true) return hold("retry-recheck-failed"); // U4
    return out({ action: "release-retry", reason: r });
  }

  // 4. 완료 표식 × 잠금(소유 통과한 상태)
  if (marker === "valid") return out({ action: "complete", commitSettings: phase === "pre" });
  if (marker === "absent") {
    if (phase === "post") return hold("committed-without-marker"); // P2
    return out({ action: "revert" });
  }
  return hold("marker-unknown");
}
