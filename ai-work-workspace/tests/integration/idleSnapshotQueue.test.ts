// 유휴 버전 저장 대기 목록 — 단계 1 국소 회귀(2026-11-20 WS-IDLE-SNAPSHOT-STAGE1, Master msg_47825920016e·msg_988285f639ef,
// 설계 docs/PLAN_20261120_IDLE_SNAPSHOT_REPEAT.md §3-1·§5, 0cac35452).
// 앞부분은 가짜 조회·가짜 시계로 대기 목록 규칙만 본다(DB 없음). 끝부분은 로컬 전용 fixture의 실제 Postgres로 6시간 조회 경계를 본다.
// 전제: 새로 등록된 쪽은 등록된 주기가 아니라 그 다음 주기부터 판정된다(절단점 = 등록 전 기존 대기 길이). 자료는 합성 값.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import postgres from 'postgres';
import { setupLocalDb } from '../setup-local-db.mjs';
import {
  IDLE_QUEUE_DEFAULTS, createIdleSnapshotQueue, type IdleOutcome, type IdleQueueLimits, type IdleScanRow,
} from '../../src/litpage/server/api/idleSnapshotQueue.ts';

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

describe('편집 우선 차선 — 설계 §3-4(86ca4fa6d) 인수 사례(WS-IDLE-SNAPSHOT-EDIT-PRIORITY-LOCAL A1)', () => {
  const MIN = 60_000;
  const step = (w: { now: number }, ms = 15_000) => { w.now += ms; };
  /** 보류로만 끝나는 채움 쪽(B에 머물며 B 실제 시도를 받아 줌) */
  const fillers = (w: any, n: number, last: number, prefix = 'F') => {
    for (let i = 0; i < n; i++) { w.rows.set(`${prefix}${i}`, last); w.verdict.set(`${prefix}${i}`, 'hold'); }
  };

  it('판정 직후 편집(§3-4-5 1·14): B에서 완료된 쪽에 새 활동 → 재등록 주기에는 P 참조만(그 주기 시도 0), 다음 주기 P에서 written, B·P 둘 다에서 빠지고 세대 증가', () => {
    const { w, q } = harness({ limits: { maxAttempts: 1 } });
    w.rows.set('A', T0 - 50 * MIN);
    fillers(w, 5, T0 - 40 * MIN);
    q.tick(); // 복구: B = [A, F0..F4]
    step(w);
    const s1 = q.tick();
    expect(s1.evaluated).toEqual([['A', 'newest']]);
    expect(s1.lanes).toEqual(['B']);
    expect(q.meta('A')).toMatchObject({ gen: 1, baseLast: T0 - 50 * MIN });
    step(w);
    w.rows.set('A', w.now - 61_000); // 편집 — 판정 가능 시각 = 지금 - 1초
    w.verdict.set('A', 'written');
    const s2 = q.tick();
    expect(s2).toMatchObject({ registered: 1, acceptedActivity: 1, cutP: 0, attemptsP: 0 }); // 이번 주기에 생긴 참조는 이번 주기에 시도 안 함
    expect(s2.lanes).toEqual(['B']);
    expect(q.priority()).toEqual(['A']);
    expect(q.order().at(-1)).toBe('F0'); // A는 B 끝 쪽(보류된 F0 바로 앞)
    step(w);
    const s3 = q.tick();
    expect(s3.lanes).toEqual(['P']);
    expect(s3.evaluated).toEqual([['A', 'written']]);
    expect(q.order()).not.toContain('A');
    expect(q.priority()).toEqual([]);
    expect(q.meta('A')).toMatchObject({ gen: 2, baseLast: w.now - 15_000 - 61_000 });
  });

  it('첫 판정 전 비교 기준·동일/역행(§3-4-5 2·2-1): 등록 값과 같으면 무변경, 더 크면 받아들임, P 보류로 늦춘 하한은 같은 값 재조회·역행으로 내려가지 않음', () => {
    const { w, q } = harness({ limits: { maxAttempts: 1 } });
    const L0 = T0 - 10 * MIN;
    w.rows.set('X', L0);
    fillers(w, 5, T0 - 40 * MIN);
    q.tick(); // 복구: B = [F0..F4, X]
    expect(q.meta('X')).toMatchObject({ baseLast: L0, seenLast: L0, editNotBefore: 0 });
    step(w);
    expect(q.tick().acceptedActivity).toBe(0); // 같은 값
    expect(q.priority()).toEqual([]);
    const L1 = L0 + 60_000;
    w.rows.set('X', L1);
    step(w);
    expect(q.tick().acceptedActivity).toBe(1);
    expect(q.priority()).toEqual(['X']);
    expect(q.meta('X')).toMatchObject({ seenLast: L1, editNotBefore: L1 + 60_000, baseLast: L0 });
    w.verdict.set('X', 'hold');
    step(w);
    const held = q.tick(); // X 판정 가능 → P에서 보류 → editNotBefore = 지금 + 60초
    expect(held.lanes).toEqual(['P']);
    expect(held.evaluated).toEqual([['X', 'hold']]);
    const raised = w.now + 60_000;
    expect(q.meta('X')!.editNotBefore).toBe(raised);
    step(w);
    expect(q.tick().acceptedActivity).toBe(0); // 같은 L1 재조회
    expect(q.meta('X')!.editNotBefore).toBe(raised); // L1 + 60초로 내려가지 않음
    w.rows.set('X', L1 - 10_000); // 역행
    step(w);
    expect(q.tick().acceptedActivity).toBe(0);
    expect(q.meta('X')).toMatchObject({ editNotBefore: raised, seenLast: L1, baseLast: L0 });
    expect(q.priority()).toEqual(['X']);
  });

  it('완료 뒤 기억 만료와 lost(§3-4-5 2-2): 대기 항목이 없는 완료 쪽이 6시간 조회에서 사라지면 기억만 지우고 lost 0', () => {
    const { w, q } = harness();
    w.rows.set('A', T0 - 50 * MIN);
    q.tick();
    step(w);
    expect(q.tick().evaluated).toEqual([['A', 'newest']]); // 완료 — B·P에 없음, 기억은 유지
    expect(q.meta('A')).toBeDefined();
    w.rows.delete('A');
    step(w);
    const s = q.tick();
    expect(s.evaluated).toEqual([]);
    expect(q.meta('A')).toBeUndefined();
    expect(q.totals()).toMatchObject({ lost: 0, metaExpired: 1 });
  });

  it('근거 소실 1회(§3-4-5 6): B 자리와 P 참조가 모두 있는 쪽이 조회에서 사라지면 먼저 온 차선에서 lost 1·두 차선 삭제, 다른 차선 후보는 무계수', () => {
    const { w, q } = harness();
    w.rows.set('X', T0 - 50 * MIN);
    w.verdict.set('X', 'hold');
    q.tick();
    step(w);
    w.rows.set('X', w.now - 61_000);
    q.tick(); // P 참조 생김, B:X 보류
    expect(q.priority()).toEqual(['X']);
    w.rows.delete('X');
    step(w);
    const s = q.tick();
    expect(s.evaluated).toEqual([['X', 'lost']]);
    expect(s.lanes).toEqual(['P']);
    expect(s.skipped.duplicate).toBe(1); // 같은 주기 B 후보 X
    expect(q.totals().lost).toBe(1);
    expect(q.order()).toEqual([]);
    expect(q.priority()).toEqual([]);
    expect(q.meta('X')).toBeUndefined();
  });

  it('새 활동의 P 승격이 사라지지 않음(§3-4-5 2-3): 같은 주기에 받아들인 활동 뒤 B에서 완료되면 참조도 빠지고 기준 = 그 활동, 판정 뒤 활동은 다음 주기에 다시 P', () => {
    const { w, q } = harness();
    w.rows.set('X', T0 - 50 * MIN);
    q.tick();
    step(w);
    const L1 = w.now - 61_000;
    w.rows.set('X', L1);
    w.verdict.set('X', 'written');
    const s = q.tick(); // 등록 단계에서 받아들임(P 참조) → 같은 주기 B:X written
    expect(s.acceptedActivity).toBe(1);
    expect(s.evaluated).toEqual([['X', 'written']]);
    expect(s.lanes).toEqual(['B']);
    expect(q.priority()).toEqual([]);
    expect(q.meta('X')).toMatchObject({ baseLast: L1, seenLast: L1 });
    step(w);
    w.rows.set('X', w.now - 5_000); // 판정 뒤 들어온 활동
    const s2 = q.tick();
    expect(s2.acceptedActivity).toBe(1);
    expect(q.priority()).toEqual(['X']);
  });

  it('B 자리 보존 ≠ 같은 지연(§3-4-5 2-4): 매 주기 1건, B = [Y, X, Z]·P = [Z] → B:Y·P:Z·B:X로 X는 3번째 주기, 같은 입력의 단일 차선은 Y·X로 2번째', () => {
    const run = (withEdit: boolean) => {
      const { w, q } = harness({ limits: { maxAttempts: 1 } });
      w.rows.set('Y', T0 - 3 * HOUR).set('X', T0 - 2.9 * HOUR).set('Z', T0 - 2.8 * HOUR);
      q.tick(); // 복구: B = [Y, X, Z]
      const seq: string[] = [];
      for (let i = 0; i < 3; i++) {
        step(w);
        if (withEdit && i === 0) w.rows.set('Z', w.now - 61_000); // Z에 새 활동 → P = [Z]
        const t = q.tick();
        seq.push(...t.evaluated.map(([id], k) => `${t.lanes[k]}:${id}`));
      }
      return seq;
    };
    expect(run(true)).toEqual(['B:Y', 'P:Z', 'B:X']);
    expect(run(false)).toEqual(['B:Y', 'B:X', 'B:Z']);
  });

  it('P→B·B→P 중복(§3-4-5 3·4): 한 쪽은 한 주기에 두 차선 합쳐 한 번만, 다른 차선 후보는 건너뛰고 무계수·대체 없음', () => {
    const { w, q } = harness({ limits: { maxAttempts: 2 } });
    w.rows.set('X', T0 - 50 * MIN);
    w.verdict.set('X', 'hold');
    q.tick();
    step(w);
    w.rows.set('X', w.now - 61_000);
    expect(q.tick().lanes).toEqual(['B']); // P 참조 생김, B:X 보류
    step(w);
    const pFirst = q.tick(); // 마지막 B → P부터: P:X 보류, 같은 주기 B 후보 X는 중복
    expect(pFirst.lanes).toEqual(['P']);
    expect(pFirst.attempts).toBe(1);
    expect(pFirst.skipped.duplicate).toBe(1);
    step(w, 61_000);
    w.verdict.set('X', 'newest');
    const bFirst = q.tick(); // 마지막 P → B부터: B:X 완료, P 후보 X는 중복
    expect(bFirst.lanes).toEqual(['B']);
    expect(bFirst.attempts).toBe(1);
    expect(bFirst.skipped.duplicate).toBe(1);
    expect(q.priority()).toEqual([]);
  });

  /** B 채움 F0..F9(보류) + P 참조 E0..E5(보류) — 첫 판정 주기는 B, P 참조는 그 주기에 생김 */
  const twoLanes = (opts: Parameters<typeof harness>[0]) => {
    const h = harness(opts);
    fillers(h.w, 10, T0 - 3 * HOUR);
    fillers(h.w, 6, T0 - 2 * HOUR, 'E');
    h.q.tick(); // 복구
    step(h.w);
    for (let i = 0; i < 6; i++) h.w.rows.set(`E${i}`, h.w.now - 61_000);
    return h;
  };

  it('가짜 시계 — 매 주기 실제 시도 1건(§3-4-5 7): 두 차선 모두 유효 후보가 있으면 B·P·B·P', () => {
    const { w, q } = twoLanes({ clockStepOnRead: 300 });
    const lanes: string[][] = [];
    for (let i = 0; i < 5; i++) {
      const t = q.tick();
      expect(t.attempts).toBe(1);
      lanes.push(t.lanes);
      step(w);
    }
    expect(lanes).toEqual([['B'], ['P'], ['B'], ['P'], ['B']]);
  });

  it('주기별 실제 시도 1·2·1(§3-4-5 7-1, Master 반례): [B]·[P, B]·[P] → 누적 B 2·P 2', () => {
    let cost = 300;
    const { w, q } = twoLanes({ judgeMs: () => cost });
    const lanes: string[][] = [];
    for (const c of [300, 100, 300]) {
      cost = c;
      lanes.push(q.tick().lanes);
      step(w);
    }
    expect(lanes).toEqual([['B'], ['P', 'B'], ['P']]);
    const flat = lanes.flat();
    expect(flat.filter((l) => l === 'B')).toHaveLength(2);
    expect(flat.filter((l) => l === 'P')).toHaveLength(2);
  });

  it('실제 시도 0건 주기는 교대 기록 유지(§3-4-5 7-2): [B] 뒤 조회 실패 주기가 끼어도 다음 실제 시도는 P', () => {
    const { w, q } = twoLanes({ clockStepOnRead: 300 });
    expect(q.tick().lanes).toEqual(['B']);
    step(w);
    w.scanFails = 1;
    const failed = q.tick();
    expect(failed).toMatchObject({ ok: false, attempts: 0 });
    expect(q.lastLane).toBe('B');
    step(w);
    expect(q.tick().lanes).toEqual(['P']);
  });

  it('P 자격 재확인(§3-4-5 7-3): 고정된 P 후보가 같은 주기 새 활동으로 판정 가능 시각이 미래가 되면 건너뜀(무계수·대체 없음), 이어서 유효 B가 실제로 시도되면 기록은 B', () => {
    const { w, q } = harness({ limits: { maxAttempts: 1 } });
    fillers(w, 1, T0 - 3 * HOUR);
    w.rows.set('X', T0 - 2 * HOUR);
    q.tick(); // 복구: B = [F0, X]
    step(w);
    w.rows.set('X', w.now - 61_000);
    expect(q.tick().lanes).toEqual(['B']); // P 참조 생김, B:F0
    step(w);
    w.rows.set('X', w.now - 1_000); // 고정 뒤 등록 단계에서 받아들일 새 활동 → 판정 가능 시각 = 지금 + 59초
    const s = q.tick();
    expect(s.cutP).toBe(1); // 등록 전에는 판정 가능했음
    expect(s.skipped.notDue).toBe(1);
    expect(s.attemptsP).toBe(0); // 건너뛰기 그 자체는 실제 시도가 아님
    expect(s.attemptsB).toBe(1); // 정상 통합 흐름 — 남은 B가 실제로 시도됨
    expect(s.lanes).toEqual(['B']);
    expect(q.lastLane).toBe('B');
  });

  it('실패 하한(§3-4-5 9): P 실패 뒤 failNotBefore = 지금+15초, 그보다 이른 editNotBefore의 새 편집이 와도 하한 유지, 두 번째 실패는 30초', () => {
    const { w, q } = harness({ limits: { maxAttempts: 1 } });
    fillers(w, 4, T0 - 3 * HOUR);
    w.rows.set('X', T0 - 2 * HOUR);
    w.verdict.set('X', 'throw');
    q.tick();
    step(w);
    w.rows.set('X', w.now - 61_000);
    q.tick(); // P 참조, B:F0
    step(w);
    const t2 = w.now;
    expect(q.tick().evaluated).toEqual([['X', 'failed']]); // P에서 실패
    expect(q.meta('X')).toMatchObject({ failNotBefore: t2 + 15_000, pFailures: 1 });
    w.rows.set('X', t2 - 50_000); // editNotBefore = t2 + 10초 < 실패 하한
    step(w);
    q.tick(); // 받아들임 + B 차례
    expect(q.meta('X')).toMatchObject({ editNotBefore: t2 + 10_000, failNotBefore: t2 + 15_000 });
    step(w);
    const t4 = w.now;
    expect(q.tick().evaluated).toEqual([['X', 'failed']]);
    expect(q.meta('X')).toMatchObject({ failNotBefore: t4 + 30_000, pFailures: 2 });
    expect(q.order()).toContain('X'); // B 자리는 그대로
  });

  it('실패 하한 기준(Master msg_c0cf15eafc17): 20초 걸린 P 실패 뒤 하한은 끝난 시각+15초, 두 번째는 끝난 시각+30초, B 실패는 하한 무관, 성공하면 초기화', () => {
    const { w, q } = harness({ limits: { maxAttempts: 1 }, judgeMs: (id) => (id === 'X' ? 20_000 : 0) });
    fillers(w, 4, T0 - 3 * HOUR);
    w.rows.set('X', T0 - 2 * HOUR);
    w.verdict.set('X', 'throw');
    q.tick();
    step(w);
    w.rows.set('X', w.now - 61_000);
    q.tick(); // P 참조, B:F0
    step(w);
    const t2 = w.now;
    expect(q.tick().evaluated).toEqual([['X', 'failed']]); // P에서 20초 걸려 실패
    expect(q.meta('X')).toMatchObject({ failNotBefore: t2 + 20_000 + 15_000, pFailures: 1 });
    // 다음 P 실패까지 주기를 돌린다: 하한 전에는 P로 시도되지 않고, B 차례 실패는 하한을 바꾸지 않는다
    let second: number | undefined;
    for (let i = 0; i < 20 && second === undefined; i++) {
      step(w);
      const tick = w.now;
      const before = q.meta('X')!.failNotBefore;
      const s = q.tick();
      const k = s.evaluated.findIndex(([id]) => id === 'X');
      if (k < 0) continue;
      if (s.lanes[k] === 'P') {
        expect(tick).toBeGreaterThanOrEqual(before); // 하한이 지난 뒤에만 P 재시도
        second = tick;
      } else {
        expect(q.meta('X')!.failNotBefore).toBe(before); // B 실패: 기존 정책(하한 무관)
      }
    }
    expect(second).toBeDefined();
    expect(second!).toBeGreaterThanOrEqual(t2 + 35_000); // 시작 기준(t2+15초)이었다면 더 일찍 시도됐음
    expect(q.meta('X')).toMatchObject({ failNotBefore: second! + 20_000 + 30_000, pFailures: 2 });
    // 성공하면 하한·실패 수 초기화
    w.verdict.set('X', 'newest');
    for (let i = 0; i < 30 && q.meta('X')!.pFailures !== 0; i++) {
      step(w);
      q.tick();
    }
    expect(q.meta('X')).toMatchObject({ failNotBefore: 0, pFailures: 0 });
  });

  it('보류 재방문 없음(§3-4-5 10): 판정 가능 시각 전의 P 참조는 시도·시도 수 0', () => {
    const { w, q } = harness();
    w.rows.set('X', T0 - 50 * MIN);
    w.verdict.set('X', 'hold');
    q.tick();
    step(w);
    w.rows.set('X', w.now - 1_000); // 판정 가능 = 지금 + 59초
    q.tick();
    step(w);
    const s = q.tick();
    expect(s.cutP).toBe(0);
    expect(s.attemptsP).toBe(0);
  });

  it('판별 어긋남(§3-4-5 11): 새 활동이 받아들인 값 이하로 보이면 P 참조는 없지만 B에서 판정(누락 없음)', () => {
    const { w, q } = harness();
    const L0 = T0 - 30 * MIN;
    w.rows.set('X', L0);
    w.verdict.set('X', 'written');
    q.tick();
    w.rows.set('X', L0 - 5_000); // 시계 차이로 더 이르게 보이는 새 활동
    step(w);
    const s = q.tick();
    expect(s.acceptedActivity).toBe(0);
    expect(q.priority()).toEqual([]);
    expect(s.evaluated).toEqual([['X', 'written']]);
    expect(s.lanes).toEqual(['B']);
  });

  it('조회 실패 주기 보존(§3-4-5 12): B 순서·P 참조·기억·하한·교대 기록 모두 무변경', () => {
    const { w, q } = harness({ limits: { maxAttempts: 1 } });
    fillers(w, 3, T0 - 3 * HOUR);
    w.rows.set('X', T0 - 2 * HOUR);
    q.tick();
    step(w);
    w.rows.set('X', w.now - 61_000);
    q.tick();
    const before = { order: q.order(), pri: q.priority(), meta: q.meta('X'), lane: q.lastLane };
    step(w);
    w.rows.set('X', w.now - 1_000); // 조회가 실패하므로 받아들이지 않아야 함
    w.scanFails = 1;
    expect(q.tick().ok).toBe(false);
    expect({ order: q.order(), pri: q.priority(), meta: q.meta('X'), lane: q.lastLane }).toEqual(before);
  });

  it('복구(§3-4-5 13): 복구 뒤 P는 비어 있고 기억의 판정 기준·받아들인 활동 = 복구 등록 때 본 값', () => {
    const { w, q } = harness();
    w.rows.set('A', T0 - 2 * HOUR).set('B', T0 - 10 * MIN);
    q.tick();
    expect(q.priority()).toEqual([]);
    expect(q.meta('A')).toMatchObject({ gen: 0, baseLast: T0 - 2 * HOUR, seenLast: T0 - 2 * HOUR });
    expect(q.meta('B')).toMatchObject({ gen: 0, baseLast: T0 - 10 * MIN, seenLast: T0 - 10 * MIN });
    expect(q.lastLane).toBeNull();
  });
});

describe('200ms 경계 — 후보 확정 뒤 재확인(WS-IDLE-SNAPSHOT-EDIT-PRIORITY-LOCAL A2, Master msg_505716ec1e7a)', () => {
  // 시계를 읽을 때마다 2ms 흐른다. 첫 판정 비용이 c면: 처리 시작 tj 뒤 첫 판정 읽기 2번(+4) + c → 반복문 맨 앞 확인 = 6 + c, 후보 확정 뒤 확인 = 8 + c.
  const setup = (c: number) => {
    const h = harness({ clockStepOnRead: 2, judgeMs: () => c });
    for (let i = 0; i < 5; i++) h.w.rows.set(pad(i), T0 - 2 * HOUR);
    h.q.tick(); // 복구
    return h;
  };

  it('맨 앞 199ms로 통과해도 후보 확정 뒤 201ms면 두 번째 쪽을 시도하지 않는다(시도 수·교대 기록 그대로, 그 쪽은 다음 주기 맨 앞)', () => {
    const { w, q } = setup(193);
    const s = q.tick();
    expect(s.evaluated).toEqual([['p000', 'newest']]);
    expect(s.attempts).toBe(1);
    expect(s.attemptsB).toBe(1);
    expect(q.lastLane).toBe('B');
    expect(q.order()[0]).toBe('p001'); // 고르기만 하고 시도하지 않은 쪽은 자리 그대로
    step15(w);
    expect(q.tick().evaluated[0]).toEqual(['p001', 'newest']);
  });

  it('같음(198 → 200ms)도 멈추고, 미만(197 → 199ms)이면 두 번째 쪽을 시도한다', () => {
    const eq = setup(192).q.tick();
    expect(eq.attempts).toBe(1);
    const under = setup(191).q.tick();
    expect(under.attempts).toBeGreaterThanOrEqual(2);
    expect(under.evaluated.slice(0, 2).map(([id]) => id)).toEqual(['p000', 'p001']);
  });

  it('첫 실제 시도 1건 예외는 그대로: 처리 시작 때 이미 한도가 지나 있어도 1건', () => {
    const h = harness({ clockStepOnRead: 300 });
    for (let i = 0; i < 3; i++) h.w.rows.set(pad(i), T0 - 2 * HOUR);
    h.q.tick();
    expect(h.q.tick().attempts).toBe(1);
  });

  it('두 차선: P 실제 시도 뒤 고르기만 하고 멈춘 B 후보는 교대 기록을 바꾸지 않아(기록 P), 다음 주기에 그 B 후보가 먼저 시도된다', () => {
    const h = harness({ clockStepOnRead: 2, judgeMs: () => 193 });
    for (let i = 0; i < 5; i++) { h.w.rows.set(`F${i}`, T0 - 3 * HOUR); h.w.verdict.set(`F${i}`, 'hold'); }
    for (let i = 0; i < 3; i++) { h.w.rows.set(`E${i}`, T0 - 2 * HOUR); h.w.verdict.set(`E${i}`, 'hold'); }
    h.q.tick(); // 복구
    step15(h.w);
    for (let i = 0; i < 3; i++) h.w.rows.set(`E${i}`, h.w.now - 61_000);
    const t1 = h.q.tick(); // P 참조는 이번 주기에 생김 → B:F0, 다음 B 후보는 재확인에서 멈춤
    expect(t1.lanes).toEqual(['B']);
    step15(h.w);
    const t2 = h.q.tick(); // P:E0 실제 시도 뒤 B 후보를 골랐지만 201ms → 멈춤
    expect(t2.lanes).toEqual(['P']);
    expect(t2.evaluated[0][0]).toBe('E0');
    expect(h.q.lastLane).toBe('P');
    step15(h.w);
    const t3 = h.q.tick(); // 기록 P → B부터: 앞 주기에 고르기만 한 B 쪽(F1)이 먼저
    expect(t3.lanes).toEqual(['B']);
    expect(t3.evaluated[0][0]).toBe('F1');
  });
});
const step15 = (w: { now: number }) => { w.now += 15_000; };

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
