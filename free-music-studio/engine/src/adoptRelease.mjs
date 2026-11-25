// 채택 잠금 조건부 해제(ENGINE-089-N3D, 문서 13-1 「조건부 해제」·U1~U5·V1·Q1~Q6, Master msg_a44a64e19edf). 미연결 모의.
// 해제 의도 영속 → 같은 보호 구간에서 최신 저널·작업·대상·원래 잠금 소유·이유별 증거를 직전 재확인 → 그 잠금만 조건부 삭제
// → 명시적 없음 확인 → 다섯 칸이 같은 해제 완료 기록. 최종 저널 정리는 하지 않는다(N3b journal-cleanup 판정 뒤 별도).
// ready-to-release 같은 신호만으로는 실행하지 않는다 — 증거는 이 함수가 보호 구간 안에서 직접 다시 본다.
//
// owner(신뢰 소유자 어댑터): dirId·readLock(adoptLock.mjs와 같음) + list(target, toId)(adoptRevert.mjs와 같음)
//   + removeLockGuarded({ target, toId, name, lockId, text, onlyLock }) → 한 원자 경계 안에서 대상 정체성 = toId·잠금 정체성 = lockId·
//     잠금 내용 = text·(onlyLock이면) 대상 안 = 그 잠금 하나뿐을 확인하고 지운 뒤 정확히 { removed: true }.
//     거절은 code "TARGET_MISMATCH"·"OWNER_MISMATCH"·"NOT_ONLY"(삭제 0). owner.atomicRemove === true는 단독 조건까지
//     삽입과 경합 없이 보장한다는 선언 — reverted는 이 선언이 없으면 삭제 0(only-lock-unprovable)
// observe(): 이유별 증거를 지금 다시 관측해 돌려준다 — { settings: { gen, lastJob, path } | null, marker: "valid"|"absent"|"unknown" }
// journal: { read, update(async mutator), guarded: true } — 상호 배제를 선언하지 않으면 호출 0
import nodePath from "node:path";
import { ADOPT_LOCK_NAME, checkAdoptOwnership } from "./adoptLock.mjs";
import { readReleaseRecord, sameRelease } from "./adoptReleaseEvidence.mjs";

const ID_TEXT = /^(0|[1-9][0-9]*):[1-9][0-9]*$/;
const knownId = (s) => !!s && typeof s.dev === "bigint" && typeof s.ino === "bigint" && s.dev >= 0n && s.ino > 0n;
const idText = (s) => `${s.dev}:${s.ino}`;
const idObj = (t) => {
  const [d, i] = t.split(":");
  return Object.freeze({ dev: BigInt(d), ino: BigInt(i) });
};
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/**
 * 어댑터 응답의 단일 불리언 표시 읽기 — getter를 실행하지 않는다(Master msg_99f39174c678).
 * 응답의 모든 자체 키(심볼·숨은 키 포함)가 정확히 key 하나이고, 그것이 불리언 값의 자체 데이터 속성일 때만 그 값, 아니면 undefined(불명).
 */
function exactFlag(obj, key) {
  try {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return undefined;
    const keys = Reflect.ownKeys(obj);
    if (keys.length !== 1 || keys[0] !== key) return undefined;
    const d = Object.getOwnPropertyDescriptor(obj, key);
    if (!d || !("value" in d) || typeof d.value !== "boolean") return undefined;
    return d.value;
  } catch {
    return undefined; // 프록시 등 판정 중 예외 → 불명
  }
}
const settingsCheckOf = (reason) => (reason === "completed" ? "post" : reason === "reverted" ? "pre" : null); // 정확한 두 문자열만(상속 속성 차단)
const REL = /^(?!\/)(?!.*\/\/)(?!.*(^|\/)\.\.?(\/|$))[^\\:\0]+$/; // N3c와 같은 상대 경로 규칙
const ownerOk = (o) => !!o && typeof o === "object" && ["dirId", "readLock", "list", "removeLockGuarded"].every((k) => typeof o[k] === "function");
const journalOk = (j) => !!j && typeof j === "object" && typeof j.update === "function" && typeof j.read === "function" && j.guarded === true;
const hold = (why) => Object.freeze({ ok: false, needsCheck: true, why });
/**
 * adopt 칸에서 해제 기록 칸 하나를 접근자 실행 없이 꺼낸다 — 없음(상속도 없음) → { absent: true },
 * 자체 데이터 속성 → { value }, 접근자·상속·판정 예외 → { ambiguous: true }
 */
function slot(adopt, key) {
  try {
    const d = Object.getOwnPropertyDescriptor(adopt, key);
    if (!d) return key in adopt ? { ambiguous: true } : { absent: true };
    return "value" in d ? { value: d.value } : { ambiguous: true };
  } catch {
    return { ambiguous: true };
  }
}
/** 해제 기록을 공통 규칙으로 읽어(다섯 자체 열거 데이터 속성만, 접근자 실행 0) 이번 기록 rec와 같을 때만 참 */
const sameRec = (raw, rec) => sameRelease(readReleaseRecord(raw), rec);
const okLastJob = (v) => v === undefined || (typeof v === "string" && v.length > 0);

/**
 * @returns {Promise<{ ok: true, action: "released", already?: true, keepLock?: true } | { ok: false, needsCheck?: true, why }>}
 */
export async function releaseAdoptLock({ target, toId, jobId, genBefore, lockId, reason, from, to, owner, journal, observe, p = nodePath } = {}) {
  if (settingsCheckOf(reason) === null || typeof toId !== "string" || !ID_TEXT.test(toId) || typeof lockId !== "string" || !ID_TEXT.test(lockId) || typeof from !== "string" || typeof to !== "string") {
    return Object.freeze({ ok: false, why: "invalid-input" });
  }
  if (!ownerOk(owner) || !journalOk(journal) || typeof observe !== "function") return Object.freeze({ ok: false, why: "ownership-unprovable" });
  const T = idObj(toId);
  const rec = Object.freeze({ jobId, toId, lockId, reason, settingsCheck: settingsCheckOf(reason) });
  // reverted의 「원래 잠금 단독」은 삭제와 같은 원자 경계에서만 보장된다 — 어댑터가 그 능력을 선언하지 않으면 삭제 0(Master msg_2601c43ce3fa)
  if (reason === "reverted" && owner.atomicRemove !== true) return Object.freeze({ ok: false, why: "only-lock-unprovable" });
  const sameJob = (c) => isObj(c) && c.jobId === jobId && c.genBefore === genBefore && isObj(c.adopt) && c.adopt.toId === toId && c.adopt.lockId === lockId;
  const clone = (v) => JSON.parse(JSON.stringify(v));

  /** 원래 잠금 관측: "original" | "absent" | "other" | "unknown" */
  const lockState = async () => {
    try {
      const l = await owner.readLock(target, T, ADOPT_LOCK_NAME);
      if (!isObj(l) || !knownId(l.id)) return "unknown";
      return idText(l.id) === lockId ? "original" : "other";
    } catch (e) {
      return e && e.code === "ENOENT" ? "absent" : "unknown";
    }
  };

  /** 보호 구간 안 이유별 증거(최신본 c 기준) — 통과하면 null, 아니면 보류 이유 */
  const evidenceOnly = async (c) => {
    const o = await observe();
    const s = isObj(o) ? o.settings : null;
    if (!isObj(s) || !Number.isSafeInteger(s.gen) || typeof s.path !== "string" || !okLastJob(s.lastJob)) return "settings-unknown";
    if (reason === "completed") {
      if (!(s.lastJob === jobId && s.gen === genBefore + 1 && s.path === to)) return "settings-mismatch";
      if (o.marker !== "valid") return "marker-mismatch";
      return null;
    }
    if (!(s.gen === genBefore && s.lastJob !== jobId && s.path === from)) return "settings-mismatch";
    if (o.marker !== "absent") return "marker-mismatch";
    // 되돌리기 완료 기록 — N3c 기록 형식 그대로 검증(훼손 형식은 보류). items·revert 칸이 없으면 빈 대상(구형 기록 의미 유지)
    const a = c.adopt;
    if (a.items !== undefined && !Array.isArray(a.items)) return "journal-items";
    const items = a.items ?? [];
    const rels = new Set();
    for (const it of items) {
      if (!isObj(it) || typeof it.rel !== "string" || !REL.test(it.rel) || it.rel === ADOPT_LOCK_NAME || !["file", "dir"].includes(it.kind) || rels.has(it.rel)) return "journal-items";
      if (it.id !== undefined && (typeof it.id !== "string" || !ID_TEXT.test(it.id))) return "journal-items";
      rels.add(it.rel);
    }
    if (a.revert !== undefined && !isObj(a.revert)) return "journal-items";
    const rv = a.revert ?? { done: [] };
    if (rv.deleting !== undefined) return "revert-incomplete";
    if (!Array.isArray(rv.done) || rv.done.some((r) => typeof r !== "string" || !rels.has(r)) || new Set(rv.done).size !== rv.done.length) return "journal-items";
    const done = new Set(rv.done);
    if (items.some((it) => it.id !== undefined && !done.has(it.rel))) return "revert-incomplete";
    // 원래 잠금 단독(V1)
    const last = await owner.list(target, T);
    if (!Array.isArray(last) || last.length !== 1 || last[0].rel !== ADOPT_LOCK_NAME || !knownId(last[0].id) || idText(last[0].id) !== lockId) return "late-entry";
    return null;
  };
  /** 대상·소유 확인 — 이유별 증거 관측 뒤, 기록·삭제 바로 직전에 마지막으로(그사이 잠금 내용·정체성 교체를 잡음) */
  const ownership = async (c) => {
    const dir = await owner.dirId(target);
    if (!knownId(dir) || idText(dir) !== toId) return "target-replaced";
    const view = { read: async () => clone(c), update: journal.update };
    if ((await checkAdoptOwnership({ target, toId, jobId, genBefore, lockId, owner, journal: view, p })).owner !== true) return "not-owner";
    return null;
  };
  const evidence = async (c) => (await evidenceOnly(c)) ?? (await ownership(c));

  // ── 구간 1: 해제 기록 상태 판정 → (없으면) 증거 확인 뒤 해제 의도 영속 ──
  let why = null;
  let phase = null; // "released" | "keep-new" | "go"
  let expect = null; // 구간 2에서 최신본이 이것과 똑같아야 함
  let sentA = null;
  let rA;
  try {
    rA = await journal.update(async (c) => {
      if (!sameJob(c)) return (why = "journal-identity"), { keep: why };
      const a = c.adopt;
      if (a.releaseDone !== undefined) {
        // 같은 완료 기록 재시도 — 다시 지우지 않는다
        if (!sameRec(a.releaseDone, rec) || !sameRec(a.releaseIntent, rec)) return (why = "release-record-mismatch"), { keep: why };
        const ls = await lockState();
        if (ls === "absent") phase = "released";
        else if (ls === "other") phase = "keep-new";
        else return (why = ls === "original" ? "original-lock-present" : "lock-unknown"), { keep: why };
        sentA = { keep: "already" };
        return sentA;
      }
      if (a.releaseIntent !== undefined) {
        if (!sameRec(a.releaseIntent, rec)) return (why = "release-record-mismatch"), { keep: why };
        // U1: 의도만 있고 원래 잠금이 없음 — 성공 처리·재삭제 0
        const ls = await lockState();
        if (ls !== "original") return (why = ls === "absent" || ls === "other" ? "released-without-done" : "lock-unknown"), { keep: why };
        const ev = await evidence(c); // U3 재시도 — 이유별 재검증
        if (ev) return (why = ev), { keep: why };
        phase = "go";
        expect = JSON.stringify(c);
        sentA = { keep: "intent-present" };
        return sentA;
      }
      if ((await lockState()) !== "original") return (why = "lock-replaced"), { keep: why };
      const ev = await evidence(c);
      if (ev) return (why = ev), { keep: why };
      const next = { ...c, adopt: { ...a, releaseIntent: { ...rec } } };
      phase = "go";
      expect = JSON.stringify(next);
      sentA = { next };
      return sentA;
    });
  } catch {
    return hold("unknown");
  }
  if (why) return hold(why);
  if (!sentA || rA !== sentA) return hold("guard-unconfirmed");
  if (phase === "released") return Object.freeze({ ok: true, action: "released", already: true });
  if (phase === "keep-new") return Object.freeze({ ok: true, action: "released", already: true, keepLock: true });

  // ── 구간 2: 최신본 = 구간 1 결과 그대로 → 증거 재확인 → 그 잠금만 조건부 삭제 → 없음 확인 → 해제 완료 ──
  let sentB = null;
  let rB;
  try {
    rB = await journal.update(async (c) => {
      if (!sameJob(c)) return (why = "journal-changed"), { keep: why };
      // 해제 증거를 JSON 직렬화보다 먼저 — 접근자 실행 없이 최신 해제 의도가 공통 규칙상 이번 기록 그대로인지,
      // 해제 완료 칸이 새로 생기지 않았는지 확인(숨은·심볼 키가 붙거나 늦은 완료 기록이면 JSON이 같아도 보류, Master msg_c59fee7aff81)
      const ri = slot(c.adopt, "releaseIntent");
      if (ri.ambiguous || ri.absent || !sameRec(ri.value, rec)) return (why = "release-record-mismatch"), { keep: why };
      const rd = slot(c.adopt, "releaseDone");
      if (!rd.absent) return (why = "late-release-done"), { keep: why };
      if (JSON.stringify(c) !== expect) return (why = "journal-changed"), { keep: why };
      if ((await lockState()) !== "original") return (why = "lock-replaced"), { keep: why };
      const ev = await evidence(c);
      if (ev) return (why = ev), { keep: why };
      // 신뢰 소유자의 조건부 제거 경계: 대상 정체성·잠금 정체성·잠금 내용(= jobId)·(reverted면) 대상 = 원래 잠금 단독을
      // 같은 원자 동작 안에서 확인하고 지운다. 정확히 { removed: true }만 인정, 그 밖·거절은 삭제 없음으로 보고 보류
      let rm;
      try {
        rm = await owner.removeLockGuarded({ target, toId: T, name: ADOPT_LOCK_NAME, lockId: idObj(lockId), text: jobId, onlyLock: reason === "reverted" });
      } catch (e) {
        const code = e && e.code;
        return (why = code === "NOT_ONLY" ? "late-entry" : code === "OWNER_MISMATCH" ? "lock-replaced" : code === "TARGET_MISMATCH" ? "target-replaced" : "unknown"), { keep: why };
      }
      if (exactFlag(rm, "removed") !== true) return (why = "remove-unconfirmed"), { keep: why }; // 불명 응답 → 완료 기록 0
      if ((await lockState()) !== "absent") return (why = "still-present"), { keep: why }; // 명시적 없음만 인정
      sentB = { next: { ...c, adopt: { ...c.adopt, releaseDone: { ...rec } } } };
      return sentB;
    });
  } catch (e) {
    return hold(e && e.code === "OWNER_MISMATCH" ? "lock-replaced" : "unknown");
  }
  if (why) return hold(why);
  if (!sentB || rB !== sentB) return hold("guard-unconfirmed");
  return Object.freeze({ ok: true, action: "released" });
}
