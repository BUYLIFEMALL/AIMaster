// 채택 작업 최종 저널 정리(ENGINE-089-N3E, 문서 13-1 「조건부 해제」 5단계·판정 순서 2·Q1/Q2·U2). 미연결 모의.
// 영속 해제 증거(해제 의도·해제 완료 다섯 칸 일치) + 원래 잠금 부재가 확인될 때만 작업 기록을 조건부로 지운다.
// 잠금·대상 폴더·설정은 건드리지 않는다 — 그 자리의 새 잠금(다른 작업)은 보존.
//
// owner: readLock(target, toId, name) — adoptLock.mjs와 같은 조회
// journal: { guarded: true, update(async mutator), clearIfSame({ jobId, genBefore, fp }) → 정확히 { cleared: true } | { cleared: false } }
//   (persist.mjs createMoveJournal.clearIfSame과 같은 계약 — 같은 직렬 구간에서 「현재 본문 = fp」일 때만 지우고 없음까지 확인)
import { ADOPT_LOCK_NAME } from "./adoptLock.mjs";
import { readReleaseRecord, sameRelease } from "./adoptReleaseEvidence.mjs";

const ID_TEXT = /^(0|[1-9][0-9]*):[1-9][0-9]*$/;
const knownId = (s) => !!s && typeof s.dev === "bigint" && typeof s.ino === "bigint" && s.dev >= 0n && s.ino > 0n;
const idText = (s) => `${s.dev}:${s.ino}`;
const idObj = (t) => {
  const [d, i] = t.split(":");
  return Object.freeze({ dev: BigInt(d), ino: BigInt(i) });
};
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** 어댑터 응답의 단일 불리언 표시 — 자체 키가 정확히 key 하나인 불리언 데이터 속성일 때만, getter 실행 0(adoptRelease.mjs와 같은 규칙) */
function exactFlag(obj, key) {
  try {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return undefined;
    const keys = Reflect.ownKeys(obj);
    if (keys.length !== 1 || keys[0] !== key) return undefined;
    const d = Object.getOwnPropertyDescriptor(obj, key);
    if (!d || !("value" in d) || typeof d.value !== "boolean") return undefined;
    return d.value;
  } catch {
    return undefined;
  }
}
const settingsCheckOf = (reason) => (reason === "completed" ? "post" : reason === "reverted" ? "pre" : null);
/** 해제 기록을 공통 규칙으로 읽어 이번 기록 rec와 같을 때만 참(다섯 자체 열거 데이터 속성만, 접근자 실행 0) */
const sameRec = (raw, rec) => sameRelease(readReleaseRecord(raw), rec);
const hold = (why) => Object.freeze({ ok: false, needsCheck: true, why });

/**
 * @returns {Promise<{ ok: true, action: "cleared", keepLock?: true } | { ok: false, needsCheck?: true, why }>}
 */
export async function finishAdoptJournal({ target, toId, jobId, genBefore, lockId, reason, owner, journal } = {}) {
  const check = settingsCheckOf(reason);
  if (check === null || typeof toId !== "string" || !ID_TEXT.test(toId) || typeof lockId !== "string" || !ID_TEXT.test(lockId) || typeof jobId !== "string" || !jobId || !Number.isSafeInteger(genBefore) || genBefore < 0) {
    return Object.freeze({ ok: false, why: "invalid-input" });
  }
  if (!owner || typeof owner.readLock !== "function" || !journal || journal.guarded !== true || typeof journal.update !== "function" || typeof journal.clearIfSame !== "function") {
    return Object.freeze({ ok: false, why: "ownership-unprovable" });
  }
  const rec = Object.freeze({ jobId, toId, lockId, reason, settingsCheck: check });

  // ── 보호 구간(쓰기 0): 작업 식별 → 해제 의도·완료 일치 → 원래 잠금 부재 → 지문 ──
  let why = null;
  let fp = null;
  let keepLock = false;
  let verified = false;
  const CHECKED = Object.freeze({ keep: "checked" });
  let r;
  try {
    r = await journal.update(async (c) => {
      if (!isObj(c) || c.jobId !== jobId || c.genBefore !== genBefore || !isObj(c.adopt) || c.adopt.toId !== toId || c.adopt.lockId !== lockId) return (why = "journal-identity"), { keep: why };
      const a = c.adopt;
      if (a.releaseIntent === undefined || a.releaseDone === undefined) return (why = "release-incomplete"), { keep: why };
      if (!sameRec(a.releaseIntent, rec) || !sameRec(a.releaseDone, rec)) return (why = "release-record-mismatch"), { keep: why };
      let state;
      try {
        const l = await owner.readLock(target, idObj(toId), ADOPT_LOCK_NAME);
        state = isObj(l) && knownId(l.id) ? (idText(l.id) === lockId ? "original" : "other") : "unknown";
      } catch (e) {
        state = e && e.code === "ENOENT" ? "absent" : "unknown";
      }
      if (state === "original") return (why = "original-lock-present"), { keep: why };
      if (state === "unknown") return (why = "lock-unknown"), { keep: why };
      keepLock = state === "other";
      fp = JSON.stringify(c);
      verified = true;
      return CHECKED;
    });
  } catch {
    return hold("unknown");
  }
  if (why) return hold(why);
  if (!verified || r !== CHECKED || typeof fp !== "string") return hold("guard-unconfirmed");

  // ── 조건부 삭제: 지금 본문이 위 지문과 같을 때만(그사이 바뀌면 정리 0) ──
  let cr;
  try {
    cr = await journal.clearIfSame({ jobId, genBefore, fp });
  } catch {
    return hold("clear-unknown");
  }
  const cleared = exactFlag(cr, "cleared");
  if (cleared === false) return hold("journal-changed"); // 명확한 단일 데이터 속성 false만
  if (cleared !== true) return hold("clear-unconfirmed");
  return Object.freeze(keepLock ? { ok: true, action: "cleared", keepLock: true } : { ok: true, action: "cleared" });
}
