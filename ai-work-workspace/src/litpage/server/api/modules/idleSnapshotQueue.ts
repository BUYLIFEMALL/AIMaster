// 유휴 버전 저장의 대기 목록 — 단계 1(2026-11-20 WS-IDLE-SNAPSHOT-STAGE1, 설계 docs/PLAN_20261120_IDLE_SNAPSHOT_REPEAT.md §3-1, 0cac35452).
// 판정 자체(pages.ts의 judge)는 바꾸지 않고 「한 주기에 몇 쪽을, 어떤 순서로」만 정한다.
// 한 주기 = (1) 기존 대기 길이를 절단점으로 기록 → (2) 6시간 조회·변환 → (3) 등록 → (4) 앞에서부터 절단점·시도·시간 한도 안에서 판정.
// 그래서 새로 등록된 쪽은 등록된 주기가 아니라 그 다음 주기부터 판정된다(등록과 실제 평가는 다른 주기).
// DB·시계는 모두 주입받는다(시험에서 가짜 시계·가짜 조회로 돌릴 수 있게).

/** 판정 결과 — 실패는 judge가 던진 오류로 따로 센다 */
export type IdleOutcome = 'newest' | 'same' | 'written' | 'hold' | 'lost';
export type IdleAttempt = IdleOutcome | 'failed';

export interface IdleScanRow {
  pageId: string;
  /** 마지막 활동 시각(ms) */
  last: number;
}

export interface IdleQueueDeps {
  /** 6시간 조회(원시 행) — created_time 엄격 초과 */
  scan(now: number): unknown[];
  /** 원시 행 → 쪽별 마지막 활동 */
  convert(raw: unknown[]): IdleScanRow[];
  /** 지금 코드의 판정 그대로(최신 버전 있음·보류·근거 소실·내용 같음·새 버전 기록) — 오류는 던진다 */
  judge(pageId: string, last: number, now: number): IdleOutcome;
  /** 판정 기준 시각(벽시계) */
  now(): number;
  /** 한도 계산용 경과 시계(ms) */
  clock(): number;
  /** 로그(고정 낱말 + 숫자만) */
  log?(event: 'scan-failed' | 'judge-failed' | 'repeated-failure' | 'queue-warning', error?: unknown, count?: number): void;
}

export interface IdleQueueLimits {
  /** 쪽 사이에서 새 쪽 판정을 시작할지 보는 시간 한도(ms) — 주기 전체 시간을 보장하지 않는다 */
  timeBudgetMs: number;
  /** 한 주기에 판정을 시작하는 쪽 수 */
  maxAttempts: number;
  /** 대기 목록 경고 기준(상한 아님 — 넘어도 등록·보존) */
  warnSize: number;
  /** 등록 기준: 마지막 활동이 이 안인 쪽만 새로 등록(복구 주기는 조회 결과 전체) */
  registerWindowMs: number;
  /** 같은 쪽 실패가 이 횟수부터 「반복 실패」로 로그 */
  repeatedFailureFrom: number;
}

/** 실험 기본값(Master msg_47825920016e) — 운영 반영 여부는 별도 판정 */
export const IDLE_QUEUE_DEFAULTS: IdleQueueLimits = {
  timeBudgetMs: 200,
  maxAttempts: 50,
  warnSize: 20_000,
  registerWindowMs: 3600_000,
  repeatedFailureFrom: 5,
};

export interface IdleTickStats {
  /** 6시간 조회가 성공했는가(실패면 처리 0, 복구 전이면 복구 전 유지) */
  ok: boolean;
  /** 이 주기가 복구 주기였는가(조회 결과 전체 등록, 판정 0) */
  recoveryTick: boolean;
  /** 주기 시작 때의 대기 길이(절단점) */
  cut: number;
  scanned: number;
  registered: number;
  attempts: number;
  /** 이 주기에 판정한 쪽과 그 결과(시도 순서대로) */
  evaluated: Array<[pageId: string, result: IdleAttempt]>;
  /** 쪽마다 판정에 걸린 시간(ms, evaluated와 같은 순서) */
  judgeMs: number[];
  queueSize: number;
  /** 대기 중인 쪽 가운데 등록 뒤 가장 오래 기다린 시간(ms, 대기가 비면 0) — 끝으로 옮겨진 쪽도 등록 시각을 그대로 가지므로 맨 앞이 아닐 수 있다 */
  oldestWaitMs: number;
  /** 구간별 경과 시간(ms). judge는 쪽 처리 시작부터 — 조회·변환·정렬·등록은 시간 한도에 섞지 않는다(설계 §3-1) */
  ms: { scan: number; convert: number; register: number; sort: number; judge: number; total: number };
}

interface Entry {
  last: number;
  registeredAt: number;
  failures: number;
}

export interface IdleSnapshotQueue {
  tick(): IdleTickStats;
  readonly size: number;
  readonly recovered: boolean;
  /** 대기 순서(시험·진단용 복사본) */
  order(): string[];
  /** 누적 계수 */
  totals(): { lost: number; failed: number; written: number };
}

const COMPLETE = new Set<IdleAttempt>(['newest', 'same', 'written', 'lost']);

export function createIdleSnapshotQueue(deps: IdleQueueDeps, limits: IdleQueueLimits = IDLE_QUEUE_DEFAULTS): IdleSnapshotQueue {
  // Map은 넣은 순서를 지킨다 — 맨 앞 = 가장 먼저 등록된 쪽. 끝으로 옮길 때는 지웠다 다시 넣는다.
  const queue = new Map<string, Entry>();
  let recovered = false;
  let warned = false;
  const totals = { lost: 0, failed: 0, written: 0 };

  /** 대기 중인 쪽 가운데 가장 오래 기다린 시간 — 맨 앞이 아니라 전체에서 찾는다 */
  function longestWait(now: number): number {
    let oldest = Infinity;
    for (const e of queue.values()) if (e.registeredAt < oldest) oldest = e.registeredAt;
    return oldest === Infinity ? 0 : Math.max(0, now - oldest);
  }

  function tick(): IdleTickStats {
    const t0 = deps.clock();
    const now = deps.now();
    const cut = queue.size; // (1) 절단점 — 등록 전 기존 대기 길이
    const stats: IdleTickStats = {
      ok: false, recoveryTick: false, cut, scanned: 0, registered: 0, attempts: 0, evaluated: [], judgeMs: [], queueSize: queue.size, oldestWaitMs: 0,
      ms: { scan: 0, convert: 0, register: 0, sort: 0, judge: 0, total: 0 },
    };
    // (2) 6시간 조회·변환 — 실패하면 이 주기는 처리하지 않는다(복구 전이면 복구 전 유지)
    let rows: IdleScanRow[];
    try {
      const raw = deps.scan(now);
      const t1 = deps.clock();
      stats.ms.scan = t1 - t0;
      rows = deps.convert(raw);
      stats.ms.convert = deps.clock() - t1;
    } catch (e) {
      deps.log?.('scan-failed', e);
      stats.oldestWaitMs = longestWait(now); // 조회가 실패한 주기에도 대기는 그대로 — 실제 최장 대기를 보고
      stats.ms.total = deps.clock() - t0;
      return stats;
    }
    stats.ok = true;
    stats.scanned = rows.length;
    // (3) 등록 — 복구 전이면 조회 결과 전체를 마지막 활동이 오래된 쪽부터, 아니면 1시간 안인 새 쪽만 끝에
    const present = new Map<string, number>();
    for (const r of rows) present.set(r.pageId, r.last);
    let candidates = rows;
    if (!recovered) {
      const ts = deps.clock();
      candidates = [...rows].sort((a, b) => a.last - b.last || (a.pageId < b.pageId ? -1 : a.pageId > b.pageId ? 1 : 0));
      stats.ms.sort = deps.clock() - ts;
      stats.recoveryTick = true;
    }
    const tr = deps.clock();
    for (const r of candidates) {
      const e = queue.get(r.pageId);
      if (e) {
        e.last = r.last; // 자리는 그대로
        continue;
      }
      if (recovered && now - r.last > limits.registerWindowMs) continue;
      queue.set(r.pageId, { last: r.last, registeredAt: now, failures: 0 });
      stats.registered++;
    }
    stats.ms.register = deps.clock() - tr;
    recovered = true; // 첫 성공 조회의 등록까지 끝난 뒤에만
    if (queue.size > limits.warnSize) {
      if (!warned) deps.log?.('queue-warning', undefined, queue.size);
      warned = true;
    } else {
      warned = false;
    }
    // (4) 판정 — 절단점 안의 기존 대기 건만. 시간 한도는 쪽 사이에서만 보고, 절단점 안 첫 쪽은 한도가 지났어도 시작한다
    const tj = deps.clock();
    let failedThisTick = 0;
    let firstError: unknown;
    while (stats.attempts < cut && stats.attempts < limits.maxAttempts) {
      if (stats.attempts > 0 && deps.clock() - tj >= limits.timeBudgetMs) break;
      const head = queue.entries().next();
      if (head.done) break;
      const [pageId, entry] = head.value;
      stats.attempts++;
      let result: IdleAttempt;
      const tp = deps.clock();
      const last = present.get(pageId);
      if (last === undefined) {
        result = 'lost'; // 6시간 조회 결과에 더 이상 없음 — 근거 소실
      } else {
        try {
          result = deps.judge(pageId, last, now);
        } catch (e) {
          result = 'failed';
          failedThisTick++;
          firstError ??= e;
        }
      }
      stats.evaluated.push([pageId, result]);
      stats.judgeMs.push(deps.clock() - tp);
      queue.delete(pageId);
      if (COMPLETE.has(result)) {
        if (result === 'lost') totals.lost++;
        if (result === 'written') totals.written++;
        continue;
      }
      // 보류·실패: 완료가 아니므로 끝으로(절단점 뒤 — 같은 주기에 다시 시도되지 않음)
      if (result === 'failed') {
        totals.failed++;
        entry.failures++;
        if (entry.failures >= limits.repeatedFailureFrom) deps.log?.('repeated-failure', undefined, entry.failures);
      }
      queue.set(pageId, entry);
    }
    if (failedThisTick) deps.log?.('judge-failed', firstError, failedThisTick);
    stats.ms.judge = deps.clock() - tj;
    stats.queueSize = queue.size;
    stats.oldestWaitMs = longestWait(now);
    stats.ms.total = deps.clock() - t0;
    return stats;
  }

  return {
    tick,
    get size() { return queue.size; },
    get recovered() { return recovered; },
    order: () => [...queue.keys()],
    totals: () => ({ ...totals }),
  };
}
