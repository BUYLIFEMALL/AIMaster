"use client";

// 좌측 메뉴 「작업 대기열」 옆 숫자 — 무료음악 사이드바처럼 대기·진행 중인 그림 개수를 어느 화면에서나 보여 준다
// (2026-11-28 주인님 「무료음악 자동화처럼 대기열 숫자 보여주는 기능 추가해줘」).
// 계산은 「작업 대기열」 화면과 같은 buildRows + splitQueue의 대기·진행 줄 수. 엔진 목록을 읽기만 한다.
//
// Mac 검수 보류(msg_22697a6a1483) 보완:
// - 회원·엔진(연결 계층)이 바뀌면 전에 센 수를 바로 비운다(이전 엔진 값은 새 엔진에 보이지 않음).
// - 각 읽기 흐름은 자기 진행 표시만 쓴다 — 앞 읽기 흐름의 읽기가 끝나지 않았어도 새 읽기 흐름의 첫 읽기를 막지 않는다.
// - 해제된 뒤 도착한 응답(성공·실패)은 버리고, 그 뒤 상태·접수 기록을 더 읽지 않는다.
// - 화면이 숨겨져 있으면 처음 읽기·주기 읽기 모두 하지 않고, 다시 보이면 바로 한 번 읽는다.
// - 「작업 대기열」 화면과 메뉴가 같이 보이면 같은 회원·같은 연결의 목록 결과를 함께 쓴다(readJobs).
//
// 이 파일은 react와 같은 폴더 밖 상대 경로만 불러와 node 시험에서 그대로 읽힌다(엔진 연결 계층은 호출하는 쪽이 넘긴다).
import { useEffect, useState } from "react";
import type { EngineClient, EngineJob } from "../../lib/engine.ts";
import { buildRows } from "../../lib/studio/jobsView.ts";
import { splitQueue } from "../../lib/studio/queueView.ts";

/** 메뉴 숫자 주기 — 화면이 보이는 동안 5초마다(대기열 화면은 3초) */
export const QUEUE_COUNT_INTERVAL_MS = 5000;

/** 이 파일이 쓰는 엔진 연결 계층 기능만 */
export type CountEngine = Pick<EngineClient, "isPaired" | "listJobs" | "submissions" | "inCurrentScope" | "canResend" | "scopeId">;

// ── 같은 회원·같은 연결의 목록 조회 공유 ──
// 엔진 연결 계층은 회원마다 하나(clientRegistry)라 객체로 회원을 가르고, 연결은 scopeId로 가른다.
// 메뉴와 「작업 대기열」 화면은 모두 readJobs 하나로만 엔진 목록을 읽는다 — 진행 중인 같은 회원·연결 읽기가 있으면 합류(네트워크 1회).
// 명시 갱신(처음·버튼 처리 뒤 등, fresh)은 남은 결과·예전에 시작된 읽기를 쓰지 않는다. 같은 동기 실행 안에서 막 시작된 읽기에만 합류한다
// — 그 읽기는 이 갱신 앞에 끝난 모든 처리 뒤에 시작됐으므로 신선도가 같다(화면이 뜰 때 메뉴·대기열 화면 effect가 어느 순서로 돌아도 1회).
// 새로 읽은 것은 진행 중 칸에 올려 다른 쪽이 합류하게 한다.
// 늦게 끝난 오래된 읽기는 더 새로 시작한 읽기의 결과를 덮지 못한다(순번).
type Read = { scope: string | null; jobs: EngineJob[] };
type Feed = Read & { at: number; seq: number };
const feeds = new WeakMap<object, Feed>();
const inflight = new WeakMap<object, { scope: string | null; seq: number; p: Promise<Read>; thisTurn: boolean }>();
let seqNo = 0;

/**
 * 엔진 목록 읽기(읽기만). 돌려주는 scope는 읽기를 시작할 때의 연결 — 받은 쪽은 지금 연결과 같을 때만 쓴다.
 * - maxAgeMs > 0: 같은 회원·연결의 결과가 그 기간 안이면 다시 부르지 않는다(메뉴).
 * - fresh: 남은 결과·앞선 실행에서 시작된 읽기를 쓰지 않는다(명시 갱신의 신선도). 같은 동기 실행에서 막 시작된 읽기만 합류.
 * 실패는 남기지 않는다. 읽는 사이 연결이 바뀌었으면 남기지 않는다.
 */
export function readJobs(engine: Pick<CountEngine, "listJobs" | "scopeId">, opts: { maxAgeMs?: number; fresh?: boolean } = {}, now: () => number = Date.now): Promise<Read> {
  const scope = engine.scopeId();
  const f = inflight.get(engine);
  if (opts.fresh) {
    if (f && f.scope === scope && f.thisTurn) return f.p;
  } else {
    const c = feeds.get(engine);
    if (c && c.scope === scope && (opts.maxAgeMs ?? 0) > 0 && now() - c.at < (opts.maxAgeMs ?? 0)) return Promise.resolve({ scope, jobs: c.jobs });
    if (f && f.scope === scope) return f.p;
  }
  const seq = ++seqNo;
  const p: Promise<Read> = engine
    .listJobs()
    .then((jobs) => {
      const c = feeds.get(engine);
      if (engine.scopeId() === scope && !(c && c.seq > seq)) feeds.set(engine, { scope, jobs, at: now(), seq });
      return { scope, jobs };
    })
    .finally(() => {
      if (inflight.get(engine)?.p === p) inflight.delete(engine);
    });
  const entry = { scope, seq, p, thisTurn: true };
  inflight.set(engine, entry);
  queueMicrotask(() => {
    entry.thisTurn = false;
  });
  return p;
}

/** 시험용 — 공유 칸 비우기 */
export function forgetJobsFeed(engine: object): void {
  feeds.delete(engine);
  inflight.delete(engine);
}

type Doc = Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">;
type Timers = { setInterval: (fn: () => void, ms: number) => unknown; clearInterval: (id: unknown) => void };

/** 연결 확인 주기 — 브라우저 저장소의 연결 정보만 읽는다(엔진 호출 없음). 화면이 보이는 동안만 */
export const QUEUE_SCOPE_CHECK_MS = 1000;

/**
 * 한 엔진에 대한 숫자 읽기 흐름 시작. 해제 함수를 돌려준다. React 밖 순수 흐름이라 시험에서 그대로 돌린다.
 * onCount(n, scope)는 살아 있는 동안 센 경우와, 같은 엔진의 연결(scopeId)이 바뀌어 이전 연결 숫자를 지울 때(0) 부른다.
 * 연결이 바뀌면 새 조회 완료를 기다리지 않고 바로 0을 알린 뒤 새로 센다.
 */
export function startQueueCount(
  engine: CountEngine,
  onCount: (n: number, scope: string | null) => void,
  env: { doc: Doc; timers: Timers; now?: () => number; intervalMs?: number; scopeCheckMs?: number },
): () => void {
  const interval = env.intervalMs ?? QUEUE_COUNT_INTERVAL_MS;
  let alive = true;
  let busy = false; // 이 읽기 흐름만의 진행 표시
  let pending = false; // 읽는 중에 연결이 바뀌는 등 다시 세야 할 일이 생김 — 끝나면 한 번 더
  let shown: { scope: string | null } | null = null; // 마지막으로 알린 숫자의 연결
  const emit = (n: number, scope: string | null) => {
    shown = { scope };
    onCount(n, scope);
  };
  const run = async (): Promise<void> => {
    if (!alive || env.doc.visibilityState !== "visible") return;
    if (busy) {
      pending = true;
      return;
    }
    busy = true;
    try {
      const scope = engine.scopeId();
      let jobs: EngineJob[] | null = null;
      if (engine.isPaired()) {
        try {
          // 메뉴 주기보다 조금 짧은 기간의 결과는 함께 쓴다(대기열 화면 3초 주기 결과를 재사용)
          const got = await readJobs(engine, { maxAgeMs: interval - 500 }, env.now);
          if (!alive) return; // 해제 뒤 도착한 응답 — 상태·접수 기록을 더 읽지 않는다
          if (got.scope !== engine.scopeId()) return void (pending = true); // 읽는 사이 연결이 바뀜 — 이전 연결 목록으로 세지 않고 끝난 뒤 새 연결로 다시
          jobs = got.jobs;
        } catch {
          if (!alive) return;
          if (scope !== engine.scopeId()) return void (pending = true);
          jobs = null;
        }
      }
      if (scope !== engine.scopeId()) return void (pending = true);
      const rows = buildRows(engine.submissions(), jobs, { inScope: (id) => engine.inCurrentScope(id), canResend: (id) => engine.canResend(id) });
      if (alive) emit(splitQueue(rows).active.length, scope);
    } finally {
      busy = false;
      if (alive && pending) {
        pending = false;
        void run();
      }
    }
  };
  // 연결이 바뀌었는지 — 바뀌었으면 이전 연결 숫자를 바로 지우고 새로 센다. 새로 세기를 시작했으면 true
  const checkScope = (): boolean => {
    if (!alive || env.doc.visibilityState !== "visible") return false;
    const now = engine.scopeId();
    if (!shown || shown.scope === now) return false;
    emit(0, now);
    shown = null;
    void run();
    return true;
  };
  // 다시 보일 때 한 계기 = 다시 세기 한 번(연결 확인이 이미 시작했으면 따로 부르지 않음 — 첫 읽기가 실패해도 목록 조회 1회)
  const onVisible = () => {
    if (env.doc.visibilityState !== "visible") return;
    if (!checkScope()) void run();
  };
  void run(); // 숨겨져 있으면 run이 바로 돌아간다(처음 읽기 0)
  const t = env.timers.setInterval(() => void run(), interval);
  const c = env.timers.setInterval(() => void checkScope(), env.scopeCheckMs ?? QUEUE_SCOPE_CHECK_MS);
  env.doc.addEventListener("visibilitychange", onVisible);
  return () => {
    alive = false;
    env.timers.clearInterval(t);
    env.timers.clearInterval(c);
    env.doc.removeEventListener("visibilitychange", onVisible);
  };
}

/**
 * 메뉴 숫자 훅. 엔진 연결 계층(회원별)은 호출하는 쪽(useEngine)이 넘긴다.
 * 센 값은 그 값을 센 엔진·연결과 함께 기억해, 엔진이 바뀌거나(회원 전환·연결 계층 교체)
 * 같은 엔진의 연결이 바뀐 것이 보이는 순간 0으로 보인다.
 */
export function useQueueCount(engine: CountEngine | null): number {
  const [seen, setSeen] = useState<{ engine: CountEngine | null; scope: string | null; count: number }>({ engine: null, scope: null, count: 0 });
  useEffect(() => {
    if (!engine) return;
    const timers: Timers = { setInterval: (fn, ms) => window.setInterval(fn, ms), clearInterval: (id) => window.clearInterval(id as number) };
    return startQueueCount(engine, (count, scope) => setSeen({ engine, scope, count }), { doc: document, timers });
  }, [engine]);
  return engine && seen.engine === engine && seen.scope === engine.scopeId() ? seen.count : 0;
}

// ── 「작업 대기열」 화면 목록 갱신 줄 세우기 ──
// 같은 엔진(회원)의 갱신은 하나씩만 돈다. 도는 중에 들어온 명시 갱신(fresh)은 버리지 않고,
// 지금 것이 끝난 뒤 현재 상태를 한 번 더 새로 읽는다(취소·처리 뒤 결과가 화면에 늦게라도 반드시 반영).
// 차례로 돌기 때문에 앞 갱신의 응답이 뒤 갱신의 목록을 덮지 않는다. 도는 중에 온 주기 갱신은 버린다.
type Run = { running: Promise<void>; rerun: boolean; once: (fresh: boolean) => Promise<void> };
const runs = new WeakMap<object, Run>();

export function runListRefresh(key: object, fresh: boolean, once: (fresh: boolean) => Promise<void>): Promise<void> {
  const r = runs.get(key);
  if (r) {
    if (fresh) {
      r.rerun = true;
      r.once = once; // 마지막에 넘긴(최신 화면 상태의) 갱신으로 다시 읽는다
    }
    return r.running;
  }
  const state: Run = { running: Promise.resolve(), rerun: false, once };
  runs.set(key, state);
  state.running = (async () => {
    try {
      let f = fresh;
      do {
        state.rerun = false;
        await state.once(f);
        f = true;
      } while (state.rerun);
    } finally {
      if (runs.get(key) === state) runs.delete(key);
    }
  })();
  return state.running;
}

/** 메뉴에 보일 글자 — 0이면 숨김(빈 글자), 100개 이상은 「99+」 */
export function queueBadgeText(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "";
  return n > 99 ? "99+" : String(Math.floor(n));
}
