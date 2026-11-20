// 유휴 버전 저장 — 늦게 커밋되는 변경을 놓치지 않는지(Master msg_260aa4a6166e·msg_cde5e1b27420, Mac msg_47dba88dc9fa·msg_56241a072991).
// 2026-11-20 A3: 변경 번호로 주기 사이를 건너뛰던 방식(81a4192b9·886c9bd59)은 이 반례들 때문에 빼고, 매 주기 비교한다.
// 로컬 전용 fixture의 실제 Postgres에서 서버(작업 스레드 연결) 말고 두 연결을 더 연다:
//   A: 거래를 열고 쪽 P의 제목을 바꾸고 변경 기록을 넣는다(낮은 번호 L1) — 아직 커밋하지 않음
//   B: 같은 공간의 다른 쪽 Q를 바꾸고 커밋한다(높은 번호 L2)
// 그 사이 주기가 돌면 보이는 최대 번호는 L2인데 P의 변경은 아직 안 보인다. 이때 L2를 「확인한 번호」로 기억하면
// A가 커밋된 뒤에도 최대 번호가 L2 그대로라 P를 다시 비교하지 않아 새 버전을 놓친다. 그러면 안 된다.
// 자료는 합성 값. 운영·공유 DB 접근 없음.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import postgres from 'postgres';
import { setupLocalDb } from '../setup-local-db.mjs';

const url = await setupLocalDb({ reset: true });
process.env.AWW_DATABASE_URL = url;

let runtime: typeof import('../../src/server/runtime');
let db: typeof import('../../src/litpage/server/db.ts');
let files: typeof import('../../src/litpage/server/content/files.ts');
let zip: typeof import('../../src/litpage/server/content/zip.ts');
let pages: typeof import('../../src/litpage/server/api/modules/pages.ts');
let history: typeof import('../../src/litpage/server/history.ts');
const owner = { id: '9c9c9c9c-9c9c-4c9c-8c9c-9c9c9c9c9c9c', email: 'late-commit@example.com', name: '늦은커밋' };
let spaceId = '';
let P = '';
let Q = '';
const A = postgres(url, { max: 1, onnotice: () => {} });
const B = postgres(url, { max: 1, onnotice: () => {} });
/** 준비·조회 전용(A의 거래가 연결 하나를 잡고 있는 동안에도 읽을 수 있게) */
const C = postgres(url, { max: 1, onnotice: () => {} });

beforeAll(async () => {
  runtime = await import('../../src/server/runtime');
  db = await import('../../src/litpage/server/db.ts');
  files = await import('../../src/litpage/server/content/files.ts');
  zip = await import('../../src/litpage/server/content/zip.ts');
  pages = await import('../../src/litpage/server/api/modules/pages.ts');
  history = await import('../../src/litpage/server/history.ts');
  await runtime.runRpc('loadAccountData', {}, owner);
  const w = await runtime.runRpc('createWorkspace', { name: '늦은 커밋 반례' }, owner);
  spaceId = (w.body as any).spaceId ?? (w.body as any).space?.id ?? (w.body as any).id;
  const buf = zip.writeZip([
    { name: 'P 00000000000000000000000000000001.md', data: '# 쪽 P\n\n본문 P\n' },
    { name: 'Q 00000000000000000000000000000002.md', data: '# 쪽 Q\n\n본문 Q\n' },
  ]);
  const up = db.withRequestCache(() => files.storeFile('late.zip', buf, owner.id, spaceId, 'application/zip'));
  const r = await runtime.runRpc('importFiles', { spaceId, parent: { kind: 'private' }, files: [{ name: 'late.zip', url: up.url }] }, owner);
  expect(r.status).toBe(200);
  const ids = (r.body as any).pageIds as string[];
  const title = (id: string) => db.withRequestCache(() => (db.getRecord<any>('block', id)?.properties?.title ?? []).map((d: any) => d[0]).join(''));
  P = ids.find((id) => title(id).includes('P'))!;
  Q = ids.find((id) => title(id).includes('Q'))!;
  expect(P && Q).toBeTruthy();
  // 활동은 90초 전, 최신 버전은 지금 내용 그대로 120초 전 → 주기가 두 쪽을 비교 대상으로 삼고 「내용 같음」으로 판정하는 상태
  const now = Date.now();
  await C`UPDATE activity SET created_time = ${now - 90_000},
          data = ((CASE WHEN data IS NULL OR data = '' THEN '{}' ELSE data END)::jsonb || jsonb_build_object('last', ${now - 90_000}::bigint))::text
          WHERE space_id = ${spaceId}`;
  await C`DELETE FROM snapshots WHERE space_id = ${spaceId}`;
  for (const id of [P, Q]) {
    const data = JSON.stringify(db.withRequestCache(() => history.serializePage(id)));
    await C`INSERT INTO snapshots (id, page_id, space_id, created_time, author_ids, data) VALUES (${`snap-${id}`}, ${id}, ${spaceId}, ${now - 120_000}, ${JSON.stringify([owner.id])}, ${data})`;
  }
}, 120_000);

afterAll(async () => {
  // 연결 종료도 시간 제한 안에서(열린 거래가 남아 있으면 5초 뒤 강제로 닫는다)
  await Promise.race([Promise.allSettled([A.end({ timeout: 5 }), B.end({ timeout: 5 }), C.end({ timeout: 5 })]), timeLimit(15_000, '연결 종료')]);
});

// ── 열어 둔 거래를 다루는 도우미(2026-11-20 Master msg_be2140307f7e·msg_064c2a84d9b1) ─────────────
type Decision = 'commit' | 'rollback';
/** 시험이 일부러 되돌릴 때만 쓰는 오류 — 이것으로 끝난 거래만 「확인된 되돌림」으로 분류한다 */
class TestRollback extends Error {}
type Settled = { outcome: 'committed' } | { outcome: 'rolled-back' } | { outcome: 'failed'; error: unknown };
/** 한 번 열리는 문 */
function gate<T = void>() {
  let open!: (v: T) => void;
  const promise = new Promise<T>((res) => { open = res; });
  return { promise, open };
}
const TX_SETTLE_MS = 5_000;
function timeLimit(ms: number, what: string) {
  return new Promise<never>((_, rej) => {
    const t = setTimeout(() => rej(new Error(`${what}: ${ms}ms 안에 끝나지 않았습니다`)), ms);
    (t as any).unref?.();
  });
}
/** 준비 신호를 유한한 시간만 기다린다 — 그 전에 거래가 실패하면 그 원래 오류로, 신호 없이 거래가 끝나거나 시간이 지나면 그 사실로 실패 */
async function untilSignal(signal: Promise<void>, tx: Promise<unknown>, label: string, ms = TX_SETTLE_MS) {
  await Promise.race([
    signal,
    tx.then(() => { throw new Error(`${label}: 신호 전에 거래가 끝났습니다`); }),
    timeLimit(ms, `${label} 준비 대기`),
  ]);
}
/** 열어 둔 거래를 결정으로 끝내고 시간 제한 안에 결과를 회수한다.
 *  committed = 정상 커밋, rolled-back = 시험이 지시한 되돌림(TestRollback)만, failed = 그 밖의 모든 실패(커밋 실패 포함) */
async function settle(decide: (d: Decision) => void, d: Decision, tx: Promise<unknown>, label: string, ms = TX_SETTLE_MS): Promise<Settled> {
  decide(d);
  return Promise.race([
    tx.then(
      (): Settled => ({ outcome: 'committed' }),
      (error): Settled => (error instanceof TestRollback ? { outcome: 'rolled-back' } : { outcome: 'failed', error }),
    ),
    timeLimit(ms, label),
  ]);
}
/** 거래 안에서 결정 문을 기다렸다가 되돌림이면 TestRollback으로 롤백한다 */
async function awaitDecision(decision: Promise<Decision>) {
  if ((await decision) === 'rollback') throw new TestRollback('시험 정리: 되돌림');
}
/** 본문을 돌리고 반드시 정리한다. 본문이 실패하면 정리 오류가 원인을 덮지 않는다 — 원래 오류 객체를 그대로 던지고,
 *  정리 오류는 붙일 수 있을 때만 cleanupError로 붙인다(동결·확장 불가 객체라 붙이기가 실패해도 원래 오류는 그대로) */
async function withCleanup<T>(cleanup: () => Promise<unknown>, body: () => Promise<T>): Promise<T> {
  let result: T;
  try {
    result = await body();
  } catch (e) {
    try {
      await cleanup();
    } catch (ce) {
      try {
        if (e && typeof e === 'object') Object.defineProperty(e, 'cleanupError', { value: ce, enumerable: false });
      } catch {
        // 붙이지 못해도 원인을 바꾸지 않는다
      }
    }
    throw e;
  }
  await cleanup();
  return result;
}
/** 시험 정리용: 되돌림을 지시하고 회수 — 시간 초과면 던진다 */
const rollbackOpen = (decide: (d: Decision) => void, tx: Promise<unknown>, label: string) => () => settle(decide, 'rollback', tx, label);
// 2026-11-20 WS-IDLE-SNAPSHOT-STAGE1: 대기 목록 — 새로 등록된 쪽은 등록된 주기가 아니라 그 다음 주기에 판정된다.
// 판정을 기대하는 주기 앞에는 등록 주기를 두고, 그 주기에 해당 쪽이 실제로 판정됐는지 확인한다(부정 단언이 우연히 통과하지 않게).
/** 등록 주기: 판정 없이 대기에만 넣는다 */
function registerTick(...ids: string[]) {
  const s = pages.runIdleSnapshotTick();
  expect(s.evaluated).toEqual([]);
  for (const id of ids) expect(pages.idleSnapshotQueueOrder()).toContain(id);
}
/** 평가 주기: 그 쪽들이 이 주기에 실제로 판정됐는지 확인하고 결과를 돌려준다 */
function evalTick(...ids: string[]) {
  const got = Object.fromEntries(pages.runIdleSnapshotTick().evaluated) as Record<string, string>;
  for (const id of ids) expect(got[id], id).toBeDefined();
  return got;
}
const recordTitle = async (id: string) => {
  const [r] = await C`SELECT data FROM records WHERE tbl = 'block' AND id = ${id}`;
  return JSON.stringify(JSON.parse(String(r.data)).properties?.title ?? null);
};

const latestSnapshotTitle = async (id: string) => {
  const [row] = await C`SELECT data FROM snapshots WHERE page_id = ${id} ORDER BY created_time DESC LIMIT 1`;
  const data = JSON.parse(String(row.data));
  const root = (data.blocks ?? []).find((b: any) => b?.id === id);
  return JSON.stringify(root?.properties?.title ?? null);
};
/** 레코드 제목을 바꾸고 변경 기록을 넣는다(putRecord가 하는 일과 같은 두 쓰기) — 돌려준 값은 받은 변경 번호 */
async function change(tx: postgres.Sql | postgres.TransactionSql, id: string, title: string) {
  await tx`UPDATE records SET data = jsonb_set(data::jsonb, '{properties,title}', ${JSON.stringify([[title]])}::jsonb)::text, version = version + 1
           WHERE tbl = 'block' AND id = ${id}`;
  const [c] = await tx`INSERT INTO changes (tbl, id, space_id, version, time) VALUES ('block', ${id}, ${spaceId}, 99, ${Date.now()}) RETURNING lsn`;
  return Number(c.lsn);
}

describe('늦게 커밋되는 낮은 변경 번호', () => {
  it('A(낮은 번호)가 B(높은 번호)보다 늦게 커밋돼도 P의 변경을 다음 주기에 버전으로 남긴다', async () => {
    registerTick(P, Q);
    expect(evalTick(P, Q)).toEqual({ [P]: 'same', [Q]: 'same' }); // 두 쪽 모두 「내용 같음」
    expect(await latestSnapshotTitle(P)).toContain('쪽 P');
    registerTick(P, Q); // 다음 판정 주기를 위해 다시 대기에(A·B의 쓰기 전)

    const decision = gate<Decision>();
    const insertedP = gate();
    let L1 = 0;
    const txA = A.begin(async (tx) => {
      L1 = await change(tx, P, '늦게 커밋된 P');
      insertedP.open();
      await awaitDecision(decision.promise); // 아직 커밋하지 않음
    });
    // 이미 커밋됐으면 그대로, 도중 실패면 되돌림
    await withCleanup(rollbackOpen(decision.open, txA, 'A 정리'), async () => {
      await untilSignal(insertedP.promise, txA, 'A의 P 변경');
      const L2 = await change(B, Q, '먼저 커밋된 Q'); // 자동 커밋
      expect(L2).toBeGreaterThan(L1);

      // 이때 보이는 최대 번호는 L2, P의 변경은 안 보임 — P·Q 둘 다 이 주기에 실제로 판정됨
      expect(evalTick(P, Q)).toEqual({ [P]: 'same', [Q]: 'written' });
      expect(await latestSnapshotTitle(Q)).toContain('먼저 커밋된 Q');
      expect(await latestSnapshotTitle(P)).toContain('쪽 P');

      expect(await settle(decision.open, 'commit', txA, 'A 커밋')).toEqual({ outcome: 'committed' });
      const [{ m }] = await C`SELECT MAX(lsn) AS m FROM changes WHERE space_id = ${spaceId}`;
      expect(Number(m)).toBe(L2); // 최대 번호는 그대로 — 번호만 보면 「변경 없음」으로 보이는 상황

      registerTick(P);
      expect(evalTick(P)[P]).toBe('written');
      expect(await latestSnapshotTitle(P)).toContain('늦게 커밋된 P');
    });
  }, 120_000);

  it('역순: 거래 번호를 먼저 받은 A가 변경 번호는 나중에 받고 늦게 커밋해도, 그 사이 B가 커밋한 P의 변경과 A의 Q 변경을 모두 버전으로 남긴다', async () => {
    // 실제 편집은 활동 기록을 함께 남긴다 — 이 시험의 직접 SQL 쓰기는 남기지 않으므로 활동·버전 시각을 비교 대상이 되게 다시 맞춘다
    const now = Date.now();
    await C`UPDATE activity SET created_time = ${now - 90_000},
            data = ((CASE WHEN data IS NULL OR data = '' THEN '{}' ELSE data END)::jsonb || jsonb_build_object('last', ${now - 90_000}::bigint))::text
            WHERE space_id = ${spaceId}`;
    await C`UPDATE snapshots SET created_time = ${now - 120_000} WHERE space_id = ${spaceId}`;
    const decision = gate<Decision>();
    const firstWrite = gate();
    const allowQ = gate<boolean>();
    const qDone = gate(); // A가 Q의 변경(레코드 + 변경 기록)을 다 넣었다는 신호 — 고정 시간 기다림 대신
    let LA = 0;
    const txA = A.begin(async (tx) => {
      await tx`UPDATE records SET version = version + 1 WHERE tbl = 'space' AND id = ${spaceId}`; // 거래 번호 발급(변경 번호는 아직)
      firstWrite.open();
      if (!(await allowQ.promise)) throw new TestRollback('시험 정리: 되돌림');
      LA = await change(tx, Q, '역순 A의 Q');
      qDone.open();
      await awaitDecision(decision.promise);
    });
    const cleanup = () => { allowQ.open(false); return settle(decision.open, 'rollback', txA, 'A 정리'); };
    await withCleanup(cleanup, async () => {
      await untilSignal(firstWrite.promise, txA, 'A의 첫 쓰기');
      const LB = await change(B, P, '역순 B의 P'); // B: 거래 번호는 A보다 뒤, 변경 번호는 A보다 앞, 먼저 커밋
      registerTick(P, Q);
      expect(evalTick(P, Q)[P]).toBe('written');
      expect(await latestSnapshotTitle(P)).toContain('역순 B의 P');
      allowQ.open(true);
      await untilSignal(qDone.promise, txA, 'A의 Q 변경');
      expect(LA).toBeGreaterThan(LB);
      registerTick(Q);
      expect(evalTick(Q)[Q]).toBe('same'); // A는 아직 커밋 전 — Q는 이 주기에 실제로 판정됐지만 Q의 변경은 안 보임
      expect(await latestSnapshotTitle(Q)).not.toContain('역순 A의 Q');
      expect(await settle(decision.open, 'commit', txA, 'A 커밋')).toEqual({ outcome: 'committed' });
      registerTick(Q);
      expect(evalTick(Q)[Q]).toBe('written');
      expect(await latestSnapshotTitle(Q)).toContain('역순 A의 Q');
      expect(await latestSnapshotTitle(P)).toContain('역순 B의 P');
    });
  }, 120_000);
});

describe('열어 둔 거래 도우미 — 실패 주입', () => {
  it('신호 전에 거래가 실패하면 그 원래 오류가 곧바로 드러나고, 「확인된 되돌림」이 아닌 실패로 분류된다(데이터는 남지 않음)', async () => {
    const before = await recordTitle(P);
    const signal = gate();
    const decision = gate<Decision>();
    const tx = A.begin(async (t) => {
      await t`UPDATE records SET data = jsonb_set(data::jsonb, '{properties,title}', '[["주입: 남으면 안 됨"]]'::jsonb)::text WHERE tbl = 'block' AND id = ${P}`;
      await t`SELECT 1 / 0`; // 일부러 실패
      signal.open();
      await awaitDecision(decision.promise);
    });
    const t0 = Date.now();
    await expect(untilSignal(signal.promise, tx, '주입')).rejects.toThrow(/division by zero/);
    expect(Date.now() - t0).toBeLessThan(TX_SETTLE_MS);
    const r = await settle(decision.open, 'rollback', tx, '주입 정리');
    expect(r.outcome).toBe('failed');
    expect(String((r as any).error?.message)).toMatch(/division by zero/);
    expect(await recordTitle(P)).toBe(before);
    expect((await A`SELECT 1 AS ok`)[0].ok).toBe(1); // 연결은 다시 쓸 수 있다
  });

  it('경계 1 — 준비 신호가 끝내 오지 않으면 준비 대기 한도로 실패하고, 열린 거래는 되돌림으로 회수된다', async () => {
    const before = await recordTitle(P);
    const neverSignal = gate();
    const decision = gate<Decision>();
    const tx = A.begin(async (t) => {
      await t`UPDATE records SET data = jsonb_set(data::jsonb, '{properties,title}', '[["주입: 준비 신호 없음"]]'::jsonb)::text WHERE tbl = 'block' AND id = ${P}`;
      await awaitDecision(decision.promise); // 신호를 보내지 않음
    });
    let caught: unknown;
    try {
      await withCleanup(rollbackOpen(decision.open, tx, '준비 대기 정리'), () => untilSignal(neverSignal.promise, tx, '오지 않는 신호', 300));
    } catch (e) {
      caught = e;
    }
    expect((caught as Error).message).toMatch(/오지 않는 신호 준비 대기: 300ms 안에 끝나지 않았습니다/);
    expect(await tx.then(() => 'committed', (e) => (e instanceof TestRollback ? 'rolled-back' : 'failed'))).toBe('rolled-back');
    expect(await recordTitle(P)).toBe(before);
  });

  it('경계 2 — 본문이 실패하고 정리도 실패하면 원래 오류가 그대로 올라오고 정리 오류는 cleanupError로만 붙는다(거래는 회수됨)', async () => {
    const before = await recordTitle(P);
    const ready = gate();
    const decision = gate<Decision>();
    const tx = A.begin(async (t) => {
      await t`UPDATE records SET data = jsonb_set(data::jsonb, '{properties,title}', '[["주입: 본문 실패"]]'::jsonb)::text WHERE tbl = 'block' AND id = ${P}`;
      ready.open();
      await awaitDecision(decision.promise);
    });
    let settled: Settled | undefined;
    const failingCleanup = async () => {
      settled = await settle(decision.open, 'rollback', tx, '본문 실패 정리');
      throw new Error('주입: 정리 실패');
    };
    let caught: any;
    try {
      await withCleanup(failingCleanup, async () => {
        await untilSignal(ready.promise, tx, '준비');
        throw new Error('주입: 시험 본문 실패');
      });
    } catch (e) {
      caught = e;
    }
    expect(caught.message).toBe('주입: 시험 본문 실패');
    expect(caught.cleanupError?.message).toBe('주입: 정리 실패');
    expect(settled).toEqual({ outcome: 'rolled-back' });
    expect(await recordTitle(P)).toBe(before);
  });

  it('경계 3 — 커밋 자체가 실패하면(지연 제약 위반) 「확인된 되돌림」이 아니라 실패로 분류된다', async () => {
    const ready = gate();
    const decision = gate<Decision>();
    const tx = A.begin(async (t) => {
      // 세션 전용 임시 표(공유 구조 아님) — 같은 값 두 번, 검사는 커밋 때로 미룸
      await t`CREATE TEMP TABLE zz_commit_fail (x int UNIQUE DEFERRABLE INITIALLY DEFERRED) ON COMMIT DROP`;
      await t`INSERT INTO zz_commit_fail VALUES (1), (1)`;
      ready.open();
      await awaitDecision(decision.promise);
    });
    await withCleanup(rollbackOpen(decision.open, tx, '커밋 실패 정리'), async () => {
      await untilSignal(ready.promise, tx, '준비');
      const r = await settle(decision.open, 'commit', tx, '커밋 시도');
      expect(r.outcome).toBe('failed');
      expect((r as any).error?.code).toBe('23505'); // unique_violation — COMMIT에서 남
    });
    expect((await A`SELECT to_regclass('pg_temp.zz_commit_fail') AS t`)[0].t).toBeNull(); // 실패한 거래의 임시 표는 남지 않음
  });

  it('결정을 받아도 끝나지 않는 거래는 회수 시간 제한으로 실패하고, 그 연결(D)도 같은 정리 원칙(withCleanup)으로 시간 제한 안에 닫힌다', async () => {
    const D = postgres(url, { max: 1, onnotice: () => {} });
    let closedMs = -1;
    const closeD = async () => {
      const t0 = Date.now();
      await Promise.race([D.end({ timeout: 1 }), timeLimit(10_000, 'D 종료')]);
      closedMs = Date.now() - t0;
    };
    await withCleanup(closeD, async () => {
      const ready = gate();
      const never = new Promise<void>(() => {});
      const tx = D.begin(async (t) => {
        await t`SELECT 1`;
        ready.open();
        await never; // 결정을 무시하고 붙잡음
      });
      tx.catch(() => {}); // 강제 종료 때의 거부는 아래 종료 시간으로만 본다
      await untilSignal(ready.promise, tx, '준비');
      await expect(settle(() => {}, 'rollback', tx, '끝나지 않는 거래', 300)).rejects.toThrow(/300ms 안에 끝나지 않았습니다/);
    });
    expect(closedMs).toBeGreaterThanOrEqual(0);
    expect(closedMs).toBeLessThan(10_000);
  });
});

describe('withCleanup — 모의 회귀(DB 없음)', () => {
  for (const [label, freeze] of [['동결된(Object.freeze) 오류', Object.freeze], ['확장 불가(Object.preventExtensions) 오류', Object.preventExtensions]] as const) {
    it(`본문이 ${label}로 실패하고 정리도 실패하면, 붙이기가 실패해도 같은 오류 객체가 그대로 올라온다`, async () => {
      const original = freeze(new Error('주입: 고정된 본문 오류'));
      let cleaned = false;
      let caught: unknown;
      try {
        await withCleanup(async () => { cleaned = true; throw new Error('주입: 정리 실패'); }, async () => { throw original; });
      } catch (e) {
        caught = e;
      }
      expect(caught).toBe(original); // 같은 객체(새로 감싸지 않음)
      expect(cleaned).toBe(true);
      expect((caught as any).cleanupError).toBeUndefined(); // 붙일 수 없었음
    });
  }

  it('본문이 실패하고 연결 종료(정리)가 시간 초과로 실패해도, 본문 오류가 그대로 올라오고 종료 오류는 cleanupError로 붙는다', async () => {
    const original = new Error('주입: D 본문 실패');
    const hangingEnd = () => Promise.race([new Promise<void>(() => {}), timeLimit(50, 'D 종료')]);
    let caught: any;
    try {
      await withCleanup(hangingEnd, async () => { throw original; });
    } catch (e) {
      caught = e;
    }
    expect(caught).toBe(original);
    expect(caught.cleanupError?.message).toMatch(/D 종료: 50ms 안에 끝나지 않았습니다/);
  });

});
