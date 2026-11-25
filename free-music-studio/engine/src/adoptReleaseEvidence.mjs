// 해제 기록(releaseIntent·releaseDone) 공통 읽기 — N3b·N3d·N3e가 같은 규칙으로 쓴다(ENGINE-089-N3-EVIDENCE, Master msg_93838ecd1f81).
// 기록이 정확히 다섯 개의 자체·열거·데이터 속성(jobId·toId·lockId·reason·settingsCheck)만 가지고 값 형식이 맞을 때만
// 굳힌 사본을 돌려준다. 추가 자체 키(숨은·심볼), 상속 값, 접근자(getter/setter), 판정 중 예외는 null(보류). 접근자는 실행하지 않는다.
// 이후 판단은 원본이 아니라 이 사본 값만 쓴다.

export const RELEASE_FIELDS = Object.freeze(["jobId", "toId", "lockId", "reason", "settingsCheck"]);
const ID_TEXT = /^(0|[1-9][0-9]*):[1-9][0-9]*$/;
const PAIR = (reason) => (reason === "completed" ? "post" : reason === "reverted" ? "pre" : null);

/** @returns {Readonly<{ jobId, toId, lockId, reason, settingsCheck }> | null} */
export function readReleaseRecord(rec) {
  try {
    if (!rec || typeof rec !== "object" || Array.isArray(rec)) return null;
    const keys = Reflect.ownKeys(rec);
    if (keys.length !== RELEASE_FIELDS.length || !RELEASE_FIELDS.every((k) => keys.includes(k))) return null;
    const v = {};
    for (const k of RELEASE_FIELDS) {
      const d = Object.getOwnPropertyDescriptor(rec, k);
      if (!d || !("value" in d) || d.enumerable !== true || typeof d.value !== "string") return null;
      v[k] = d.value;
    }
    if (!v.jobId || !ID_TEXT.test(v.toId) || !ID_TEXT.test(v.lockId) || PAIR(v.reason) === null || v.settingsCheck !== PAIR(v.reason)) return null;
    return Object.freeze(v);
  } catch {
    return null;
  }
}

/** 두 사본(readReleaseRecord 결과)의 다섯 값이 모두 같은가 */
export const sameRelease = (a, b) => !!a && !!b && RELEASE_FIELDS.every((k) => a[k] === b[k]);
