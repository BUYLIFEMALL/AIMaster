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
/** 시험이 도중에 실패해도 A의 거래를 닫아 정리 단계가 멈추지 않게 */
let releaseA: (() => void) | null = null;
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
  releaseA?.();
  await A.end();
  await B.end();
  await C.end();
});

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
    pages.runIdleSnapshotTick(); // 두 쪽 모두 「내용 같음」 판정(진행 중 거래가 없으면 기억)
    expect(await latestSnapshotTitle(P)).toContain('쪽 P');

    let commitA!: () => void;
    const gate = new Promise<void>((res) => { commitA = res; });
    releaseA = () => commitA();
    let L1 = 0;
    let inserted!: () => void;
    const insertedP = new Promise<void>((res) => { inserted = res; });
    const txA = A.begin(async (tx) => {
      L1 = await change(tx, P, '늦게 커밋된 P');
      inserted();
      await gate; // 아직 커밋하지 않음
    });
    await insertedP;
    const L2 = await change(B, Q, '먼저 커밋된 Q'); // 자동 커밋
    expect(L2).toBeGreaterThan(L1);

    pages.runIdleSnapshotTick(); // 이때 보이는 최대 번호는 L2, P의 변경은 안 보임
    expect(await latestSnapshotTitle(Q)).toContain('먼저 커밋된 Q');
    expect(await latestSnapshotTitle(P)).toContain('쪽 P');

    commitA();
    await txA;
    const [{ m }] = await C`SELECT MAX(lsn) AS m FROM changes WHERE space_id = ${spaceId}`;
    expect(Number(m)).toBe(L2); // 최대 번호는 그대로 — 번호만 보면 「변경 없음」으로 보이는 상황

    pages.runIdleSnapshotTick();
    expect(await latestSnapshotTitle(P)).toContain('늦게 커밋된 P');
  }, 120_000);
  it('역순: 거래 번호를 먼저 받은 A가 변경 번호는 나중에 받고 늦게 커밋해도, 그 사이 B가 커밋한 P의 변경과 A의 Q 변경을 모두 버전으로 남긴다', async () => {
    // 실제 편집은 활동 기록을 함께 남긴다 — 이 시험의 직접 SQL 쓰기는 남기지 않으므로 활동·버전 시각을 비교 대상이 되게 다시 맞춘다
    const now = Date.now();
    await C`UPDATE activity SET created_time = ${now - 90_000},
            data = ((CASE WHEN data IS NULL OR data = '' THEN '{}' ELSE data END)::jsonb || jsonb_build_object('last', ${now - 90_000}::bigint))::text
            WHERE space_id = ${spaceId}`;
    await C`UPDATE snapshots SET created_time = ${now - 120_000} WHERE space_id = ${spaceId}`;
    // A: 거래를 열고 관련 없는 레코드(공간)부터 써서 거래 번호를 먼저 받는다
    let commitA2!: () => void;
    const gate2 = new Promise<void>((res) => { commitA2 = res; });
    let step!: () => void;
    const firstWrite = new Promise<void>((res) => { step = res; });
    let qWrite!: () => void;
    const allowQ = new Promise<void>((res) => { qWrite = res; });
    // A가 Q의 변경(레코드 + 변경 기록)을 다 넣었다는 신호 — 고정 시간 기다림 대신(Master msg_129ddc795988)
    let qInserted!: () => void;
    const qDone = new Promise<void>((res) => { qInserted = res; });
    releaseA = () => { qWrite(); commitA2(); };
    let LA = 0;
    const txA = A.begin(async (tx) => {
      await tx`UPDATE records SET version = version + 1 WHERE tbl = 'space' AND id = ${spaceId}`; // 거래 번호 발급(변경 번호는 아직)
      step();
      await allowQ;
      LA = await change(tx, Q, '역순 A의 Q');
      qInserted();
      await gate2;
    });
    await firstWrite;
    const LB = await change(B, P, '역순 B의 P'); // B: 거래 번호는 A보다 뒤, 변경 번호는 A보다 앞, 먼저 커밋
    pages.runIdleSnapshotTick();
    expect(await latestSnapshotTitle(P)).toContain('역순 B의 P');
    qWrite();
    await qDone;
    expect(LA).toBeGreaterThan(LB);
    pages.runIdleSnapshotTick(); // A는 아직 커밋 전 — Q의 변경은 안 보임
    expect(await latestSnapshotTitle(Q)).not.toContain('역순 A의 Q');
    commitA2();
    await txA;
    pages.runIdleSnapshotTick();
    expect(await latestSnapshotTitle(Q)).toContain('역순 A의 Q');
    expect(await latestSnapshotTitle(P)).toContain('역순 B의 P');
  }, 120_000);
});
