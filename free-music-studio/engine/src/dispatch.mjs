// 중단 복구 동작 전달(ENGINE-SYNTHETIC-DISPATCH, 2026-11-25, Master msg_11dc4f653126).
// planRecovery가 돌려준 계획을 받아, 주입한 파일 어댑터 fx({ rename, removeMarked, removeOriginal })로만 순서대로 전달한다.
// 이 단계에서는 메모리 어댑터로만 시험하며, 실제 파일 API·경로·라우트·설정·main·gateway에 연결하지 않는다.
//
// 지키는 것
// - 기록 선행: 작업 기록(journal)이 남아 있을 때만 동작한다(기록 없이 계획만 있으면 동작 0). 기록은 정리가 확인된 뒤에만 지운다.
// - 계획 전체 사전 검사: 허용 동작(rename·remove-marked·cleanup-original)과 칸 모양이 하나라도 틀리면 아무것도 하지 않는다.
// - 한 번에 하나: 실행 중 다시 부르면 busy, 동작 0.
// - 순서·실패: 계획 순서대로, 하나라도 실패하면 즉시 멈추고 failed·needs-check(기록 보존) — 다음 실행은 다시 관측해서 남은 일만 계획하므로 중복 실행이 없다.
// - 확인 전 recovering: 모든 동작 뒤 다시 관측(plan 재호출)해서 할 일 0(idle)일 때만 기록을 지우고 idle·settled. 할 일이 남거나 판단이 바뀌면 recovering/failed 유지.
// - 불명: 계획이 idle·recovering이 아니면(failed 등) 동작 0, 기록 보존.

import { isMarkedCopyTarget } from "./modelRoot.mjs";
import { classifyJournalRead } from "./persist.mjs";

const ALLOWED = {
  rename: (o) => typeof o.from === "string" && !!o.from && typeof o.to === "string" && !!o.to && (o.kind === "image" || o.kind === "music"),
  "remove-marked": (o) => typeof o.path === "string" && !!o.path && (o.kind === "image" || o.kind === "music"),
  "cleanup-original": (o) => typeof o.path === "string" && !!o.path && (o.kind === "image" || o.kind === "music"),
};
/**
 * 계획을 한 번만 읽어 굳힌 평범한 사본으로(Master msg_206249872562). 상태·길이를 한 번 캡처하고, 그 길이만큼 모든 위치를
 * 번호로 읽어 칸마다 평범한 객체로 복사한 뒤, 캡처하는 동안 상태·길이가 바뀌었는지 다시 확인한다.
 * 상태-동작 조합(idle은 할 일 0, recovering은 1개 이상, Master msg_90bbbe72e0a3)과 허용 동작은 사본으로 검사한다.
 * 줄어듦·늘어남·빈 칸·비정상 캡처·조합 불일치 → null(동작·지우기 0). 사본은 원본의 나중 변경과 무관하다.
 */
export function snapshotPlan(pl) {
  const c = classifyPlan(pl);
  return c.kind === "ok" ? c.snap : null;
}

/** 속성을 평범한 값(data)으로만 한 번 읽는다 — getter(읽을 때 계산)면 예외(비정상 캡처) */
function dataOf(obj, key) {
  const d = Object.getOwnPropertyDescriptor(obj, key);
  if (!d) return { missing: true };
  if (!Object.hasOwn(d, "value")) throw new Error("accessor");
  return { value: d.value };
}

/**
 * 계획 단일 판정(Master msg_798a45708c67) — 원본의 state·detail·ops를 각각 data 속성으로 딱 한 번 읽어 분류한다.
 * 이후 run()은 원본을 다시 읽지 않고 이 결과만 쓴다(검사 앞뒤로 state·detail getter를 다시 실행하지 않음).
 *   { kind: "ok", snap: { state: idle|recovering, ops } } | { kind: "failed", detail } | { kind: "unknown", detail }
 * accessor·캡처 중 교체·모양 불일치는 unknown(→ 동작·지우기 0).
 */
export function classifyPlan(pl) {
  try {
    if (!pl || typeof pl !== "object" || Array.isArray(pl)) return { kind: "unknown", detail: "plan-unknown" };
    const st = dataOf(pl, "state");
    if (st.missing || typeof st.value !== "string") return { kind: "unknown", detail: "plan-unknown" };
    const state = st.value;
    if (state === "failed") {
      const d = dataOf(pl, "detail");
      return { kind: "failed", detail: !d.missing && typeof d.value === "string" && d.value ? d.value : "plan-failed" };
    }
    if (state !== "idle" && state !== "recovering") return { kind: "unknown", detail: "plan-unknown" };
    const o = dataOf(pl, "ops");
    if (o.missing) return { kind: "unknown", detail: "plan-shape" };
    const snap = snapshotOps(state, o.value);
    return snap ? { kind: "ok", snap } : { kind: "unknown", detail: "plan-shape" };
  } catch {
    return { kind: "unknown", detail: "plan-shape" }; // accessor·이상한 Proxy 등
  }
}

/** 이미 data로 한 번 읽은 state와 ops 배열로 굳힌 사본을 만든다(실패면 null) */
function snapshotOps(state, src) {
  {
    if (!Array.isArray(src)) return null;
    const len = src.length;
    if (!Number.isSafeInteger(len) || len < 0 || len > 64) return null;
    const ops = [];
    for (let i = 0; i < len; i++) {
      const slot = dataOf(src, i);
      if (slot.missing) return null;
      const o = slot.value;
      if (!o || typeof o !== "object" || Array.isArray(o)) return null;
      const field = (k) => {
        const f = dataOf(o, k);
        return f.missing ? undefined : f.value;
      };
      const op = field("op");
      ops.push(Object.freeze({ op, kind: field("kind"), ...(op === "rename" ? { from: field("from"), to: field("to") } : { path: field("path") }) }));
    }
    if (src.length !== len) return null; // 캡처 중 길이 바뀜(줄어듦·늘어남)
    if (!((state === "idle" && len === 0) || (state === "recovering" && len > 0))) return null;
    if (ops.length !== len || !denseOpsOk(ops)) return null;
    return Object.freeze({ state, ops: Object.freeze(ops) });
  }
}

/** 모든 배열 위치를 번호로 확인 — every·forEach는 빈 칸을 건너뛰므로 쓰지 않는다(Master msg_e367c3d924ed: 앞·중간·끝 빈 칸 사전 거절) */
function denseOpsOk(ops) {
  if (!Number.isSafeInteger(ops.length)) return false;
  for (let i = 0; i < ops.length; i++) {
    if (!Object.hasOwn(ops, i)) return false;
    const o = ops[i];
    if (!o || typeof o !== "object" || !Object.hasOwn(ALLOWED, o.op) || !ALLOWED[o.op](o)) return false;
  }
  return true;
}

/** 기록 읽기 — observe와 같은 단일 유효 기록 기준. { absent } | { journal, fp(같은 기록인지 비교용) } | { unknown } */
async function readOwned(journal) {
  let jr;
  try {
    jr = await journal.read();
  } catch {
    return { unknown: "journal-read" };
  }
  const c = classifyJournalRead(jr);
  if (c.kind === "absent") return { absent: true };
  if (c.kind !== "journal") return { unknown: c.detail };
  try {
    const fp = JSON.stringify(c.journal);
    const snapshot = classifyJournalRead({ journal: JSON.parse(fp) });
    if (snapshot.kind !== "journal") return { unknown: snapshot.detail };
    return { journal: snapshot.journal, fp };
  } catch {
    return { unknown: "journal-shape" };
  }
}

const sameRecord = (current, first) => current.fp === first.fp;

/** 조건부 삭제 응답 판정 — 정확히 { cleared: true }(data 속성 하나)만 true, { cleared: false }만 false, 그 밖은 null(불명) */
function clearVerdict(res) {
  try {
    if (!res || typeof res !== "object" || Array.isArray(res)) return null;
    const keys = Reflect.ownKeys(res);
    if (keys.length !== 1 || keys[0] !== "cleared") return null;
    const d = Object.getOwnPropertyDescriptor(res, "cleared");
    if (!d || !Object.hasOwn(d, "value")) return null;
    return d.value === true ? true : d.value === false ? false : null;
  } catch {
    return null;
  }
}

export function createRecoveryDispatcher({ plan, fx, journal }) {
  let running = false;
  return {
    get running() {
      return running;
    },
    /** 한 번 실행 — { state: idle|recovering|failed|busy, reason?, detail?, settled?, done, total } */
    async run() {
      if (running) return { state: "busy", done: 0, total: 0 };
      running = true;
      try {
        const hold = (detail, done = 0, total = 0) => ({ state: "failed", reason: "needs-check", detail, done, total });
        // 기록 선행 확인 — 기록이 없으면 할 일이 있다는 계획도 믿지 않는다. 손상·비일관 응답(journal+corrupt 등)은 동작 0
        const first = await readOwned(journal);
        if (first.absent) return { state: "idle", settled: true, done: 0, total: 0 };
        if (first.unknown) return hold(first.unknown);
        // 조건부 삭제 메서드가 없으면 정리를 확정할 수 없으므로 동작 전에 멈춘다(무조건 clear 대체 0)
        if (typeof journal.clearIfSame !== "function") return hold("clear-unsupported");
        const token = Object.freeze({ jobId: first.journal.jobId, genBefore: first.journal.genBefore, fp: first.fp });
        let pl;
        try {
          pl = await plan();
        } catch {
          return hold("plan-error");
        }
        // 단일 판정 — 원본은 여기서 한 번만 읽고, 이후 분류 결과(굳힌 사본)만 쓴다
        const c1 = classifyPlan(pl);
        if (c1.kind !== "ok") return hold(c1.detail);
        const ops = c1.snap.ops;
        // 계획을 세우는 사이 기록이 바뀌거나 다른 작업 기록으로 교체됐으면 동작 0
        const second = await readOwned(journal);
        if (!sameRecord(second, first)) return hold("journal-changed");
        if (ops.some((o) => o.op === "remove-marked" && !isMarkedCopyTarget(second.journal, o.kind, o.path))) {
          return hold("remove-marked-unconfirmed");
        }
        const total = ops.length;
        let done = 0;
        for (const o of ops) {
          // 앞 동작을 기다리는 동안 기록이 변경됐으면 남은 파일 동작은 하지 않는다.
          if (done > 0 && !sameRecord(await readOwned(journal), first)) return hold("journal-changed", done, total);
          try {
            if (o.op === "rename") await fx.rename(o.from, o.to);
            else if (o.op === "remove-marked") await fx.removeMarked(o.path, second.journal.jobId);
            else await fx.removeOriginal(o.path, o.kind);
          } catch {
            return { state: "failed", reason: "needs-check", detail: "op-failed", done, total };
          }
          done += 1;
        }
        // 정리 확인 — 다시 관측해서 할 일이 0이어야 기록을 지운다
        let after;
        try {
          after = await plan();
        } catch {
          return { state: "recovering", done, total };
        }
        // 정리 확인도 한 번 굳힌 사본으로 — 정상 idle(할 일 0)일 때만 지우기로 넘어간다
        const c2 = classifyPlan(after);
        if (c2.kind === "failed") return hold("after-check", done, total);
        if (c2.kind !== "ok" || c2.snap.state !== "idle") return { state: "recovering", done, total };
        // 지우기 직전에도 같은 기록(같은 작업·같은 내용)인지 — 바뀌었으면 지우지 않음
        const third = await readOwned(journal);
        if (!sameRecord(third, first)) return hold("journal-changed", done, total);
        // 조건부 삭제(Master msg_eea1920c1ca3) — 처음 읽은 기록의 소유값(작업 번호·세대·내용 지문)과 같을 때만 저장소가 한 호출 안에서 지운다.
        // 무조건 지우는 clear()로 대신하지 않는다. 확인된 성공({ cleared: true })만 idle·settled
        let res;
        try {
          res = await journal.clearIfSame(token);
        } catch {
          return hold("clear-unknown", done, total); // 오류 — 지워졌는지 모름, 보존 전제로 멈춤
        }
        const verdict = clearVerdict(res);
        if (verdict === true) return { state: "idle", settled: true, done, total };
        return hold(verdict === false ? "journal-changed" : "clear-unknown", done, total);
      } finally {
        running = false;
      }
    },
  };
}
