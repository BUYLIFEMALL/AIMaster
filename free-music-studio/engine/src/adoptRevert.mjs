// 사전 존재 빈 대상 채택 되돌리기(ENGINE-089-N3C, 문서 13-1 「채택 대상 되돌리기」·R1~R8·V1). 미연결 모의.
// 잠금 해제·설정 쓰기는 하지 않는다 — 모두 지운 뒤 같은 보호 경계에서 「잠금 하나뿐」을 확인하면 ready-to-release를 돌려줄 뿐이다.
// 폴더 자체(대상)는 지우지 않는다. 재귀 삭제를 쓰지 않는다 — 파일은 하나씩, 폴더는 비었을 때만.
//
// 신뢰 소유자 어댑터(owner) — adoptLock.mjs의 dirId·readLock에 더해:
//   owner.list(target, toId)               → 대상 안 전체 항목(하위 포함) [{ rel: "a/b.bin", kind: "file"|"dir"|"link"|"other", id: { dev, ino } }]
//   owner.statEntry(target, toId, rel)     → 그 항목의 지금 정체성 { dev, ino }, 없으면 code "ENOENT"
//   owner.removeEntry(target, toId, rel, id, kind) → 지금 정체성이 id일 때만 지움(파일 unlink / 폴더 rmdir — 비어 있지 않으면 "ENOTEMPTY"),
//                                            정체성이 다르면 "OWNER_MISMATCH"(삭제 0)
// 저널: adopt.items = [{ rel, kind, id? }](만들기 전 의도 → 만든 뒤 정체성 "dev:ino"), adopt.revert = { done: [rel…], deleting? }
import nodePath from "node:path";
import { ADOPT_LOCK_NAME, checkAdoptOwnership } from "./adoptLock.mjs";

const ID_TEXT = /^(0|[1-9][0-9]*):[1-9][0-9]*$/;
const knownId = (s) => !!s && typeof s.dev === "bigint" && typeof s.ino === "bigint" && s.dev >= 0n && s.ino > 0n;
const idText = (s) => `${s.dev}:${s.ino}`;
const idObj = (t) => {
  const [d, i] = t.split(":");
  return Object.freeze({ dev: BigInt(d), ino: BigInt(i) });
};
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const REL = /^(?!\/)(?!.*\/\/)(?!.*(^|\/)\.\.?(\/|$))[^\\:\0]+$/; // 상대 경로, 「/」 구분, . .. 칸 없음
const ownerOk = (o) => !!o && typeof o === "object" && ["dirId", "readLock", "list", "statEntry", "removeEntry"].every((k) => typeof o[k] === "function");
const journalOk = (j) => !!j && typeof j === "object" && typeof j.update === "function" && typeof j.read === "function";
const depth = (rel) => rel.split("/").length;
const hold = (why, extra = {}) => Object.freeze({ ok: false, needsCheck: true, why, ...extra });

/**
 * @returns {Promise<{ ok: true, action: "ready-to-release", removed } | { ok: false, needsCheck: true, why, removed? }>}
 */
export async function revertAdoptedTarget({ target, toId, jobId, genBefore, lockId, decision, owner, journal, p = nodePath } = {}) {
  // 진입 조건: N3b decideAdoptRecovery가 고른 행동이 정확히 revert일 때만(설정 확정 전·출발 경로 일치·완료 표식 없음·소유) — 아니면 호출 0
  if (!isObj(decision) || decision.action !== "revert" || Object.keys(decision).length !== 1) return Object.freeze({ ok: false, why: "not-revert-decision" });
  if (!ownerOk(owner) || !journalOk(journal)) return Object.freeze({ ok: false, why: "ownership-unprovable" });
  if (typeof toId !== "string" || !ID_TEXT.test(toId) || typeof lockId !== "string" || !ID_TEXT.test(lockId)) return Object.freeze({ ok: false, why: "invalid-input" });
  // checkAdoptOwnership은 획득용 createExclusive 자리까지 모양을 검사한다 — 되돌리기는 만들지 않으므로 항상 거절하는 자리만 채워 넘긴다
  // (소유 확인은 이 자리를 부르지 않음. adoptLock.mjs 쪽 모양 검사 분리는 Master 확인 뒤)
  const checkOwner = Object.freeze({
    dirId: (...a) => owner.dirId(...a),
    readLock: (...a) => owner.readLock(...a),
    createExclusive: async () => {
      throw Object.assign(new Error("not allowed"), { code: "NOT_ALLOWED" });
    },
  });
  const ident = { target, toId, jobId, genBefore, lockId, owner: checkOwner, journal, p };
  const T = idObj(toId);
  const sameJob = (cur) => isObj(cur) && cur.jobId === jobId && cur.genBefore === genBefore && isObj(cur.adopt) && cur.adopt.toId === toId && cur.adopt.lockId === lockId;

  // ── 선검사: 하나라도 어긋나면 효과 0 ──
  const own = await checkAdoptOwnership(ident);
  if (own.owner !== true) return hold("not-owner");
  let cur, entries;
  try {
    cur = await journal.read();
    entries = await owner.list(target, T);
  } catch {
    return hold("unknown");
  }
  if (!sameJob(cur) || !Array.isArray(entries)) return hold("journal-identity");
  const items = Array.isArray(cur.adopt.items) ? cur.adopt.items : [];
  const done = new Set(isObj(cur.adopt.revert) && Array.isArray(cur.adopt.revert.done) ? cur.adopt.revert.done : []);
  const deleting = isObj(cur.adopt.revert) ? cur.adopt.revert.deleting : undefined;
  const rec = new Map();
  for (const it of items) {
    if (!isObj(it) || typeof it.rel !== "string" || !REL.test(it.rel) || !["file", "dir"].includes(it.kind) || rec.has(it.rel)) return hold("journal-items");
    if (it.id !== undefined && (typeof it.id !== "string" || !ID_TEXT.test(it.id))) return hold("journal-items");
    rec.set(it.rel, it);
  }
  const seen = new Map();
  for (const e of entries) {
    if (!isObj(e) || typeof e.rel !== "string" || !knownId(e.id)) return hold("unknown");
    seen.set(e.rel, e);
  }
  for (const [rel, e] of seen) {
    if (rel === ADOPT_LOCK_NAME) {
      if (idText(e.id) !== lockId) return hold("lock-replaced");
      continue;
    }
    const it = rec.get(rel);
    if (!it) return hold("unrecorded-entry"); // R2 — 기록된 폴더 안쪽 포함(rel 원문은 내보내지 않음)
    if (it.id === undefined) return hold("intent-without-id"); // R4
    if (e.kind === "link" || e.kind === "other" || e.kind !== it.kind) return hold("entry-kind");
    if (idText(e.id) !== it.id) return hold("entry-replaced"); // R3
    if (done.has(rel)) return hold("done-but-present");
  }
  if (!seen.has(ADOPT_LOCK_NAME)) return hold("lock-missing");
  // 「삭제 의도」만 남은 채 끊김(R5 뒤 R7): 그 항목이 기록한 정체성 그대로 있으면 지워지지 않은 것 → 이어서 진행,
  // 사라졌거나 모양이 틀리면 누가 지웠는지 모르므로 멈춤
  if (deleting !== undefined) {
    const it = typeof deleting === "string" ? rec.get(deleting) : undefined;
    const e = it ? seen.get(deleting) : undefined;
    if (!it || !e || idText(e.id) !== it.id) return hold("interrupted-delete");
  }
  const todo = [];
  for (const it of rec.values()) {
    if (seen.has(it.rel)) todo.push(it);
    else if (it.id !== undefined && !done.has(it.rel)) return hold("vanished-without-record"); // R8
  }
  todo.sort((a, b) => (a.kind === b.kind ? depth(b.rel) - depth(a.rel) : a.kind === "file" ? -1 : 1));

  // ── 항목별: 의도 기록 → 직전 재확인 → 핸들 기준 삭제 → 없음 확인 → 완료 기록. 실패하면 그 순간부터 효과 0 ──
  let removed = 0;
  const mark = async (mut) => {
    const r = await journal.update((c) => (sameJob(c) ? { next: mut(c) } : { keep: "changed" }));
    if (!r || !r.next) throw Object.assign(new Error("journal"), { code: "JOURNAL_CHANGED" });
  };
  for (const it of todo) {
    try {
      await mark((c) => ({ ...c, adopt: { ...c.adopt, revert: { done: [...done], deleting: it.rel } } }));
      const dir = await owner.dirId(target);
      if (!knownId(dir) || idText(dir) !== toId) return hold("target-replaced", { removed });
      if ((await checkAdoptOwnership(ident)).owner !== true) return hold("not-owner", { removed });
      const now = await owner.statEntry(target, T, it.rel);
      if (!knownId(now) || idText(now) !== it.id) return hold("entry-replaced", { removed }); // R5
      await owner.removeEntry(target, T, it.rel, idObj(it.id), it.kind);
      try {
        await owner.statEntry(target, T, it.rel);
        return hold("still-present", { removed });
      } catch (e) {
        if (!e || e.code !== "ENOENT") return hold("unknown", { removed });
      }
      done.add(it.rel);
      await mark((c) => ({ ...c, adopt: { ...c.adopt, revert: { done: [...done] } } }));
      removed += 1;
    } catch (e) {
      return hold(e && e.code === "ENOTEMPTY" ? "dir-not-empty" : e && e.code === "OWNER_MISMATCH" ? "entry-replaced" : e && e.code === "JOURNAL_CHANGED" ? "journal-changed" : "unknown", { removed }); // R6 등
    }
  }

  // ── 마지막: 같은 보호 경계에서 대상 = 잠금 하나뿐(V1) ──
  try {
    if ((await checkAdoptOwnership(ident)).owner !== true) return hold("not-owner", { removed });
    const last = await owner.list(target, T);
    if (!Array.isArray(last) || last.length !== 1 || last[0].rel !== ADOPT_LOCK_NAME || !knownId(last[0].id) || idText(last[0].id) !== lockId) return hold("late-entry", { removed });
  } catch {
    return hold("unknown", { removed });
  }
  return Object.freeze({ ok: true, action: "ready-to-release", removed });
}
