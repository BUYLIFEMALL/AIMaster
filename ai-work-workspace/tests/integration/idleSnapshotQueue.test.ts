// 유휴 버전 저장 대기 목록 — 단계 1 국소 회귀(2026-11-20 WS-IDLE-SNAPSHOT-STAGE1, Master msg_47825920016e·msg_988285f639ef,
// 설계 docs/PLAN_20261120_IDLE_SNAPSHOT_REPEAT.md §3-1·§5, 0cac35452).
// 앞부분은 가짜 조회·가짜 시계로 대기 목록 규칙만 본다(DB 없음). 끝부분은 로컬 전용 fixture의 실제 Postgres로 6시간 조회 경계를 본다.
// 전제: 새로 등록된 쪽은 등록된 주기가 아니라 그 다음 주기부터 판정된다(절단점 = 등록 전 기존 대기 길이). 자료는 합성 값.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import postgres from 'postgres';
import { setupLocalDb } from '../setup-local-db.mjs';
import {
  IDLE_QUEUE_DEFAULTS, createIdleSnapshotQueue, type IdleOutcome, type IdleQueueLimits, type IdleScanRow,
} from '../../src/litpage/server/api/modules/idleSnapshotQueue.ts';

const HOUR = 3600_000;
const T0 = 1_800_000_000_000;

/** 가짜 세계: 조회가 돌려줄 행, 쪽별 판정, 시계 */
function harness(opts: { limits?: Partial<IdleQueueLimits>; judgeMs?: (pageId: string) => number; scanMs?: number; clockStepOnRead?: number } = {}) {
  const w = {
    now: T0,
    clock: 0,
    rows: new Map<string, number>(), // pageId → last
    verdict: new Map<string, IdleOutcome | 'throw'>(),
    scanFails: 0,
    judged: [] as string[],
    logs: [] as Array<[string, number | undefined]>,
  };
  const q = createIdleSnapshotQueue({
    scan: () => {
      w.clock += opts.scanMs ?? 0;
      if (w.scanFails > 0) { w.scanFails--; throw new Error('주입: 조회 실패'); }
      return [...w.rows].map(([id, last]) => ({ page_id: id, last }));
    },
    convert: (raw) => (raw as any[]).map((r): IdleScanRow => ({ pageId: r.page_id, last: r.last })),
    judge: (pageId) => {
      w.judged.push(pageId);
      w.clock += opts.judgeMs?.(pageId) ?? 0;
      const v = w.verdict.get(pageId) ?? 'newest';
      if (v === 'throw') throw new Error('주입: 판정 실패');
      return v;
    },
    now: () => w.now,
    clock: () => (w.clock += opts.clockStepOnRead ?? 0),
    log: (event, _e, count) => { w.logs.push([event, count]); },
  }, { ...IDLE_QUEUE_DEFAULTS, ...opts.limits });
  const ids = (s: ReturnType<typeof q.tick>) => s.evaluated.map(([id]) => id);
  return { w, q, ids };
}
const pad = (i: number) => `p${String(i).padStart(3, '0')}`;

describe('대기 목록 — 등록과 판정은 다른 주기', () => {
  it('복구 주기: 조회 결과 전체를 마지막 활동이 오래된 순으로 등록만 하고 판정·쓰기 0, 판정은 다음 주기부터', () => {
    const { w, q, ids } = harness();
    w.rows.set('new', T0 - 10 * 60_000).set('old', T0 - 3 * HOUR).set('mid', T0 - 2 * HOUR);
    const s1 = q.tick();
    expect(s1).toMatchObject({ ok: true, recoveryTick: true, cut: 0, registered: 3, attempts: 0 });
    expect(w.judged).toEqual([]);
    expect(q.order()).toEqual(['old', 'mid', 'new']); // 1시간 밖도 복구 때는 등록
    expect(q.recovered).toBe(true);
    const s2 = q.tick();
    expect(s2.recoveryTick).toBe(false);
    expect(ids(s2)).toEqual(['old', 'mid', 'new']);
  });

  it('첫 조회 실패: 그 주기는 처리 0·복구 전 유지, 다음 성공 주기가 복구 주기(쓰기 0), 판정은 그 다음 주기', () => {
    const { w, q, ids } = harness();
    w.rows.set('a', T0 - 5 * 60_000);
    w.scanFails = 1;
    const s1 = q.tick();
    expect(s1).toMatchObject({ ok: false, recoveryTick: false, registered: 0, attempts: 0 });
    expect(q.recovered).toBe(false);
    expect(w.logs.map(([e]) => e)).toContain('scan-failed');
    const s2 = q.tick();
    expect(s2).toMatchObject({ ok: true, recoveryTick: true, registered: 1, attempts: 0 });
    expect(q.recovered).toBe(true);
    expect(ids(q.tick())).toEqual(['a']);
  });

  it('고정 후보 120쪽(미리 등록, 모두 바로 판정 가능, 시간 한도 비개입): 처리 주기 3번에 50·50·20', () => {
    const { w, q } = harness();
    for (let i = 0; i < 120; i++) w.rows.set(pad(i), T0 - 2 * HOUR); // 1시간 밖 → 완료된 쪽이 다시 등록되지 않음
    expect(q.tick().registered).toBe(120); // 등록 주기(셈에서 뺌)
    const attempts = [q.tick(), q.tick(), q.tick()].map((s) => s.attempts);
    expect(attempts).toEqual([50, 50, 20]);
    expect(w.judged).toEqual(Array.from({ length: 120 }, (_, i) => pad(i)));
    expect(q.size).toBe(0);
  });

  it('기존 대기가 있는 주기에 새로 등록된 쪽은 그 주기에는 판정되지 않는다(절단점 = 등록 전 대기 길이)', () => {
    const { w, q, ids } = harness();
    w.rows.set('H', T0 - 2 * HOUR);
    w.verdict.set('H', 'hold');
    q.tick(); // 복구: H 등록
    w.rows.set('N', T0 - 1_000); // 새 활동
    const s = q.tick();
    expect(s.cut).toBe(1);
    expect(s.registered).toBe(1);
    expect(ids(s)).toEqual(['H']); // N은 이 주기에 시도되지 않음
    expect(ids(q.tick())).toEqual(['N', 'H']);
  });
});

describe('대기 목록 — 순서·재시도', () => {
  it('FIFO 식 ⌈(a+1)/k⌉: a=0이면 처리될 수 있는 첫 주기, a=50·k=50이면 두 번째 처리 주기', () => {
    const { w, q, ids } = harness();
    for (let i = 0; i < 51; i++) w.rows.set(pad(i), T0 - 2 * HOUR - (51 - i)); // 오래된 순 = p000…p050
    q.tick(); // 복구 등록
    const first = q.tick();
    expect(ids(first)[0]).toBe('p000'); // a=0
    expect(ids(first)).not.toContain('p050');
    expect(ids(q.tick())).toEqual(['p050']); // a=50, k=50 → ⌈51/50⌉ = 2
  });

  it('보류·실패는 같은 주기에 다시 시도되지 않는다 — 대기에 보류 쪽 하나만 있으면 주기마다 정확히 한 번', () => {
    const { w, q, ids } = harness();
    w.rows.set('H', T0 - 2 * HOUR);
    w.verdict.set('H', 'hold');
    q.tick();
    for (let i = 0; i < 3; i++) expect(ids(q.tick())).toEqual(['H']);
    w.verdict.set('H', 'throw');
    for (let i = 0; i < 2; i++) expect(ids(q.tick())).toEqual(['H']);
    expect(q.order()).toEqual(['H']);
  });

  it('공정성: 뒤의 쪽에 새 활동이 계속 생겨도 자리가 바뀌지 않는다', () => {
    const { w, q, ids } = harness({ limits: { maxAttempts: 1 } });
    w.rows.set('A', T0 - 3 * HOUR).set('B', T0 - 2 * HOUR);
    w.verdict.set('A', 'hold').set('B', 'hold');
    q.tick();
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {
      w.now += 15_000;
      w.rows.set('B', w.now - 1_000); // B만 매 주기 새 활동
      seen.push(...ids(q.tick()));
    }
    expect(seen).toEqual(['A', 'B', 'A', 'B']);
  });

  it('실패 → 1시간 경계 → 복구: 실패한 쪽은 1시간이 지나도 대기에 남고, 실패가 걷히면 새 버전을 남기고 빠진다. 실패해도 뒤의 쪽은 판정된다', () => {
    const { w, q, ids } = harness();
    w.rows.set('X', T0 - 30 * 60_000).set('Y', T0 - 20 * 60_000);
    w.verdict.set('X', 'throw');
    q.tick(); // 복구
    const s = q.tick();
    expect(s.evaluated).toEqual([['X', 'failed'], ['Y', 'newest']]); // 실패가 Y를 막지 않음
    expect(w.logs.map(([e]) => e)).toContain('judge-failed');
    w.rows.delete('Y'); // Y는 1시간 밖으로(다시 등록되지 않게)
    w.now += 2 * HOUR; // X의 마지막 활동 + 1시간을 넘김
    w.verdict.set('X', 'written');
    const after = q.tick();
    expect(after.evaluated).toEqual([['X', 'written']]);
    expect(q.order()).toEqual([]);
    expect(q.totals().written).toBe(1);
  });

  it('같은 쪽 실패가 5번째부터 반복 실패로 로그되지만 버려지지 않는다', () => {
    const { w, q } = harness();
    w.rows.set('F', T0 - 2 * HOUR);
    w.verdict.set('F', 'throw');
    q.tick();
    for (let i = 0; i < 6; i++) q.tick();
    expect(w.logs.filter(([e]) => e === 'repeated-failure').map(([, c]) => c)).toEqual([5, 6]);
    expect(q.order()).toEqual(['F']);
  });
});

describe('대기 목록 — 한도·경고·근거 소실', () => {
  it('가짜 시계: 첫 쪽 판정만으로 200ms를 넘기면 그 주기는 정확히 1쪽, 절단점 안이 비면(복구 주기) 0쪽', () => {
    const { w, q } = harness({ judgeMs: () => 300 });
    for (let i = 0; i < 5; i++) w.rows.set(pad(i), T0 - 2 * HOUR);
    expect(q.tick().attempts).toBe(0); // 복구 주기(절단점 0)
    const s = q.tick();
    expect(s.attempts).toBe(1);
    expect(s.ms.judge).toBe(300); // 시작한 쪽은 끝까지
    expect(q.tick().attempts).toBe(1);
  });

  it('시간 한도는 쪽 사이에서만 본다: 199ms까지는 다음 쪽을 시작하고, 200ms에 닿으면 멈춘다', () => {
    const { w, q } = harness({ judgeMs: () => 100 });
    for (let i = 0; i < 5; i++) w.rows.set(pad(i), T0 - 2 * HOUR);
    q.tick();
    expect(q.tick().attempts).toBe(2); // 0ms 시작, 100ms 시작, 200ms에 멈춤
  });

  it('경고 기준을 넘어도 등록·보존(버리지 않음), 경고는 넘는 순간 한 번', () => {
    const { w, q } = harness({ limits: { warnSize: 3, maxAttempts: 1 } });
    for (let i = 0; i < 5; i++) w.rows.set(pad(i), T0 - 2 * HOUR);
    for (let i = 0; i < 5; i++) w.verdict.set(pad(i), 'hold');
    q.tick();
    q.tick();
    expect(q.size).toBe(5);
    expect(w.logs.filter(([e]) => e === 'queue-warning')).toEqual([['queue-warning', 5]]);
  });

  it('대기 중인 쪽이 6시간 조회 결과에서 사라지면 「근거 소실」로 빠지고 계수된다(판정을 부르지 않음)', () => {
    const { w, q } = harness();
    w.rows.set('G', T0 - 5 * HOUR);
    q.tick();
    w.rows.delete('G');
    const s = q.tick();
    expect(s.evaluated).toEqual([['G', 'lost']]);
    expect(w.judged).toEqual([]);
    expect(q.totals().lost).toBe(1);
  });
});

describe('대기 목록 — 계측(2026-11-20 A2, Master msg_42cf11089aa4)', () => {
  it('최장 대기는 맨 앞이 아니라 전체에서: 대기 C·A·B, 기다린 시간 1000·2000·2000ms → 2000ms(조회가 실패한 주기에도 보고)', () => {
    const { w, q } = harness();
    w.rows.set('A', T0 - 2 * HOUR).set('B', T0 - 2 * HOUR);
    w.verdict.set('A', 'hold').set('B', 'hold').set('C', 'hold');
    q.tick(); // T0: 복구 — A·B 등록
    w.now = T0 + 1_000;
    w.rows.set('C', w.now - 1_000); // 새 활동
    q.tick(); // A·B 보류 → 끝으로, C 등록 → 순서 C·A·B
    expect(q.order()).toEqual(['C', 'A', 'B']);
    w.now = T0 + 2_000;
    w.scanFails = 1; // 판정 없이 대기 순서를 그대로 둔 채 보고
    const s = q.tick();
    expect(s.ok).toBe(false);
    expect(q.order()).toEqual(['C', 'A', 'B']);
    expect(s.oldestWaitMs).toBe(2_000); // 맨 앞 C(1000ms)가 아니라 A·B(2000ms)
  });

  it('가짜 시계: 첫 시도 직전에 이미 시간 한도가 지나 있으면 — 절단점 안 자격 있는 기존 대기 건이 있으면 정확히 1쪽, 빈 절단점(복구 주기)이면 0쪽', () => {
    const { w, q } = harness({ clockStepOnRead: 300 }); // 시계를 읽을 때마다 300ms씩 흐름 → 처리 시작 뒤 첫 확인 때 이미 200ms 초과
    for (let i = 0; i < 5; i++) w.rows.set(pad(i), T0 - 2 * HOUR);
    const rec = q.tick();
    expect(rec.cut).toBe(0);
    expect(rec.attempts).toBe(0); // 빈 절단점
    const s = q.tick();
    expect(s.cut).toBe(5);
    expect(s.attempts).toBe(1); // 자격 있는 기존 대기 건 → 첫 쪽만
    expect(s.judgeMs).toHaveLength(1);
  });

  it('조회·변환·등록 시간은 쪽 판정 시간 한도에 섞지 않는다: 조회가 1000ms 걸려도 판정이 0ms면 시도 50', () => {
    const { w, q } = harness({ scanMs: 1_000 });
    for (let i = 0; i < 60; i++) w.rows.set(pad(i), T0 - 2 * HOUR);
    q.tick();
    const s = q.tick();
    expect(s.ms.scan).toBe(1_000);
    expect(s.attempts).toBe(50);
    expect(s.ms.judge).toBe(0);
  });

  it('쪽마다 판정 시간을 evaluated와 같은 순서로 남긴다', () => {
    const { w, q } = harness({ judgeMs: (id) => (id === 'p001' ? 40 : 10) });
    for (let i = 0; i < 3; i++) w.rows.set(pad(i), T0 - 2 * HOUR);
    q.tick();
    const s = q.tick();
    expect(s.evaluated.map(([id]) => id)).toEqual(['p000', 'p001', 'p002']);
    expect(s.judgeMs).toEqual([10, 40, 10]);
  });
});

describe('6시간 조회 경계 — 실제 Postgres(created_time 엄격 초과)', () => {
  let C: postgres.Sql;
  let pages: typeof import('../../src/litpage/server/api/modules/pages.ts');
  let db: typeof import('../../src/litpage/server/db.ts');
  const now = Date.now();
  const six = 6 * HOUR;
  const rows = [
    ['b6h-exact', now - six, now - six], // (ㄱ) 정확히 경계 → 없음
    ['b6h-inside', now - six + 1, now - six + 1], // (ㄴ) +1ms → 있음
    ['b6h-outside-last-in', now - six - 1, now - six - 1 + 4 * 60_000], // (ㄷ) last는 6시간 안이지만 created_time이 밖 → 없음
  ] as const;

  beforeAll(async () => {
    const url = await setupLocalDb({ reset: true });
    process.env.AWW_DATABASE_URL = url;
    db = await import('../../src/litpage/server/db.ts');
    pages = await import('../../src/litpage/server/api/modules/pages.ts');
    db.withRequestCache(() => db.db.prepare('SELECT 1').get()); // 스키마 준비
    C = postgres(url, { max: 1, onnotice: () => {} });
    for (const [id, created, last] of rows) {
      await C`INSERT INTO activity (id, space_id, page_id, block_id, user_id, type, created_time, data)
              VALUES (${`act-${id}`}, ${'space-b6h'}, ${id}, ${id}, ${'user-b6h'}, ${'edited'}, ${created}, ${JSON.stringify({ blocks: [id], last })})`;
    }
  }, 120_000);
  afterAll(async () => {
    await C?.end({ timeout: 5 });
  });

  it('조회 결과에는 (ㄴ)만 나온다 — 판정은 last가 아니라 created_time 기준', () => {
    const got = db.withRequestCache(() => pages.scanIdleActivity(now) as any[]).map((r) => String(r.page_id));
    expect(got.filter((id) => id.startsWith('b6h-')).sort()).toEqual(['b6h-inside']);
  });

  it('같은 경계가 복구 등록과 「근거 소실」 판정에 그대로 쓰인다', () => {
    let first = true;
    const q = createIdleSnapshotQueue({
      // 첫 주기는 세 쪽 모두 있는 것처럼(대기에 넣기), 그 뒤는 실제 6시간 조회
      scan: (t) => (first ? (first = false, rows.map(([id, , last]) => ({ page_id: id, last }))) : db.withRequestCache(() => pages.scanIdleActivity(t))),
      convert: (raw) => (raw as any[]).filter((r) => String(r.page_id).startsWith('b6h-')).map((r) => ({ pageId: String(r.page_id), last: Number(r.last) })),
      judge: () => 'newest',
      now: () => now,
      clock: () => 0,
    });
    q.tick();
    const s = q.tick();
    expect(Object.fromEntries(s.evaluated)).toEqual({ 'b6h-exact': 'lost', 'b6h-inside': 'newest', 'b6h-outside-last-in': 'lost' });
    // 복구 등록: 실제 조회만으로 시작하는 새 대기는 (ㄴ)만 등록
    const fresh = createIdleSnapshotQueue({
      scan: (t) => db.withRequestCache(() => pages.scanIdleActivity(t)),
      convert: (raw) => (raw as any[]).filter((r) => String(r.page_id).startsWith('b6h-')).map((r) => ({ pageId: String(r.page_id), last: Number(r.last) })),
      judge: () => 'newest',
      now: () => now,
      clock: () => 0,
    });
    expect(fresh.tick().registered).toBe(1);
    expect(fresh.order()).toEqual(['b6h-inside']);
  });
});
