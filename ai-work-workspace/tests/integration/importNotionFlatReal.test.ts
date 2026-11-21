// 선택 실행 진단: 실제 노션 ExportBlock ZIP을 로컬 전용 DB로 가져와 모양을 숫자로 본다(WS-NOTION-FLAT-EXPORT-IMPORT).
// NOTION_FLAT_REAL_ZIP=<ZIP 경로>일 때만 돈다. 회원 자료 내용은 출력하지 않고 개수·제목 구조만 출력한다.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { setupLocalDb } from '../setup-local-db.mjs';

const ZIP = process.env.NOTION_FLAT_REAL_ZIP;

describe.runIf(!!ZIP)('실제 노션 한 층짜리 내보내기(진단)', () => {
  let body: any;
  beforeAll(async () => {
    process.env.AWW_DATABASE_URL = await setupLocalDb({ reset: true });
    const runtime = await import('../../src/server/runtime');
    const db = await import('../../src/litpage/server/db.ts');
    const files = await import('../../src/litpage/server/content/files.ts');
    const u = { id: '66666666-6666-4666-8666-666666666666', email: 'flat-real@example.com', name: '진단' };
    await runtime.runRpc('loadAccountData', {}, u);
    const s = await runtime.runRpc('createWorkspace', { name: '진단' }, u);
    const spaceId = (s.body as any).spaceId ?? (s.body as any).space?.id ?? (s.body as any).id;
    const up = db.withRequestCache(() => files.storeFile('real.zip', readFileSync(ZIP!), u.id, spaceId, 'application/zip'));
    const r = await runtime.runRpc('importFiles', { spaceId, parent: { kind: 'private' }, files: [{ name: 'real.zip', url: up.url }] }, u);
    if (r.status !== 200) console.log('[진단] 실패', r.status, (r.body as any)?.message);
    expect(r.status).toBe(200);
    body = r.body;
    if (body.partial || body.pending) {
      // 응답이 크면 나머지 레코드는 DB에서 읽는다
      const blocks = db.withRequestCache(() => db.db.prepare("SELECT id, data FROM records WHERE tbl = 'block' AND space_id = ?").all(spaceId) as { id: string; data: string }[]);
      const cols = db.withRequestCache(() => db.db.prepare("SELECT id, data FROM records WHERE tbl = 'collection' AND space_id = ?").all(spaceId) as { id: string; data: string }[]);
      body = { ...body, recordMap: { block: Object.fromEntries(blocks.map((b) => [b.id, JSON.parse(b.data)])), collection: Object.fromEntries(cols.map((c) => [c.id, JSON.parse(c.data)])) } };
    }
  }, 600_000);

  it('구조 요약', () => {
    const val = (v: any) => v?.value?.value ?? v?.value ?? v;
    const blocks = Object.fromEntries(Object.entries(body.recordMap?.block ?? {}).map(([k, v]) => [k, val(v)])) as Record<string, any>;
    const cols = Object.fromEntries(Object.entries(body.recordMap?.collection ?? {}).map(([k, v]) => [k, val(v)])) as Record<string, any>;
    const plain = (rt: any) => (rt ?? []).map((d: any) => d[0]).join('');
    const rowsOf = (cid: string) => Object.values(blocks).filter((b: any) => b.parent_table === 'collection' && b.parent_id === cid);
    const outline: string[] = [];
    const walk = (id: string, depth: number) => {
      const b = blocks[id];
      if (!b || depth > 3) return;
      if (b.type === 'file') outline.push(`${'  '.repeat(depth)}첨부 파일 ${plain(b.properties?.title)}`);
      if (b.type === 'text' && /^📎/.test(plain(b.properties?.title))) outline.push(`${'  '.repeat(depth)}첨부 안내 ${plain(b.properties?.title)}`);
      if (b.type === 'page') outline.push(`${'  '.repeat(depth)}page ${plain(b.properties?.title)} (블록 ${b.content?.length ?? 0})`);
      if (b.collection_id) {
        const c = cols[b.collection_id];
        const rows = rowsOf(b.collection_id);
        const withBody = rows.filter((r: any) => r.content?.length).length;
        const types = Object.values(c?.schema ?? {}).map((p: any) => `${p.name}:${p.type}`).join(', ');
        outline.push(`${'  '.repeat(depth)}표 ${plain(c?.name)} — 행 ${rows.length}, 본문 있는 행 ${withBody} [${types}]`);
        // 날짜 칸 값 모양(시각·기간 끝 보존 여부) — 종류별 개수만
        const dateIds = Object.entries(c?.schema ?? {}).filter(([, p]: [string, any]) => p.type === 'date').map(([pid]) => pid);
        const kinds = new Map<string, number>();
        for (const r of rows as any[]) for (const pid of dateIds) {
          const k = /"type":"(\w+)"/.exec(JSON.stringify(r.properties?.[pid] ?? ''))?.[1] ?? (r.properties?.[pid] ? '기타' : '비어 있음');
          kinds.set(k, (kinds.get(k) ?? 0) + 1);
        }
        if (dateIds.length) outline.push(`${'  '.repeat(depth)}  날짜 값: ${[...kinds].map(([k, n]) => `${k} ${n}`).join(', ')}`);
        return;
      }
      for (const c of b.content ?? []) walk(c, depth + 1);
    };
    for (const id of body.pageIds ?? []) walk(id, 0);
    console.log(`[진단] 맨 위 ${body.pageIds?.length}개, pages ${body.pages}, databases ${body.databases}\n${outline.join('\n')}`);
    expect(body.pageIds?.length).toBeGreaterThan(0);
  });
});
