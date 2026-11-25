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
/** 삭제 보호 수단: 저널 어댑터가 update를 상호 배제 직렬 구간(비동기 mutator 지원)으로 돌린다고 선언했는가 — 아니면 삭제 0 */
const guardOk = (j) => j.guarded === true;
const depth = (rel) => rel.split("/").length;
const hold = (why, extra = {}) => Object.freeze({ ok: false, needsCheck: true, why, ...extra });

/**
 * @returns {Promise<{ ok: true, action: "ready-to-release", removed } | { ok: false, needsCheck: true, why, removed? }>}
 */
export async function revertAdoptedTarget({ target, toId, jobId, genBefore, lockId, decision, owner, journal, p = nodePath } = {}) {
  // 진입 조건: N3b decideAdoptRecovery가 고른 행동이 정확히 revert일 때만(설정 확정 전·출발 경로 일치·완료 표식 없음·소유) — 아니면 호출 0
  if (!isObj(decision) || decision.action !== "revert" || Object.keys(decision).length !== 1) return Object.freeze({ ok: false, why: "not-revert-decision" });
  if (!ownerOk(owner) || !journalOk(journal)) return Object.freeze({ ok: false, why: "ownership-unprovable" });
  if (!guardOk(journal)) return Object.freeze({ ok: false, why: "no-guard" }); // 보호 수단 미확인 → 호출·삭제 0
  if (typeof toId !== "string" || !ID_TEXT.test(toId) || typeof lockId !== "string" || !ID_TEXT.test(lockId)) return Object.freeze({ ok: false, why: "invalid-input" });
  const ident = { target, toId, jobId, genBefore, lockId, owner, journal, p };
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
  // 선검사 때 본 기록(되돌리기 진행 칸 revert만 뺀 저널 전체). 이후 의도·삭제 직전·완료 기록마다 최신본이 이것과 똑같아야 한다 —
  // 같은 작업 식별 그대로 항목만 빠지거나 바뀌어도(Master msg_60f990f787c5) 이전 목록으로 진행하지 않고 멈춘다
  const frame = (c) => {
    if (!isObj(c) || !isObj(c.adopt)) return null;
    const { revert, ...adoptRest } = c.adopt;
    return JSON.stringify({ ...c, adopt: adoptRest });
  };
  const base = frame(cur);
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
  let expectRevert = JSON.stringify(isObj(cur.adopt.revert) ? cur.adopt.revert : null); // 마지막으로 확인·기록한 진행 칸
  /** 최신본이 선검사 때 본 기록 그대로이고 진행 칸이 우리가 마지막으로 남긴 값 그대로인가 */
  const intact = (c) => sameJob(c) && frame(c) === base && JSON.stringify(isObj(c.adopt.revert) ? c.adopt.revert : null) === expectRevert;
  const changed = () => Object.assign(new Error("journal"), { code: "JOURNAL_CHANGED" });
  const mark = async (revert) => {
    const r = await journal.update((c) => (intact(c) ? { next: { ...c, adopt: { ...c.adopt, revert } } } : { keep: "changed" }));
    if (!r || !r.next) throw changed();
    expectRevert = JSON.stringify(revert);
  };
  for (const it of todo) {
    let stop = null; // 보호 구간 안에서 멈춘 이유
    let sent = null; // 보호 구간 mutator가 끝까지 돌아 돌려준 값(성공 근거)
    try {
      await mark({ done: [...done], deleting: it.rel });
      // ── 공유 보호 구간: 저널 직렬 구간(guarded update) 하나 안에서 최신 저널 검증 → 대상·소유·항목 정체성 재확인 →
      //    조건부 삭제 → 없음 확인 → 완료 기록. 이 구간이 끝날 때까지 다른 저널 기록은 들어오지 못한다(Master msg_c60f81fbdcc7).
      //    구간 안 소유 확인은 이 구간의 최신본을 읽는 저널 보기로 한다(같은 직렬 구간을 다시 잡지 않음).
      const r = await journal.update(async (c) => {
        if (!intact(c)) return (stop = "journal-changed"), { keep: "changed" };
        const view = { read: async () => JSON.parse(JSON.stringify(c)), update: journal.update };
        const dir = await owner.dirId(target);
        if (!knownId(dir) || idText(dir) !== toId) return (stop = "target-replaced"), { keep: stop };
        if ((await checkAdoptOwnership({ ...ident, journal: view })).owner !== true) return (stop = "not-owner"), { keep: stop };
        const now = await owner.statEntry(target, T, it.rel);
        if (!knownId(now) || idText(now) !== it.id) return (stop = "entry-replaced"), { keep: stop }; // R5
        await owner.removeEntry(target, T, it.rel, idObj(it.id), it.kind);
        removed += 1; // 실제로 지워졌다 — 이후가 막혀도 개수는 정확히 알린다
        try {
          await owner.statEntry(target, T, it.rel);
          return (stop = "still-present"), { keep: stop };
        } catch (e) {
          if (!e || e.code !== "ENOENT") return (stop = "unknown"), { keep: stop };
        }
        const revert = { done: [...done, it.rel] };
        sent = { next: { ...c, adopt: { ...c.adopt, revert } }, revert };
        return sent;
      });
      if (stop) return hold(stop, { removed });
      // 보호 구간이 이 mutator를 실제로 끝까지 돌리고 그 반환값 그대로를 돌려줬을 때만 완료로 본다
      if (!sent || r !== sent) return hold("guard-unconfirmed", { removed });
      done.add(it.rel);
      expectRevert = JSON.stringify(r.revert);
    } catch (e) {
      return hold(e && e.code === "ENOTEMPTY" ? "dir-not-empty" : e && e.code === "OWNER_MISMATCH" ? "entry-replaced" : e && e.code === "JOURNAL_CHANGED" ? "journal-changed" : "unknown", { removed }); // R6 등
    }
  }

  // ── 마지막: 같은 저널 보호 구간 안에서(쓰기 0) 최신본 = 선검사 frame + 마지막 완료 기록, 잠금 소유, 대상 = 원래 잠금 하나뿐(V1) ──
  //    ready는 「해제 준비」 신호일 뿐 — 이후 해제 단계는 해제 직전에 스스로 다시 확인한다(Master msg_6b5447256126)
  // 성공 근거: mutator가 모든 검사를 실제로 끝냈고(verified), 보호 구간이 그 mutator의 반환값 그대로를 돌려줬을 때만.
  // 어댑터가 콜백을 건너뛰거나 다른 값을 돌려주면 needs-check(Master msg_8cfc2ffe8f3b)
  let why = null;
  let verified = false;
  const CHECKED = Object.freeze({ keep: "checked" });
  let r;
  try {
    r = await journal.update(async (c) => {
      if (!intact(c)) return (why = "journal-changed"), { keep: why };
      const view = { read: async () => JSON.parse(JSON.stringify(c)), update: journal.update };
      if ((await checkAdoptOwnership({ ...ident, journal: view })).owner !== true) return (why = "not-owner"), { keep: why };
      const last = await owner.list(target, T);
      if (!Array.isArray(last) || last.length !== 1 || last[0].rel !== ADOPT_LOCK_NAME || !knownId(last[0].id) || idText(last[0].id) !== lockId) return (why = "late-entry"), { keep: why };
      verified = true;
      return CHECKED; // 확인만 — 저널 쓰기 0
    });
  } catch {
    return hold("unknown", { removed });
  }
  if (why) return hold(why, { removed });
  if (!verified || r !== CHECKED) return hold("guard-unconfirmed", { removed });
  return Object.freeze({ ok: true, action: "ready-to-release", removed });
}
