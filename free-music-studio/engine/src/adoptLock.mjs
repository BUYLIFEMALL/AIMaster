// 사전 존재 빈 대상의 채택 잠금 — 획득·소유 확인(ENGINE-089-N3A, 문서 13-1 「채택 잠금」, Master msg_60f0d324027b).
// 해제·항목 삭제·되돌리기·설정은 하지 않는다(N3b·N3c 몫). 미연결 — 게이트웨이·실제 폴더에서 부르지 않는다.
//
// 모든 파일 작업은 신뢰 소유자 어댑터(owner)로만 한다 — 핸들 기준이라야 확인과 쓰기 사이 바꿔치기를 막을 수 있다(13-1 실행 경계).
//   owner.createExclusive(target, toId, name) → 대상 폴더가 지금도 정체성 toId일 때만 그 안에 name을 배타 생성(wx)해 핸들을 준다.
//       이미 있으면 code "EEXIST", 대상 정체성이 다르면 code "OWNER_MISMATCH"(생성 0).
//       핸들: { write(text) → 쓴 바이트 수, sync(), stat() → { dev, ino }(bigint, 이 핸들의 파일), close() }
//   owner.dirId(target) → 대상 폴더의 지금 정체성 { dev, ino }
//   owner.readLock(target, toId, name) → 대상이 toId일 때만 잠금 파일을 열어 { id: { dev, ino }, text } (없으면 code "ENOENT")
// 작업 기록(저널)은 journal.update(mutator)로만 바꾼다 — 직렬 구간에서 최신본 cur를 읽어 mutator(cur)가
//   { next }(그 값으로 디스크 확정) 또는 { keep: 이유 }(쓰기 0)를 돌려준다. update는 mutator의 반환값을 그대로 돌려준다.
//   journal.read() → 최신본(직렬 구간 밖, 소유 확인용 읽기).
// owner·journal이 없거나 모양이 틀리면 ownership-unprovable — 어떤 호출도 하지 않는다.
import nodePath from "node:path";
import { isJobId } from "./modelProbe.mjs";

export const ADOPT_LOCK_NAME = ".aimaster-adopt.lock";
const ID_TEXT = /^(0|[1-9][0-9]*):[1-9][0-9]*$/; // N2와 같은 확정 식별자(inode 1 이상)
const ATTEMPT = /^[0-9a-f]{16,64}$/;
const knownId = (s) => !!s && typeof s.dev === "bigint" && typeof s.ino === "bigint" && s.dev >= 0n && s.ino > 0n;
const idText = (s) => `${s.dev}:${s.ino}`;
const toIdObj = (t) => {
  const [d, i] = t.split(":");
  return Object.freeze({ dev: BigInt(d), ino: BigInt(i) });
};
const normAbs = (p, x) => typeof x === "string" && !!x && !x.includes("\0") && p.isAbsolute(x) && p.resolve(x) === x;
const ownerOk = (o) => !!o && typeof o === "object" && ["createExclusive", "dirId", "readLock"].every((k) => typeof o[k] === "function");
/** 소유 확인은 조회만 한다 — dirId·readLock만 있으면 된다(획득용 createExclusive는 요구하지 않음, Master msg_60f990f787c5) */
const lookOk = (o) => !!o && typeof o === "object" && ["dirId", "readLock"].every((k) => typeof o[k] === "function");
const journalOk = (j) => !!j && typeof j === "object" && typeof j.update === "function" && typeof j.read === "function";
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const sameJob = (cur, jobId, genBefore) => isObj(cur) && cur.jobId === jobId && cur.genBefore === genBefore;
/** 저널의 채택 칸이 정확히 「이번 시도의 의도(lockId 없음)」인가 — 덧붙은 칸 없이 */
const isMyIntent = (a, toId, attemptId) => isObj(a) && Object.keys(a).length === 2 && a.toId === toId && a.attemptId === attemptId;
const res = (ok, reason, extra = {}) => Object.freeze({ ok, ...(reason ? { reason } : {}), ...extra });

function checkInput({ target, toId, jobId, genBefore, p }) {
  return normAbs(p, target) && typeof toId === "string" && ID_TEXT.test(toId) && isJobId(jobId) && Number.isSafeInteger(genBefore) && genBefore >= 0;
}

/**
 * 잠금 획득 — 13-1 획득 순서 1~5. 성공하면 { ok:true, lockId }. 그 밖:
 *   invalid-input · ownership-unprovable(호출 0)
 *   prior-attempt(저널에 이전 시도의 채택 기록 — 새 획득 0, 증거 보존, needs-check)
 *   busy(EEXIST — 잠금 읽기·바꾸기·지우기 0, 이번 시도 의도만 최신본이 같을 때 정리: cleaned)
 *   target-replaced · partial-lock · lock-id-unknown · journal-changed · failed (모두 needs-check, 잠금·의도 보존)
 */
export async function acquireAdoptLock({ target, toId, jobId, genBefore, attemptId, owner, journal, p = nodePath } = {}) {
  if (!checkInput({ target, toId, jobId, genBefore, p }) || typeof attemptId !== "string" || !ATTEMPT.test(attemptId)) return res(false, "invalid-input");
  if (!ownerOk(owner) || !journalOk(journal)) return res(false, "ownership-unprovable");
  const hold = (reason, extra) => res(false, reason, { needsCheck: true, ...extra });

  // 1. 의도 기록 — 이전 시도의 채택 기록이 하나라도 있으면 새 획득으로 들어가지 않는다(W5)
  //    이 시도가 쓴 저널 본문 전체의 지문(mine)을 남긴다: 획득이 끝나기 전(EEXIST 정리·lockId 첫 확정)에는
  //    최신본 본문이 이 지문과 똑같을 때만 바꾼다 — adopt 칸이 같아도 다른 칸이 바뀌었으면 효과 0(Master msg_ca31e15c671c).
  //    소유가 성립한 뒤의 정상 저널 변화(L8)는 checkAdoptOwnership의 식별 넷 비교로 따로 허용한다.
  let step1;
  let mine;
  try {
    step1 = await journal.update((cur) => {
      if (!sameJob(cur, jobId, genBefore)) return { keep: "journal-mismatch" };
      if (cur.adopt !== undefined) return { keep: "prior-attempt" };
      const next = { ...cur, adopt: { toId, attemptId } };
      mine = JSON.stringify(next);
      return { next };
    });
  } catch {
    return hold("failed");
  }
  if (!step1 || step1.keep || typeof mine !== "string") return hold(step1?.keep === "prior-attempt" ? "prior-attempt" : "journal-changed");
  const untouched = (cur) => sameJob(cur, jobId, genBefore) && isMyIntent(cur.adopt, toId, attemptId) && JSON.stringify(cur) === mine;

  // 2. 배타 생성(경합 자리)
  let h;
  try {
    h = await owner.createExclusive(target, toIdObj(toId), ADOPT_LOCK_NAME);
  } catch (e) {
    if (e && e.code === "EEXIST") {
      // 그 잠금 파일은 읽지도 건드리지도 않는다. 이번 시도의 의도만, 최신본이 방금 쓴 그대로일 때 정리
      let cleaned = false;
      try {
        const r = await journal.update((cur) => {
          if (!untouched(cur)) return { keep: "changed" };
          const { adopt, ...rest } = cur;
          return { next: rest };
        });
        cleaned = !!r && !!r.next;
      } catch {
        cleaned = false;
      }
      return res(false, "busy", { status: 409, cleaned });
    }
    if (e && e.code === "OWNER_MISMATCH") return hold("target-replaced");
    return hold("failed"); // 만들어졌는지 모름 — 의도 보존
  }

  // 3~4. 같은 핸들로 작업 번호를 끝까지 쓰고 확정, 같은 핸들의 정체성
  let lockId;
  try {
    const n = await h.write(jobId);
    if (n !== Buffer.byteLength(jobId)) return hold("partial-lock");
    await h.sync();
    const st = await h.stat();
    if (!knownId(st)) return hold("lock-id-unknown");
    lockId = idText(st);
  } catch {
    return hold("partial-lock");
  } finally {
    try {
      await h.close();
    } catch {
      /* 닫기 실패는 소유 판정에 쓰지 않는다 — 아래 기록 전이면 어차피 보류 */
    }
  }

  // 5. lockId 영속 기록 — 최신본이 「이번 시도의 의도」 그대로일 때만. 여기서 소유가 성립한다
  let step5;
  try {
    step5 = await journal.update((cur) => {
      if (!untouched(cur)) return { keep: "changed" };
      return { next: { ...cur, adopt: { toId, attemptId, lockId } } };
    });
  } catch {
    return hold("failed", { lockId });
  }
  if (!step5 || !step5.next) return hold("journal-changed", { lockId });
  return res(true, undefined, { lockId });
}

/**
 * 소유 확인 4조건(13-1) — 잠금 내용 = jobId(완전 일치) · 잠금 정체성 = lockId · 대상 정체성 = toId ·
 * 저널 최신본의 jobId·genBefore·toId·lockId = 작업 식별. 결과 { owner: true } | { owner: false, reason } — 아무것도 바꾸지 않는다.
 */
export async function checkAdoptOwnership({ target, toId, jobId, genBefore, lockId, owner, journal, p = nodePath } = {}) {
  const no = (reason) => Object.freeze({ owner: false, reason });
  if (!checkInput({ target, toId, jobId, genBefore, p }) || typeof lockId !== "string" || !ID_TEXT.test(lockId)) return no("invalid-input");
  if (!lookOk(owner) || !journalOk(journal)) return no("ownership-unprovable");
  try {
    const cur = await journal.read();
    if (!sameJob(cur, jobId, genBefore) || !isObj(cur.adopt) || cur.adopt.toId !== toId || cur.adopt.lockId !== lockId) return no("journal-identity");
    const dir = await owner.dirId(target);
    if (!knownId(dir) || idText(dir) !== toId) return no("target-replaced");
    const lock = await owner.readLock(target, toIdObj(toId), ADOPT_LOCK_NAME);
    if (!isObj(lock) || !knownId(lock.id) || idText(lock.id) !== lockId) return no("lock-replaced");
    if (lock.text !== jobId) return no("lock-content");
    return Object.freeze({ owner: true });
  } catch {
    return no("unknown");
  }
}
