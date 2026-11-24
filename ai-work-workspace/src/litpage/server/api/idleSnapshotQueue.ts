// 유휴 버전 저장의 대기 목록 — 단계 1(2026-11-20 WS-IDLE-SNAPSHOT-STAGE1, 설계 docs/PLAN_20261120_IDLE_SNAPSHOT_REPEAT.md §3-1, 0cac35452)
// + 편집 우선 차선(2026-11-20 WS-IDLE-SNAPSHOT-EDIT-PRIORITY-LOCAL, 설계 §3-4, 86ca4fa6d — 로컬 미배포 후보).
// 판정 자체(pages.ts의 judge)는 바꾸지 않고 「한 주기에 몇 쪽을, 어떤 순서로」만 정한다.
// 한 주기 = (1) 등록 전 후보 고정(기본 차선 B 앞쪽·판정 가능한 우선 차선 P 참조, 세대 포함) → (2) 6시간 조회·변환 →
//          (3) B 등록·새 활동 받아들이기(P 참조) → (4) 고정 후보 안에서 마지막 실제 시도의 반대 차선부터 번갈아 판정.
// 그래서 새로 등록된 쪽·새 참조는 그 다음 주기부터 판정된다(등록과 실제 평가는 다른 주기).
// P는 B에 있는 쪽의 참조일 뿐 — B 자리·세대를 바꾸지 않는다(설계 §3-4-1의 4). P가 비어 있으면 1단계와 같다.
// DB·시계는 모두 주입받는다(시험에서 가짜 시계·가짜 조회로 돌릴 수 있게).

/** 판정 결과 — 실패는 judge가 던진 오류로 따로 센다 */
export type IdleOutcome = 'newest' | 'same' | 'written' | 'hold' | 'lost';
export type IdleAttempt = IdleOutcome | 'failed';
export type IdleLane = 'B' | 'P';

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
  /** 한 주기에 판정을 시작하는 쪽 수(두 차선 합산) */
  maxAttempts: number;
  /** 대기 목록 경고 기준(상한 아님 — 넘어도 등록·보존). B·P 각각에 적용 */
  warnSize: number;
  /** 등록 기준: 마지막 활동이 이 안인 쪽만 새로 등록(복구 주기는 조회 결과 전체) */
  registerWindowMs: number;
  /** 같은 쪽 실패가 이 횟수부터 「반복 실패」로 로그 */
  repeatedFailureFrom: number;
  /** 편집 뒤 판정 가능까지(= pages.ts IDLE_SNAPSHOT_MS) — P 참조의 editNotBefore = last + 이 값 */
  idleMs: number;
  /** P 실패 백오프: 첫 실패 뒤 대기, 이후 두 배씩 */
  failBackoffBaseMs: number;
  /** P 실패 백오프 상한 */
  failBackoffMaxMs: number;
}

/** 실험 기본값(Master msg_47825920016e·msg_efb016252f9f) — 운영 반영 여부는 별도 판정 */
export const IDLE_QUEUE_DEFAULTS: IdleQueueLimits = {
  timeBudgetMs: 200,
  maxAttempts: 50,
  warnSize: 20_000,
  registerWindowMs: 3600_000,
  repeatedFailureFrom: 5,
  idleMs: 60_000,
  failBackoffBaseMs: 15_000,
  failBackoffMaxMs: 600_000,
};

export interface IdleTickStats {
  /** 6시간 조회가 성공했는가(실패면 처리 0·상태 무변경, 복구 전이면 복구 전 유지) */
  ok: boolean;
  /** 이 주기가 복구 주기였는가(조회 결과 전체 등록, 판정 0) */
  recoveryTick: boolean;
  /** 주기 시작 때(등록 전) 기본 차선 B의 길이(절단점) */
  cut: number;
  /** 주기 시작 때(등록 전) 판정 가능했던 우선 차선 P 참조 수 */
  cutP: number;
  scanned: number;
  registered: number;
  /** 이번 주기에 받아들인 새 활동(P 참조를 만들거나 갱신한 수) */
  acceptedActivity: number;
  /** 실제 시도 수(두 차선 합산) */
  attempts: number;
  /** 차선별 실제 시도 수 */
  attemptsB: number;
  attemptsP: number;
  /** 시도하지 않고 건너뛴 고정 후보(무계수) — 이미 이번 주기에 시도됨·이번 주기에 빠짐·세대 바뀜·판정 가능 시각 전 */
  skipped: { duplicate: number; removed: number; stale: number; notDue: number };
  /** 이 주기에 판정한 쪽과 그 결과(시도 순서대로) */
  evaluated: Array<[pageId: string, result: IdleAttempt]>;
  /** evaluated와 같은 순서의 차선 */
  lanes: IdleLane[];
  /** 쪽마다 판정에 걸린 시간(ms, evaluated와 같은 순서) */
  judgeMs: number[];
  /** 주기 끝의 B 길이 */
  queueSize: number;
  /** 주기 끝의 P 참조 수 */
  prioritySize: number;
  /** 대기(B) 중인 쪽 가운데 등록 뒤 가장 오래 기다린 시간(ms, 대기가 비면 0) */
  oldestWaitMs: number;
  /** 구간별 경과 시간(ms). prepare = 등록 전 후보 고정(B 앞쪽·P 판정 가능 참조 정렬), scan = SQL 조회만.
   *  judge는 쪽 처리 시작부터 — 준비·조회·변환·정렬·등록은 시간 한도에 섞지 않는다(설계 §3-1) */
  ms: { prepare: number; scan: number; convert: number; register: number; sort: number; judge: number; total: number };
}

interface BEntry {
  last: number;
  registeredAt: number;
  failures: number;
}
/** 쪽의 기억(설계 §3-4-1): gen = B 세대, baseLast = 판정 기준, seenLast = 마지막으로 받아들인 활동 */
interface Meta {
  gen: number;
  baseLast: number;
  seenLast: number;
  editNotBefore: number;
  failNotBefore: number;
  pFailures: number;
}
interface PRef {
  gen: number;
  seq: number;
}

export interface IdleSnapshotQueue {
  tick(): IdleTickStats;
  readonly size: number;
  readonly recovered: boolean;
  /** 기본 차선 B 순서(시험·진단용 복사본) */
  order(): string[];
  /** 우선 차선 P 참조(판정 가능 시각 순, 시험·진단용 복사본) */
  priority(): string[];
  /** 쪽의 기억(시험·진단용 복사본) */
  meta(pageId: string): Readonly<Meta> | undefined;
  /** 마지막 실제 시도 차선(없으면 null) */
  readonly lastLane: IdleLane | null;
  /** 누적 계수 */
  totals(): { lost: number; failed: number; written: number; metaExpired: number };
}

const COMPLETE = new Set<IdleAttempt>(['newest', 'same', 'written']);

export function createIdleSnapshotQueue(deps: IdleQueueDeps, limits: IdleQueueLimits = IDLE_QUEUE_DEFAULTS): IdleSnapshotQueue {
  const L = { ...IDLE_QUEUE_DEFAULTS, ...limits };
  // Map은 넣은 순서를 지킨다 — 맨 앞 = 가장 먼저 등록된 쪽. 끝으로 옮길 때는 지웠다 다시 넣는다.
  const queue = new Map<string, BEntry>();
  const meta = new Map<string, Meta>();
  const pRefs = new Map<string, PRef>();
  let pSeq = 0;
  let recovered = false;
  let lastLane: IdleLane | null = null;
  const warned = { B: false, P: false };
  const totals = { lost: 0, failed: 0, written: 0, metaExpired: 0 };

  const dueAt = (m: Meta) => Math.max(m.editNotBefore, m.failNotBefore);

  function longestWait(now: number): number {
    let oldest = Infinity;
    for (const e of queue.values()) if (e.registeredAt < oldest) oldest = e.registeredAt;
    return oldest === Infinity ? 0 : Math.max(0, now - oldest);
  }
  function warn(lane: IdleLane, size: number) {
    if (size > L.warnSize) {
      if (!warned[lane]) deps.log?.('queue-warning', undefined, size);
      warned[lane] = true;
    } else {
      warned[lane] = false;
    }
  }
  /** 판정 가능한 P 참조를 (판정 가능 시각, 들어온 순)으로 */
  function dueRefs(now: number): Array<[string, number]> {
    const out: Array<[string, number, number, number]> = [];
    for (const [id, ref] of pRefs) {
      const m = meta.get(id);
      if (!m) continue;
      const at = dueAt(m);
      if (at <= now) out.push([id, ref.gen, at, ref.seq]);
    }
    out.sort((a, b) => a[2] - b[2] || a[3] - b[3]);
    return out.map(([id, gen]) => [id, gen]);
  }
  /** 완료·근거 소실: 두 차선에서 함께 빼고 세대를 올린다 */
  function removeEverywhere(pageId: string) {
    queue.delete(pageId);
    pRefs.delete(pageId);
    const m = meta.get(pageId);
    if (m) m.gen++;
  }

  function tick(): IdleTickStats {
    const t0 = deps.clock();
    const now = deps.now();
    // (1) 등록 전 후보 고정 — B 앞쪽(무효가 끼어도 모자라지 않게 시도 상한의 두 배까지)·판정 가능한 P 참조, 각각 세대 포함
    const cB: Array<[string, number]> = [];
    for (const id of queue.keys()) {
      if (cB.length >= L.maxAttempts * 2) break;
      cB.push([id, meta.get(id)?.gen ?? 0]);
    }
    const cP = dueRefs(now);
    const stats: IdleTickStats = {
      ok: false, recoveryTick: false, cut: queue.size, cutP: cP.length, scanned: 0, registered: 0, acceptedActivity: 0,
      attempts: 0, attemptsB: 0, attemptsP: 0, skipped: { duplicate: 0, removed: 0, stale: 0, notDue: 0 },
      evaluated: [], lanes: [], judgeMs: [], queueSize: queue.size, prioritySize: pRefs.size, oldestWaitMs: 0,
      ms: { prepare: 0, scan: 0, convert: 0, register: 0, sort: 0, judge: 0, total: 0 },
    };
    const tf = deps.clock();
    stats.ms.prepare = tf - t0;
    // (2) 6시간 조회·변환 — 실패하면 이 주기는 아무것도 바꾸지 않는다(등록·P·기억·하한·교대 기록 모두 그대로)
    let rows: IdleScanRow[];
    try {
      const raw = deps.scan(now);
      const t1 = deps.clock();
      stats.ms.scan = t1 - tf;
      rows = deps.convert(raw);
      stats.ms.convert = deps.clock() - t1;
    } catch (e) {
      deps.log?.('scan-failed', e);
      stats.oldestWaitMs = longestWait(now);
      stats.ms.total = deps.clock() - t0;
      return stats;
    }
    stats.ok = true;
    stats.scanned = rows.length;
    // (3) 등록과 새 활동 받아들이기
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
      let m = meta.get(r.pageId);
      const inB = queue.get(r.pageId);
      if (inB) {
        inB.last = r.last; // 자리는 그대로
      } else if (!recovered || now - r.last <= L.registerWindowMs) {
        queue.set(r.pageId, { last: r.last, registeredAt: now, failures: 0 });
        stats.registered++;
        if (!m) {
          // 처음 보는 쪽: 판정 기준 = 받아들인 활동 = 지금 본 값(이 값으로는 P를 만들지 않는다)
          m = { gen: 0, baseLast: r.last, seenLast: r.last, editNotBefore: 0, failNotBefore: 0, pFailures: 0 };
          meta.set(r.pageId, m);
          continue;
        }
      }
      if (!m) continue; // B에도 못 들어간(1시간 밖) 처음 보는 쪽 — 기억하지 않음
      // 동일·역행 활동은 아무것도 바꾸지 않는다(P 참조·하한·B 순서·판정 기준 그대로)
      if (r.last <= m.seenLast) continue;
      m.seenLast = r.last;
      m.editNotBefore = r.last + L.idleMs;
      // P는 B에 있는 쪽의 참조만 — 판정 기준보다 새 활동일 때
      if (r.last > m.baseLast && queue.has(r.pageId)) {
        if (!pRefs.has(r.pageId)) pRefs.set(r.pageId, { gen: m.gen, seq: ++pSeq });
        stats.acceptedActivity++;
      }
    }
    // 대기 항목이 없는(완료된) 쪽의 기억이 6시간 조회에서 사라지면 메모리 정리만 — lost가 아니다
    for (const id of [...meta.keys()]) {
      if (!present.has(id) && !queue.has(id) && !pRefs.has(id)) {
        meta.delete(id);
        totals.metaExpired++;
      }
    }
    stats.ms.register = deps.clock() - tr;
    recovered = true; // 첫 성공 조회의 등록까지 끝난 뒤에만
    warn('B', queue.size);
    warn('P', pRefs.size);

    // (4) 판정 — 고정 후보 안에서, 마지막 실제 시도의 반대 차선부터 번갈아. 한 쪽은 두 차선 합쳐 한 번만.
    const tj = deps.clock();
    const attempted = new Set<string>();
    let iB = 0;
    let iP = 0;
    let failedThisTick = 0;
    let firstError: unknown;
    /** 차선의 다음 유효 후보(무효는 건너뛰며 무계수로 센다) */
    const nextValid = (lane: IdleLane): string | null => {
      const list = lane === 'B' ? cB : cP;
      let i = lane === 'B' ? iB : iP;
      let found: string | null = null;
      const skips = { duplicate: 0, removed: 0, stale: 0, notDue: 0 };
      for (; i < list.length; i++) {
        const [id, gen] = list[i];
        const m = meta.get(id);
        if (attempted.has(id)) { skips.duplicate++; continue; }
        if (!queue.has(id) || (lane === 'P' && !pRefs.has(id))) { skips.removed++; continue; }
        if (!m || m.gen !== gen || (lane === 'P' && pRefs.get(id)!.gen !== gen)) { skips.stale++; continue; }
        if (lane === 'P' && dueAt(m) > now) { skips.notDue++; continue; } // 고정 뒤 새 활동으로 늦춰짐 — 차례 때 재확인
        found = id;
        break;
      }
      if (lane === 'B') iB = found ? i + 1 : i; else iP = found ? i + 1 : i;
      stats.skipped.duplicate += skips.duplicate;
      stats.skipped.removed += skips.removed;
      stats.skipped.stale += skips.stale;
      stats.skipped.notDue += skips.notDue;
      return found;
    };
    while (stats.attempts < L.maxAttempts) {
      if (stats.attempts > 0 && deps.clock() - tj >= L.timeBudgetMs) break;
      const prefer: IdleLane = lastLane === 'B' ? 'P' : lastLane === 'P' ? 'B' : 'B';
      const other: IdleLane = prefer === 'B' ? 'P' : 'B';
      // 무효 후보(중복·빠짐·세대·판정 가능 시각 전)는 이 주기 안에서 다시 유효해지지 않으므로, 만나는 대로 건너뛰고 센다
      let lane: IdleLane = prefer;
      let pageId = nextValid(prefer);
      if (pageId === null) {
        lane = other;
        pageId = nextValid(other);
      }
      if (pageId === null) break; // 남은 유효 후보 없음
      // 후보를 고르는 사이에도 시간이 흐른다 — 실제 시도로 세고 교대 기록을 바꾸기 직전에 한 번 더 확인한다(Master msg_505716ec1e7a).
      // 200ms 이상이면 시도하지 않고 멈춘다: 그 쪽은 B 자리·P 참조가 그대로라 다음 주기 후보로 남고, 교대 기록·시도 수도 그대로다.
      // 그 주기의 첫 실제 시도 1건은 예외(진전 보장).
      if (stats.attempts > 0 && deps.clock() - tj >= L.timeBudgetMs) break;
      attempted.add(pageId);
      stats.attempts++;
      if (lane === 'B') stats.attemptsB++; else stats.attemptsP++;
      lastLane = lane;
      const tp = deps.clock();
      const last = present.get(pageId);
      let result: IdleAttempt;
      if (last === undefined) {
        result = 'lost'; // 실제 대기 항목인데 6시간 조회 결과에 없음 — 근거 소실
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
      stats.lanes.push(lane);
      stats.judgeMs.push(deps.clock() - tp);
      const m = meta.get(pageId)!;
      if (result === 'lost') {
        totals.lost++;
        removeEverywhere(pageId);
        meta.delete(pageId);
        continue;
      }
      if (COMPLETE.has(result)) {
        if (result === 'written') totals.written++;
        removeEverywhere(pageId);
        m.baseLast = last!;
        if (m.seenLast < last!) m.seenLast = last!;
        m.editNotBefore = 0;
        m.failNotBefore = 0;
        m.pFailures = 0;
        continue;
      }
      if (result === 'failed') totals.failed++;
      if (lane === 'B') {
        // 1단계 규칙: 끝으로(같은 주기 재시도 없음), 실패 수, 5번째부터 반복 실패 로그, 미폐기
        const e = queue.get(pageId)!;
        queue.delete(pageId);
        if (result === 'failed') {
          e.failures++;
          if (e.failures >= L.repeatedFailureFrom) deps.log?.('repeated-failure', undefined, e.failures);
        }
        queue.set(pageId, e);
      } else if (result === 'hold') {
        m.editNotBefore = now + L.idleMs; // P 보류: 60초 뒤 다시(B 자리는 그대로)
      } else {
        m.pFailures++;
        // 하한은 「실패가 끝난 시각」부터(Master msg_c0cf15eafc17): 주기 시작 벽시계 now + 주기 안 경과(clock) — 오래 걸린 실패 뒤에도 15/30초…가 실제로 남게
        const failedAt = now + Math.max(0, deps.clock() - t0);
        m.failNotBefore = failedAt + Math.min(L.failBackoffMaxMs, L.failBackoffBaseMs * 2 ** (m.pFailures - 1));
        if (m.pFailures >= L.repeatedFailureFrom) deps.log?.('repeated-failure', undefined, m.pFailures);
      }
    }
    if (failedThisTick) deps.log?.('judge-failed', firstError, failedThisTick);
    stats.ms.judge = deps.clock() - tj;
    stats.queueSize = queue.size;
    stats.prioritySize = pRefs.size;
    stats.oldestWaitMs = longestWait(now);
    stats.ms.total = deps.clock() - t0;
    return stats;
  }

  return {
    tick,
    get size() { return queue.size; },
    get recovered() { return recovered; },
    get lastLane() { return lastLane; },
    order: () => [...queue.keys()],
    priority: () => {
      const all: Array<[string, number, number]> = [];
      for (const [id, ref] of pRefs) {
        const m = meta.get(id);
        all.push([id, m ? dueAt(m) : 0, ref.seq]);
      }
      return all.sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(([id]) => id);
    },
    meta: (pageId) => {
      const m = meta.get(pageId);
      return m ? { ...m } : undefined;
    },
    totals: () => ({ ...totals }),
  };
}
