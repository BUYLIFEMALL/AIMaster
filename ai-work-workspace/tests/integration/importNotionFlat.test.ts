// 한 층짜리 노션 내보내기(ExportBlock, 폴더 없이 모든 파일이 맨 위) 가져오기 — WS-NOTION-FLAT-EXPORT-IMPORT.
// 주인님 지시(2026-11-22): 「원래 노션에서 보여지던 그대로 다시 가져왔을 때 구현되어야 돼」.
// 노션에서 보이던 모양: 맨 위 페이지 → 링크 자리에 하위 페이지·표 → 표의 각 행 안에 그 행 문서 본문.
// 로컬 Postgres 전용 fixture(AWW_LOCAL_ADMIN_URL·AWW_LOCAL_APP_URL)로만 실행한다.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { setupLocalDb } from '../setup-local-db.mjs';

// 표 열 id(shortPropId)는 무작위 4글자 — 숫자뿐인 id(「9000」)가 나오는 경우를 재현하려고 시험에서만 정해진 id를 앞에 줄 세운다(비어 있으면 원래 함수)
const propIds = vi.hoisted(() => ({ queue: [] as string[] }));
vi.mock('../../src/litpage/server/content/spec.ts', async (orig) => {
  const m = await orig<typeof import('../../src/litpage/server/content/spec.ts')>();
  return { ...m, shortPropId: () => propIds.queue.shift() ?? m.shortPropId() };
});

process.env.AWW_DATABASE_URL = await setupLocalDb({ reset: true });

let runtime: typeof import('../../src/server/runtime');
let db: typeof import('../../src/litpage/server/db.ts');
let files: typeof import('../../src/litpage/server/content/files.ts');
let zip: typeof import('../../src/litpage/server/content/zip.ts');

const kim = { id: '77777777-7777-4777-8777-777777777777', email: 'flat-kim@example.com', name: '김' };
let spaceId = '';

beforeAll(async () => {
  runtime = await import('../../src/server/runtime');
  db = await import('../../src/litpage/server/db.ts');
  files = await import('../../src/litpage/server/content/files.ts');
  zip = await import('../../src/litpage/server/content/zip.ts');
  await runtime.runRpc('loadAccountData', {}, kim);
  const r = await runtime.runRpc('createWorkspace', { name: '노션 평면 시험' }, kim);
  expect(r.status).toBe(200);
  spaceId = (r.body as any).spaceId ?? (r.body as any).space?.id ?? (r.body as any).id;
  expect(spaceId).toBeTruthy();
});

const id = (n: number) => String(n).padStart(2, '0').repeat(16);
const enc = (s: string) => encodeURIComponent(s);
type E = { name: string; data: string | Buffer };

const ROOT = `🎓Academy ${id(1)}.md`;
const SCHED = `🎓드림팀 강의 행사일정 ${id(2)}.md`;
const CSV = `🎓드림팀 강의 행사일정 ${id(3)}.csv`;
const CSV_ALL = `🎓드림팀 강의 행사일정 ${id(3)}_all.csv`;
const DBCSV = `🎓일정(DB) ${id(4)}.csv`;
const PCT = `${enc('발주 목록')}.csv`; // 노션 첨부처럼 이름 자체가 퍼센트 인코딩된 파일
// 같은 행을 보여 주는 다른 보기 표(_all 없음) — 이름 순서상 원래 표보다 앞
const VIEW = `가보기 ${id(12)}.csv`;
const ATT = enc('견적서.pdf');
const BIG = enc('큰 자료.docx');
const PDF = Buffer.from('%PDF-1.4\n% 견적서 원본\n%%EOF\n');

/** ExportBlock 모양 표본(모두 맨 위, 이름 끝에 노션 id) */
const flatExport = (): E[] => [
  {
    name: ROOT,
    data: [
      '# 🎓Academy', '', '# 바이라이프', '',
      `[**🎓드림팀** 강의|행사일정](${enc(SCHED)})`, '',
      `[🎓일정(DB)](${enc(DBCSV)})`, '',
      '---', '', '# 상품정보', '',
      `[발주 목록.csv](${enc(PCT)})`, '',
      `[가보기](${enc(VIEW)})`, '',
      // 노션 첨부: 파일 이름 자체가 퍼센트 인코딩, 링크 주소는 한 번 더 인코딩
      `[견적서.pdf](${enc(ATT)})`, '',
      `[큰 자료.docx](${enc(BIG)})`, '',
    ].join('\n'),
  },
  { name: SCHED, data: `# 🎓드림팀 강의|행사일정\n\n[🎓드림팀 강의|행사일정](${enc(CSV)})\n` },
  // 보기 기준 파일은 일부 행만, _all 파일이 전체 행
  { name: CSV, data: '﻿속성,날짜,완료\n특강A,2025년 5월 1일,No\n' },
  { name: CSV_ALL, data: '﻿속성,날짜,완료,분류\n특강A,2025년 5월 1일,No,"온라인, 특강"\n(휴강),2025년 5월 30일,No,\n(휴강),2025년 6월 6일,No,온라인\n짝없음,2025년 7월 1일 오후 7:30 (GMT+9),No,"특강, 블로그"\n,2025년 9월 1일,No,\n' },
  { name: VIEW, data: '속성,날짜,완료\n특강A,2025년 5월 1일,No\n(휴강),2025년 5월 30일,No\n,2025년 9월 1일,No\n' },
  { name: `제목 없음 ${id(13)}.md`, data: '# 제목 없음\n\n날짜: 2025년 9월 1일\n완료: No\n\n빈 제목 행 본문\n' },
  { name: DBCSV, data: '이름,메모,기간\n준비물,노트북,2025년 10월 1일 → 2025년 10월 3일\n' },
  { name: ATT, data: PDF },
  // 어느 요금제든 첨부 한도(최대 50MB)를 넘는 첨부
  { name: BIG, data: Buffer.alloc(51 * 1024 * 1024, 0x41) },
  { name: PCT, data: '품목,수량\n사과,3\n' },
  { name: `특강A ${id(6)}.md`, data: '# 특강A\n\n날짜: 2025년 5월 1일\n완료: No\n\n특강 본문\n' },
  // 같은 제목 「(휴강)」 두 개 — 날짜로 갈린다(파일 이름 순서와 행 순서를 일부러 엇갈리게)
  { name: `(휴강) ${id(7)}.md`, data: '# (휴강)\n\n날짜: 2025년 6월 6일\n완료: No\n\n6월 휴강 사유\n' },
  { name: `(휴강) ${id(8)}.md`, data: '# (휴강)\n\n날짜: 2025년 5월 30일\n완료: No\n\n5월 휴강 사유\n' },
  // 표 행 제목과 같지만 어느 행과도 날짜가 맞지 않는 문서
  { name: `(휴강) ${id(9)}.md`, data: '# (휴강)\n\n날짜: 2025년 8월 8일\n완료: No\n\n어긋난 휴강\n' },
  { name: `준비물 ${id(10)}.md`, data: '# 준비물\n\n메모: 노트북\n\n충전기도 챙기기\n' },
  { name: `Loose ${id(11)}.md`, data: '# Loose\n\n따로 있는 문서\n' },
];

const importZip = async (entries: E[]) => {
  const data = zip.writeZip(entries);
  const up = db.withRequestCache(() => files.storeFile('flat.zip', data, kim.id, spaceId, 'application/zip'));
  return runtime.runRpc('importFiles', { spaceId, parent: { kind: 'private' }, files: [{ name: 'flat.zip', url: up.url }] }, kim);
};

type N = { type: string; title?: string; text?: string; collection?: { name: string; types: Record<string, string>; rows: { title: string; props: Record<string, string>; body: string[] }[] }; children?: N[] };

function treeOf(body: any): N[] {
  const table = (t: string) => Object.fromEntries(Object.entries(body.recordMap?.[t] ?? {}).map(([k, v]: [string, any]) => [k, v?.value?.value ?? v?.value ?? v]));
  const blocks = table('block') as Record<string, any>;
  const cols = table('collection') as Record<string, any>;
  const plain = (rt: any) => (rt ?? []).map((d: any) => d[0]).join('');
  const node = (bid: string): N => {
    const b = blocks[bid];
    const out: N = { type: b?.type ?? 'missing' };
    if (b?.type === 'page') out.title = plain(b.properties?.title);
    else if (b?.properties?.title) out.text = plain(b.properties.title);
    if (b?.collection_id) {
      const c = cols[b.collection_id];
      const names = Object.fromEntries(Object.entries(c?.schema ?? {}).map(([pid, p]: [string, any]) => [pid, p.name]));
      const rows = Object.values(blocks).filter((r: any) => r.parent_table === 'collection' && r.parent_id === b.collection_id);
      out.collection = {
        name: plain(c?.name),
        types: Object.fromEntries(Object.values(c?.schema ?? {}).map((p: any) => [p.name, p.type])),
        rows: rows.map((r: any) => ({
          title: plain(r.properties?.title),
          props: Object.fromEntries(Object.entries(r.properties ?? {}).filter(([pid]) => pid !== 'title').map(([pid, v]) => [names[pid], JSON.stringify(v)])),
          body: (r.content ?? []).map((cid: string) => plain(blocks[cid]?.properties?.title)),
        })),
      };
    }
    if (b?.content?.length && b.type !== 'collection_view_page') out.children = b.content.map(node);
    return out;
  };
  return (body.pageIds as string[]).map(node);
}

const find = (nodes: N[], pred: (n: N) => boolean): N | undefined => {
  for (const n of nodes) {
    if (pred(n)) return n;
    const hit = find(n.children ?? [], pred);
    if (hit) return hit;
  }
  return undefined;
};

describe('한 층짜리 노션 내보내기 → 노션에서 보이던 모양', () => {
  let roots: N[] = [];
  beforeAll(async () => {
    const r = await importZip(flatExport());
    expect(r.status).toBe(200);
    roots = treeOf(r.body);
  });

  it('맨 위에는 노션의 맨 위 페이지·따로 있는 문서·짝을 못 찾은 문서 묶음만', () => {
    expect(roots.map((n) => n.title ?? n.collection?.name).sort()).toEqual(['Loose', '짝을 못 찾은 문서', '🎓Academy'].sort());
    // 행 문서가 맨 위에 낱개 페이지로 나오지 않는다
    expect(roots.some((n) => n.title === '(휴강)' || n.title === '특강A')).toBe(false);
  });

  it('맨 위 페이지 안에 링크 자리 순서대로 하위 페이지·표가 들어간다', () => {
    const root = roots.find((n) => n.title === '🎓Academy')!;
    const kinds = (root.children ?? []).map((c) => c.type === 'page' ? `page:${c.title}` : c.collection ? `db:${c.collection.name}` : c.type);
    expect(kinds).toEqual(['header', 'page:🎓드림팀 강의|행사일정', 'db:🎓일정(DB)', 'divider', 'header', 'db:발주 목록', 'db:가보기', 'file', 'text']);
  });

  it('하위 페이지 안의 표는 전체 행(_all) + 링크 글자 제목, 행마다 그 행 문서 본문', () => {
    const sched = find(roots, (n) => n.title === '🎓드림팀 강의|행사일정')!;
    const table = sched.children!.find((c) => c.collection)!.collection!;
    expect(table.name).toBe('🎓드림팀 강의|행사일정');
    const rows = table.rows.map((r) => `${r.title}|${r.props['날짜']}|${r.body.join('/')}`).sort();
    expect(rows).toHaveLength(5);
    expect(rows.find((x) => x.startsWith('특강A'))).toMatch(/\|특강 본문$/);
    expect(rows.filter((x) => x.startsWith('(휴강)')).map((x) => x.replace(/\|.*\|/, '|'))).toEqual(['(휴강)|5월 휴강 사유', '(휴강)|6월 휴강 사유'].sort());
    // 5월 30일 행에는 5월 문서, 6월 6일 행에는 6월 문서
    for (const r of table.rows.filter((x) => x.title === '(휴강)')) {
      const may30 = /2025-05-30|5월 30일/.test(r.props['날짜']);
      expect(r.body.join('')).toBe(may30 ? '5월 휴강 사유' : '6월 휴강 사유');
    }
    // 속성 줄(「날짜: …」)은 본문으로 들어오지 않는다
    expect(table.rows.flatMap((r) => r.body).some((t) => /^(날짜|완료):/.test(t))).toBe(false);
    expect(table.rows.find((r) => r.title === '짝없음')!.body).toEqual([]);
  });

  it('노션 표 속성 모양: 한국어 날짜는 날짜 칸, 쉼표로 나눈 값은 다중 선택', () => {
    const sched = find(roots, (n) => n.title === '🎓드림팀 강의|행사일정')!;
    const table = sched.children!.find((c) => c.collection)!.collection!;
    expect(table.types).toMatchObject({ 속성: 'title', 날짜: 'date', 완료: 'checkbox', 분류: 'multi_select' });
    const may1 = table.rows.find((r) => r.title === '특강A')!;
    expect(may1.props['날짜']).toContain('2025-05-01');
    expect(may1.props['분류']).toMatch(/온라인/);
    expect(may1.props['분류']).toMatch(/특강/);
    // 시각이 붙은 날짜는 시각까지(노션 표기 「오후 7:30」 → 19:30, 벽시계 그대로)
    const timed = table.rows.find((r) => r.title === '짝없음')!.props['날짜'];
    expect(timed).toContain('2025-07-01');
    expect(timed).toContain('19:30');
    expect(timed).toContain('datetime');
    // 기간 날짜는 끝 날짜까지
    const span = find(roots, (n) => n.collection?.name === '🎓일정(DB)')!.collection!.rows[0].props['기간'];
    expect(span).toContain('2025-10-01');
    expect(span).toContain('2025-10-03');
    expect(span).toContain('daterange');
  });

  it('노션 첨부는 원본 파일 첨부로 그 자리에(이름은 노션에 보이던 그대로), 한도를 넘으면 안내만', async () => {
    const root = roots.find((n) => n.title === '🎓Academy')!;
    const file = root.children!.find((c) => c.type === 'file')!;
    expect(file.text).toBe('견적서.pdf');
    const note = root.children!.find((c) => c.type === 'text' && /큰 자료\.docx/.test(c.text ?? ''))!;
    expect(note.text).toMatch(/원본이 커서\(51MB\).*첨부 한도 (5|20|50)MB/);
    // 원본 바이트 그대로 보관(같은 크기의 PDF 파일 한 개), 큰 첨부는 보관하지 않음
    const rows = db.withRequestCache(() => db.db.prepare('SELECT name, size FROM files WHERE user_id = ? AND name IN (?, ?)').all(kim.id, '견적서.pdf', '큰 자료.docx') as { name: string; size: number }[]);
    expect(rows).toEqual([{ name: '견적서.pdf', size: PDF.length }]);
  });

  it('제목이 빈 행은 「제목 없음」 문서와 짝지어지고 맨 위로 나오지 않는다', () => {
    const sched = find(roots, (n) => n.title === '🎓드림팀 강의|행사일정')!;
    const table = sched.children!.find((c) => c.collection)!.collection!;
    expect(table.rows.find((r) => r.title === '')!.body).toEqual(['빈 제목 행 본문']);
    expect(roots.some((n) => n.title === '제목 없음')).toBe(false);
  });

  it('다른 보기 표가 이름 순서상 앞이어도 행 문서는 원래 표(_all)에 붙는다', () => {
    const view = find(roots, (n) => n.collection?.name === '가보기')!.collection!;
    expect(view.rows).toHaveLength(3);
    expect(view.rows.every((r) => r.body.length === 0)).toBe(true);
  });

  it('맨 위 페이지가 링크한 다른 표에도 행 문서가 붙는다', () => {
    const dbt = find(roots, (n) => n.collection?.name === '🎓일정(DB)')!.collection!;
    expect(dbt.rows.map((r) => `${r.title}|${r.body.join('/')}`)).toEqual(['준비물|충전기도 챙기기']);
  });

  it('퍼센트 인코딩된 파일 이름은 풀어서 보인다', () => {
    expect(find(roots, (n) => n.collection?.name === '발주 목록')).toBeTruthy();
    expect(JSON.stringify(roots)).not.toMatch(/%EB/);
  });

  it('어느 행과도 속성이 맞지 않는 문서는 「짝을 못 찾은 문서」 안에 본문 그대로', () => {
    const box = roots.find((n) => n.title === '짝을 못 찾은 문서')!;
    expect(box.children!.map((c) => c.title)).toEqual(['(휴강)']);
    expect(JSON.stringify(box.children![0].children)).toContain('어긋난 휴강');
  });
});

describe('검수 P2 보완(WS-NOTION-FLAT-EXPORT-IMPORT)', () => {
  const fileRows = (name: string) => db.withRequestCache(() => (db.db.prepare('SELECT count(*) AS n FROM files WHERE user_id = ? AND name = ?').get(kim.id, name) as { n: number | string }).n);

  it('같은 첨부를 여러 곳에서 링크해도 링크 주소는 실제로 만들어진 첨부 블록을 가리킨다', async () => {
    const A = enc('반복 자료.pdf');
    const r = await importZip([
      { name: `첨부 둘 ${id(30)}.md`, data: `# 첨부 둘\n\n[반복 자료.pdf](${enc(A)})\n\n본문에서 다시 [반복 자료.pdf](${enc(A)}) 보기\n\n[반복 자료.pdf](${enc(A)})\n` },
      { name: `다른 쪽 ${id(31)}.md`, data: `# 다른 쪽\n\n[반복 자료.pdf](${enc(A)})\n` },
      { name: A, data: PDF },
    ]);
    expect(r.status).toBe(200);
    const blocks = Object.fromEntries(Object.entries((r.body as any).recordMap?.block ?? {}).map(([k, v]: [string, any]) => [k, v?.value?.value ?? v?.value ?? v])) as Record<string, any>;
    const byCompact = new Map(Object.keys(blocks).map((k) => [k.replace(/-/g, ''), blocks[k]]));
    const files = Object.values(blocks).filter((b) => b.type === 'file');
    expect(files).toHaveLength(1);
    const hrefs = [...JSON.stringify(Object.values(blocks).map((b) => b.properties?.title ?? null)).matchAll(/\["a","\/([0-9a-f]{32})"\]/g)].map((m) => m[1]);
    // 두 번째부터의 링크(문장 속·다른 페이지)는 /<id> 링크로 남는다 — 모두 가져온 결과 안에 실제로 있는 첨부 블록
    expect(hrefs.length).toBeGreaterThanOrEqual(2);
    for (const h of hrefs) expect(byCompact.get(h)?.type).toBe('file');
  });

  it('첨부를 저장한 뒤 다른 파일 오류로 가져오기가 거절되면 저장한 첨부 파일 행이 남지 않는다', async () => {
    const A = enc('고아검사 앞단계.pdf');
    const z = zip.writeZip([
      { name: `거절 ${id(32)}.md`, data: `# 거절\n\n[고아검사 앞단계.pdf](${enc(A)})\n` },
      { name: `거절 짝 ${id(33)}.md`, data: '# 거절 짝\n\n본문\n' },
      { name: A, data: PDF },
    ]);
    const up = db.withRequestCache(() => files.storeFile('reject.zip', z, kim.id, spaceId, 'application/zip'));
    const bad = db.withRequestCache(() => files.storeFile('run.exe', Buffer.from('MZ'), kim.id, spaceId, 'application/octet-stream'));
    const r = await runtime.runRpc('importFiles', { spaceId, parent: { kind: 'private' }, files: [{ name: 'reject.zip', url: up.url }, { name: 'run.exe', url: bad.url }] }, kim);
    expect(r.status).toBe(400);
    expect(Number(fileRows('고아검사 앞단계.pdf'))).toBe(0);
  });

  it('첨부를 저장한 뒤 트랜잭션 단계(블록 수 초과)에서 거절돼도 저장한 첨부 파일 행이 남지 않는다', async () => {
    const A = enc('고아검사 저장단계.pdf');
    const r = await importZip([
      { name: `큰 문서 ${id(34)}.md`, data: `# 큰 문서\n\n[고아검사 저장단계.pdf](${enc(A)})\n\n${'줄\n\n'.repeat(20_050)}` },
      { name: `큰 문서 짝 ${id(35)}.md`, data: '# 큰 문서 짝\n\n본문\n' },
      { name: A, data: PDF },
    ]);
    expect(r.status).toBe(413);
    expect(Number(fileRows('고아검사 저장단계.pdf'))).toBe(0);
  });

  it('열 id가 숫자뿐이어도 날짜·기간 값은 제 열에 시각·끝까지 들어간다', async () => {
    // 시작 열 → 「9000」, 기간 열 → 「1000」: Object.keys는 「1000」을 앞으로 정렬한다(예전 방식이면 기간 열이 이름 칸을 읽어 끝 날짜를 잃음)
    propIds.queue.push('9000', '1000');
    const r = await importZip([
      { name: `숫자열 ${id(36)}.md`, data: `# 숫자열\n\n[숫자 일정](${enc(`숫자 일정 ${id(37)}.csv`)})\n` },
      { name: `숫자 일정 ${id(37)}.csv`, data: '이름,시작,기간\n가,2025년 7월 1일 오후 7:30 (GMT+9),2025년 10월 1일 → 2025년 10월 3일\n' },
    ]);
    expect(r.status).toBe(200);
    expect(propIds.queue).toEqual([]);
    const t = find(treeOf(r.body), (n) => n.collection?.name === '숫자 일정')!.collection!;
    expect(t.types).toEqual({ 이름: 'title', 시작: 'date', 기간: 'date' });
    const row = t.rows[0];
    expect(row.props['시작']).toContain('2025-07-01');
    expect(row.props['시작']).toContain('19:30');
    expect(row.props['기간']).toContain('2025-10-03');
    expect(row.props['기간']).toContain('daterange');
    expect(JSON.stringify(t)).not.toMatch(/[]/);
  });
});

describe('판정 경계', () => {
  it('노션 id가 없는 한 층 ZIP은 예전 방식(링크된 표를 페이지 안으로 끌어오지 않음)', async () => {
    const r = await importZip([
      { name: 'Notes.md', data: '# Notes\n\n[표](Tasks.csv)\n' },
      { name: 'Tasks.csv', data: 'Name,Due\nAlpha,2026-01-02\n' },
    ]);
    expect(r.status).toBe(200);
    const roots = treeOf(r.body);
    expect(roots.map((n) => n.title ?? n.collection?.name).sort()).toEqual(['Notes', 'Tasks']);
  });

  it('주소에 괄호가 든 한 줄 링크도 하위 표로 들어간다(폴더형에서도 링크로 인식)', async () => {
    const H = id(20);
    const r = await importZip([
      { name: `Top ${H}.md`, data: `# Top\n\n[일정(DB)](${enc(`Top ${H}`)}/${enc(`일정(DB) ${id(21)}.csv`)})\n` },
      { name: `Top ${H}/일정(DB) ${id(21)}.csv`, data: '이름\n가\n' },
    ]);
    expect(r.status).toBe(200);
    const roots = treeOf(r.body);
    expect(roots).toHaveLength(1);
    expect(roots[0].children?.[0]?.collection?.name).toBe('일정(DB)');
  });
});

describe('가져오지 못한 첨부는 그 자리에 안내(2026-11-23 주인님 「진행해」)', () => {
  const texts = (body: any) => Object.values(body.recordMap?.block ?? {}).map((v: any) => v?.value?.value ?? v?.value ?? v).map((b: any) => (b.properties?.title ?? []).map((d: any) => d[0]).join('')) as string[];
  /** 화면과 같은 순서: 브라우저 전처리(prepareLargeZip) → 글 묶음 올리기 → importFiles */
  const importLarge = async (entries: E[]) => {
    const { prepareLargeZip } = await import('../../src/litpage/web/features/import/largeZipImport.ts');
    let url = '';
    const p = await prepareLargeZip(new Blob([new Uint8Array(zip.writeZip(entries))]), 'large.zip', spaceId, {
      job: async () => { throw new Error('그림이 없으면 작업을 열지 않아야 한다'); },
      put: async () => false,
      uploadPages: async (b: Blob) => {
        const data = Buffer.from(await b.arrayBuffer());
        url = db.withRequestCache(() => files.storeFile('large.zip', data, kim.id, spaceId, 'application/zip')).url;
        return { url };
      },
    });
    return runtime.runRpc('importFiles', { spaceId, parent: { kind: 'private' }, files: [{ name: p.name, url, omitted: (p as any).omitted }] }, kim);
  };

  it('큰 ZIP: 브라우저가 뺀 50MB 초과 첨부는 링크 자리에 이름·크기·사유', async () => {
    const A = enc('추석 특판_2024_가격표.xlsx');
    const r = await importLarge([
      { name: `상품 ${id(40)}.md`, data: `# 상품\n\n앞 문단\n\n[추석 특판_2024_가격표.xlsx](${enc(A)})\n\n뒤 문단\n` },
      { name: `상품 짝 ${id(41)}.md`, data: '# 상품 짝\n\n본문\n' },
      { name: A, data: Buffer.alloc(51 * 1024 * 1024, 0x42) },
    ]);
    expect(r.status).toBe(200);
    const kids = find(treeOf(r.body), (n) => n.title === '상품')!.children!.map((c) => c.text ?? '');
    expect(kids[1]).toMatch(/^📎 추석 특판_2024_가격표\.xlsx — .*51MB.*노션에서 내려받아/);
    expect([kids[0], kids[2]]).toEqual(['앞 문단', '뒤 문단']);
  });

  it('큰 ZIP: 지원하지 않는 첨부도 크기와 함께, 어디서도 링크하지 않았으면 「가져오지 못한 파일」에', async () => {
    const r = await importLarge([
      { name: `지원 ${id(42)}.md`, data: `# 지원\n\n[옛 장부.xls](${enc(enc('옛 장부.xls'))})\n` },
      { name: `지원 짝 ${id(43)}.md`, data: '# 지원 짝\n\n본문\n' },
      { name: enc('옛 장부.xls'), data: Buffer.alloc(2048) },
      { name: enc('떠도는 영상.mp4'), data: Buffer.alloc(4096) },
    ]);
    expect(r.status).toBe(200);
    const roots = treeOf(r.body);
    expect(find(roots, (n) => n.title === '지원')!.children![0].text).toMatch(/^📎 옛 장부\.xls — .*2KB.*지원하지 않는 형식/);
    const box = roots.find((n) => n.title === '가져오지 못한 파일')!;
    expect(box.children!.map((c) => c.text)).toEqual([expect.stringMatching(/^📎 떠도는 영상\.mp4 — .*4KB/)]);
  });

  it('작은 ZIP: 한 줄·문장 속·목록·표·그림 문법·행 문서 어디에 있어도 안내', async () => {
    const n = (s: string) => `[${s}](${enc(enc(s))})`;
    const T = `자료표 ${id(46)}.csv`;
    const names = ['한 줄.hwp', '문장.pptx', '목록.xls', '칸.zip', '그림자리.mp4', '행.hwp'];
    const r = await importZip([
      {
        name: `여러 자리 ${id(44)}.md`,
        data: ['# 여러 자리', n(names[0]), `앞 ${n(names[1])} 뒤`, `- ${n(names[2])}`, `| 파일 |\n| --- |\n| ${n(names[3])} |`, `!${n(names[4])}`, `[자료표](${enc(T)})`].join('\n\n'),
      },
      { name: T, data: '이름,메모\n행하나,가\n' },
      { name: `행하나 ${id(45)}.md`, data: `# 행하나\n\n메모: 가\n\n${n(names[5])}\n` },
      ...names.map((s) => ({ name: enc(s), data: Buffer.alloc(10, 1) })),
    ]);
    expect(r.status).toBe(200);
    const all = JSON.stringify(Object.values((r.body as any).recordMap.block));
    for (const s of names) expect(all).toContain(`📎 ${s} — `);
    expect(texts(r.body)).not.toContain('가져오지 못한 파일');
  });

  it('한 층 ZIP에서 링크로 건 그림은 저장된 파일로 연결', async () => {
    const r = await importZip([
      { name: `그림 링크 ${id(47)}.md`, data: '# 그림 링크\n\n원본은 [사진](photo.png) 참고\n' },
      { name: `그림 링크 짝 ${id(48)}.md`, data: '# 그림 링크 짝\n\n본문\n' },
      { name: 'photo.png', data: Buffer.from([0x89, 0x50, 0x4e, 0x47]) },
    ]);
    expect(r.status).toBe(200);
    expect(JSON.stringify((r.body as any).recordMap.block)).toMatch(/\["a","\/files\/[^"]+photo\.png"\]/);
  });

  it('화면이 보낸 빠진 파일 목록은 믿지 않는다: 모양이 틀린 것·이미 들어 있는 파일은 무시, 개수 초과는 거절', async () => {
    const entries = [
      { name: `검증 ${id(49)}.md`, data: '# 검증\n\n본문\n' },
      { name: `검증 짝 ${id(50)}.md`, data: '# 검증 짝\n\n본문\n' },
    ];
    const send = (omitted: unknown) => {
      const up = db.withRequestCache(() => files.storeFile('m.zip', zip.writeZip(entries), kim.id, spaceId, 'application/zip'));
      return runtime.runRpc('importFiles', { spaceId, parent: { kind: 'private' }, files: [{ name: 'm.zip', url: up.url, omitted }] }, kim);
    };
    const ok = await send([null, 7, { name: 5 }, { name: entries[0].name, reason: 'too_large' }, { name: 'x.bin', reason: '__proto__', size: 'huge' }]);
    expect(ok.status).toBe(200);
    expect(texts(ok.body).filter((t) => t.startsWith('📎'))).toEqual([expect.stringMatching(/^📎 x\.bin — /)]);
    expect(JSON.stringify(ok.body)).not.toMatch(/NaN|\[object Object\]|huge/);
    expect((await send(Array.from({ length: 5001 }, (_, i) => ({ name: `f${i}.bin` })))).status).toBe(400);
  });

  it('노션 id 없는 ZIP은 예전 그대로(안내를 붙이지 않음)', async () => {
    const r = await importZip([{ name: 'Plain.md', data: '# Plain\n\n[a.hwp](a.hwp)\n' }, { name: 'a.hwp', data: 'x' }]);
    expect(r.status).toBe(200);
    expect(JSON.stringify((r.body as any).recordMap.block)).not.toContain('📎');
  });
});

describe('쉼표가 든 칸(2026-11-23 실제 ZIP 원본 대조에서 발견)', () => {
  it('천 단위 쉼표·괄호 속 쉼표는 쪼개지 않고, 노션 다중 선택(「, 」)만 나눈다', async () => {
    const T = `쉼표 ${id(61)}.csv`;
    const r = await importZip([
      { name: `쉼표 쪽 ${id(60)}.md`, data: `# 쉼표 쪽\n\n[쉼표](${enc(T)})\n` },
      {
        name: T,
        data: [
          '이름,가격,원화,소구점,태그,판매처,영문날짜',
          '가,"12,900","₩12,900","구성(사과,배)","빨강,파랑","쿠팡, 네이버","October 20, 2026"',
          '나,"9,900","₩9,900","구성(사과,배)","빨강,파랑","쿠팡, 네이버","October 20, 2026"',
          '다,900,"₩1,900",단품,노랑,쿠팡,"October 21, 2026"',
        ].join('\n'),
      },
    ]);
    expect(r.status).toBe(200);
    const t = find(treeOf(r.body), (n) => n.collection?.name === '쉼표')!.collection!;
    expect(t.types).toEqual({ 이름: 'title', 가격: 'number', 원화: 'text', 소구점: 'text', 태그: 'text', 판매처: 'multi_select', 영문날짜: 'date' });
    const row = t.rows.find((x) => x.title === '가')!.props;
    expect(row['가격']).toBe('[["12900"]]');
    expect(row['원화']).toBe('[["₩12,900"]]');
    expect(row['소구점']).toBe('[["구성(사과,배)"]]');
    expect(row['태그']).toBe('[["빨강,파랑"]]');
    expect(row['판매처']).toBe('[["쿠팡,네이버"]]');
    expect(row['영문날짜']).toContain('2026-10-20');
    expect(JSON.stringify((r.body as any).recordMap.collection)).toContain('"number_format":"number_with_commas"');
  });
});

describe('맥미니 CX-QA 재검수 반례(82b4e2c76 FAIL) — 원문으로 되돌릴 수 있을 때만 열 종류를 바꾼다', () => {
  const csvCell = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const val = (v: any) => v?.value?.value ?? v?.value ?? v;
  /** 표 하나를 가져와 칸마다 { 종류, 화면에 보일 글자, 저장 날짜 }로 */
  const importTable = async (rows: string[][]) => {
    const T = `보존 ${id(71)}.csv`;
    const r = await importZip([
      { name: `보존 쪽 ${id(70)}.md`, data: `# 보존 쪽\n\n[보존](${enc(T)})\n` },
      { name: T, data: rows.map((x) => x.map(csvCell).join(',')).join('\n') },
    ]);
    expect(r.status).toBe(200);
    const { formatNumber } = await import('../../src/litpage/shared/database/numbers.ts');
    const map = (r.body as any).recordMap;
    const col = Object.values(map.collection).map(val).find((c: any) => c.name?.[0]?.[0] === '보존') as any;
    const got = (Object.values(map.block).map(val) as any[]).filter((b) => b.parent_table === 'collection' && b.parent_id === col.id);
    const plain = (rt: any) => (rt ?? []).map((d: any) => d[0]).join('');
    const props = Object.entries(col.schema) as [string, any][];
    return {
      names: props.map(([, p]) => p.name as string),
      cell(title: string, name: string) {
        const [pid, p] = props.find(([, q]) => q.name === name)!;
        const v = got.find((b) => plain(b.properties?.title) === title)?.properties?.[pid];
        let shown = plain(v);
        if (p.type === 'number' && shown) shown = formatNumber(Number(shown), p.number_format);
        if (p.type === 'multi_select') shown = shown.split(',').join(', ');
        return { type: p.type as string, shown, date: p.type === 'date' ? v?.[0]?.[1]?.[0]?.[1] : undefined };
      },
    };
  };

  it('P2 괄호 안 「, 」 문장은 쪼개지 않는다', async () => {
    const t = await importTable([['Name', 'Description'], ['A', '권역(서울, 경기)'], ['B', '지역(인천, 경기)']]);
    expect(t.cell('A', 'Description')).toMatchObject({ type: 'text', shown: '권역(서울, 경기)' });
  });

  it('P2 정확히 담지 못하는 큰 수는 글자 그대로', async () => {
    const t = await importTable([['Name', 'Price', 'Plain'], ['A', '9,007,199,254,740,993', '9007199254740993']]);
    expect(t.cell('A', 'Price')).toMatchObject({ type: 'text', shown: '9,007,199,254,740,993' });
    expect(t.cell('A', 'Plain')).toMatchObject({ type: 'text', shown: '9007199254740993' });
  });

  it('P3 첫 열 이름은 표식처럼 생겨도 그대로', async () => {
    const t = await importTable([['이름1', '메모'], ['A', '가']]);
    expect(t.names).toContain('이름1');
  });

  it('한국어 날짜로 시작하는 제목·글자 칸을 날짜로 자르지 않는다', async () => {
    const title = '2025년 5월 30일 특강 안내';
    const t = await importTable([['이름', '일정'], [title, '2025년 5월 30일 오후 7:30'], ['B', '미정'], ['C', '2025년 6월 1일 예정 (변동 가능)']]);
    expect(t.cell(title, '이름').shown).toBe(title);
    expect(t.cell(title, '일정')).toMatchObject({ type: 'text', shown: '2025년 5월 30일 오후 7:30' });
    expect(t.cell('C', '일정').shown).toBe('2025년 6월 1일 예정 (변동 가능)');
  });

  it('노션 「년/월/일」 표기는 날짜 칸(시각·기간 끝까지)', async () => {
    const t = await importTable([['이름', '시작일', '기간'], ['A', '2025/07/15', '2025/07/15 10:00 → 2025/07/16 18:30'], ['B', '2025/08/01', '']]);
    expect(t.cell('A', '시작일')).toMatchObject({ type: 'date', date: { start_date: '2025-07-15' } });
    expect(t.cell('A', '기간')).toMatchObject({ type: 'date', date: { start_date: '2025-07-15', start_time: '10:00', end_date: '2025-07-16', end_time: '18:30' } });
  });

  it('머리글보다 긴 줄의 칸도 버리지 않는다', async () => {
    const t = await importTable([['이름', '메모'], ['A', '가', '넘친 값']]);
    expect(t.cell('A', 'Column 3').shown).toBe('넘친 값');
  });

  it('보존 속성: 까다로운 값을 어떻게 섞어도 화면 값이 원문과 같다', async () => {
    const pool = [
      '12,900', '900', '1000', '007', '01012345678', '12.50', '+5', '-0', '35%', '12.5%', '$1,200.00', '$5', '₩12,900', '1,2', '9,007,199,254,740,993', '0.0000000000001',
      'Yes', 'No', 'x', '✓', 'true', 'unchecked',
      '2026-10-20', '2025년 5월 30일', '2025년 2월 30일', '2025년 5월 30일 오후 7:30 (GMT+9)', '2025년 5월 30일 오후 7:30 (GMT-5)', '2025년 5월 30일 예정',
      '2025년 10월 1일 → 2025년 10월 3일', 'October 20, 2026', 'October 20, 2026 3:00 PM', 'Oct 20, 2026 3:00 PM', '10/20/2026', '2026/10/20 10:00',
      '빨강,파랑', '쿠팡, 네이버', '쿠팡', '네이버', '쿠팡, 쿠팡', '구성(사과, 배)', '경기)', '서울,  경기', 'https://example.com/a,b', 'a@example.com', '줄1\n줄2',
    ];
    let seed = 7;
    const next = () => (seed = (seed * 48271) % 2147483647);
    const same = pool.map((v) => [v, v, v, v]); // 값 하나뿐인 열: 종류가 바뀌는 길
    const pairs = pool.flatMap((v, i) => [[v, v, pool[(i + 1) % pool.length], v]]); // 이웃한 종류와 섞인 열
    const random = Array.from({ length: 160 }, () => Array.from({ length: 4 }, () => pool[next() % pool.length]));
    const cols = [...same, ...pairs, ...random];
    const t = await importTable([['이름', ...cols.map((_, i) => `열${i}`)], ...[0, 1, 2, 3].map((r) => [`행${r}`, ...cols.map((c) => c[r])])]);
    const { parseLectureDate } = await import('../../src/litpage/server/content/lectureImport/lectureDates.ts');
    const bad: string[] = [];
    cols.forEach((c, i) => c.forEach((raw, r) => {
      const { type, shown, date } = t.cell(`행${r}`, `열${i}`);
      let ok = shown === raw;
      if (type === 'checkbox') ok = (raw === 'Yes' || raw === 'No') && shown === raw;
      if (type === 'date') {
        const p = parseLectureDate(raw.replace(/(\d{4})\/(\d{1,2})\/(\d{1,2})/g, '$1-$2-$3'));
        ok = p.ok && [p.start, p.end].every((e) => !e?.zone || e.zone.offsetMinutes === 540)
          && date?.start_date === p.start.date && date?.start_time === p.start.time && date?.end_date === p.end?.date && date?.end_time === p.end?.time;
      }
      if (!ok) bad.push(`열${i} ${type}: ${JSON.stringify(raw)} → ${JSON.stringify(date ?? shown)}`);
    }));
    expect([...new Set(bad)].slice(0, 40)).toEqual([]);
  });

  const outline = (body: any) => JSON.stringify(treeOf(body));
  const importBoth = async (entries: E[]) => {
    const small = await importZip(entries);
    const { prepareLargeZip } = await import('../../src/litpage/web/features/import/largeZipImport.ts');
    let url = '';
    const p = await prepareLargeZip(new Blob([new Uint8Array(zip.writeZip(entries))]), 'flat.zip', spaceId, {
      job: async () => { throw new Error('그림이 없으면 작업을 열지 않아야 한다'); },
      put: async () => false,
      uploadPages: async (b: Blob) => {
        const data = Buffer.from(await b.arrayBuffer());
        url = db.withRequestCache(() => files.storeFile('flat.zip', data, kim.id, spaceId, 'application/zip')).url;
        return { url };
      },
    });
    const large = await runtime.runRpc('importFiles', { spaceId, parent: { kind: 'private' }, files: [{ name: 'flat.zip', url, omitted: p.omitted }] }, kim);
    expect([small.status, large.status]).toEqual([200, 200]);
    return [small.body, large.body];
  };

  it('경계: 하위 폴더의 미지원 파일이 있어도 작은/큰 ZIP의 분류가 같다', async () => {
    const [small, large] = await importBoth([
      { name: `경계 ${id(72)}.md`, data: `# 경계\n\n[다음](${enc(`경계 다음 ${id(73)}.md`)})\n` },
      { name: `경계 다음 ${id(73)}.md`, data: '# 경계 다음\n\n본문\n' },
      { name: 'assets/demo.bin', data: Buffer.alloc(10, 1) },
    ]);
    expect(outline(large)).toBe(outline(small));
  });

  it('경계: 공통 폴더 Export/가 있어도 작은/큰 ZIP 모두 링크 자리에 안내', async () => {
    const [small, large] = await importBoth([
      { name: `Export/공통 ${id(74)}.md`, data: '# 공통\n\n앞\n\n[demo.bin](demo.bin)\n' },
      { name: `Export/공통 짝 ${id(75)}.md`, data: '# 공통 짝\n\n본문\n' },
      { name: 'Export/demo.bin', data: Buffer.alloc(10, 1) },
    ]);
    expect(find(treeOf(large), (n) => n.title === '공통')!.children![1].text).toMatch(/^📎 demo\.bin — /);
    expect(outline(large)).toBe(outline(small));
  });

  it('경계: HTML 링크의 빠진 파일은 작은/큰 ZIP 모두 묶음 안내에 남는다', async () => {
    const [small, large] = await importBoth([
      { name: `웹 ${id(76)}.html`, data: '<h1>웹</h1><p><a href="doc.hwp">문서</a></p>' },
      { name: `웹 짝 ${id(77)}.md`, data: '# 웹 짝\n\n본문\n' },
      { name: 'doc.hwp', data: Buffer.alloc(10, 1) },
    ]);
    for (const body of [small, large]) {
      expect(JSON.stringify(treeOf(body).find((n) => n.title === '가져오지 못한 파일'))).toContain('📎 doc.hwp — ');
    }
  });

  it('P3 omitted의 사유·경로 길이가 잘못돼도 가져오기는 되고, 경로는 UTF-8 1024바이트까지', async () => {
    const up = db.withRequestCache(() => files.storeFile('m.zip', zip.writeZip([
      { name: `모양 ${id(78)}.md`, data: '# 모양\n\n본문\n' },
      { name: `모양 짝 ${id(79)}.md`, data: '# 모양 짝\n\n본문\n' },
    ]), kim.id, spaceId, 'application/zip'));
    const omitted = [{ name: 'obj.bin', reason: { toString: 1, valueOf: 1 } }, { name: `${'한'.repeat(400)}.bin`, reason: 'path' }];
    const r = await runtime.runRpc('importFiles', { spaceId, parent: { kind: 'private' }, files: [{ name: 'm.zip', url: up.url, omitted }] }, kim);
    expect(r.status).toBe(200);
    const notes = treeOf(r.body).find((n) => n.title === '가져오지 못한 파일')!.children!.map((c) => c.text!);
    expect(notes).toHaveLength(2);
    const long = notes.find((n) => n.includes('한한'))!;
    expect(Buffer.byteLength(long.match(/한+/)![0])).toBeLessThanOrEqual(1024);
  });
});

describe('맥미니 CX-QA 2차(b315a87d8 FAIL) — 화면이 보낸 목록은 안내 글에만 쓴다', () => {
  const val = (v: any) => v?.value?.value ?? v?.value ?? v;
  const send = async (entries: E[], omitted?: unknown) => {
    const up = db.withRequestCache(() => files.storeFile('v.zip', zip.writeZip(entries), kim.id, spaceId, 'application/zip'));
    const r = await runtime.runRpc('importFiles', { spaceId, parent: { kind: 'private' }, files: [{ name: 'v.zip', url: up.url, omitted }] }, kim);
    expect(r.status).toBe(200);
    return r.body as any;
  };
  const large = async (entries: E[]) => {
    const { prepareLargeZip } = await import('../../src/litpage/web/features/import/largeZipImport.ts');
    let bundle = Buffer.alloc(0);
    const p = await prepareLargeZip(new Blob([new Uint8Array(zip.writeZip(entries))]), 'v.zip', spaceId, {
      job: async () => { throw new Error('그림이 없으면 작업을 열지 않아야 한다'); },
      put: async () => false,
      uploadPages: async (b: Blob) => {
        bundle = Buffer.from(await b.arrayBuffer());
        return { url: 'unused' };
      },
    });
    const up = db.withRequestCache(() => files.storeFile('v.zip', bundle, kim.id, spaceId, 'application/zip'));
    const r = await runtime.runRpc('importFiles', { spaceId, parent: { kind: 'private' }, files: [{ name: 'v.zip', url: up.url, omitted: p.omitted }] }, kim);
    expect(r.status).toBe(200);
    return r.body as any;
  };
  /** 안내 묶음 페이지만 뺀 결과 모양 */
  const shape = (body: any) => JSON.stringify(treeOf(body).filter((n) => n.title !== '가져오지 못한 파일'));
  const html = (n: number, body = '') => ({ name: `웹문서 ${id(n)}.html`, data: `<h1>웹문서 ${n}</h1><p>${body}본문</p>` });

  const cases: [string, E[]][] = [
    ['한 층(HTML 2 + PDF)', [html(81), html(82), { name: 'File.pdf', data: PDF }]],
    ['공통 폴더', [{ ...html(83), name: `Export/웹문서 ${id(83)}.html` }, { ...html(84), name: `Export/웹문서 ${id(84)}.html` }, { name: 'Export/File.pdf', data: PDF }]],
    ['일반(id 없음)', [{ name: 'A.md', data: '# A\n\n본문\n' }, { name: 'B.md', data: '# B\n\n본문\n' }]],
  ];
  it.each(cases)('P2 %s: 목록에 무엇을 넣어도 변환 결과가 같다', async (_label, entries) => {
    const base = shape(await send(entries));
    for (const name of ['fake/missing.bin', 'missing.bin', 'Export/x/y.bin', 'other/fake.png', 'fake/page.md']) {
      expect(shape(await send(entries, [{ name, reason: 'unsupported' }]))).toBe(base);
    }
  });

  it('P2 실제 폴더 속 미지원 파일: 작은/큰 ZIP 모두 첨부 보존 + 그 자리 안내', async () => {
    const entries = [
      { name: `폴더첨부 ${id(85)}.md`, data: `# 폴더첨부\n\n[demo.bin](assets/demo.bin)\n\n[File.pdf](File.pdf)\n` },
      { name: `폴더첨부 짝 ${id(86)}.md`, data: '# 폴더첨부 짝\n\n본문\n' },
      { name: 'assets/demo.bin', data: Buffer.alloc(10, 1) },
      { name: 'File.pdf', data: PDF },
    ];
    for (const body of [await send(entries), await large(entries)]) {
      const kids = find(treeOf(body), (n) => n.title === '폴더첨부')!.children!;
      expect(kids[0].text).toMatch(/^📎 demo\.bin — /);
      expect(kids[1].type).toBe('file');
    }
  });

  it('P2 공통 폴더 밖에 미지원 파일이 끼어도 작은/큰 ZIP이 같다', async () => {
    const entries = [
      { name: `Export/끼임 ${id(87)}.md`, data: '# 끼임\n\n본문\n' },
      { name: `Export/끼임 짝 ${id(88)}.md`, data: '# 끼임 짝\n\n본문\n' },
      { name: 'readme.bin', data: Buffer.alloc(10, 1) },
    ];
    const [s, l] = [await send(entries), await large(entries)];
    expect(JSON.stringify(treeOf(l))).toBe(JSON.stringify(treeOf(s)));
    expect(JSON.stringify(treeOf(s))).toContain('📎 readme.bin — ');
  });

  it('그림이 폴더에 든 일반 내보내기는 예전 경로 그대로', async () => {
    const body = await send([html(89), html(90), { name: 'assets/photo.png', data: Buffer.from([0x89, 0x50]) }, { name: 'note.bin', data: 'x' }]);
    expect(JSON.stringify(treeOf(body))).not.toContain('📎');
  });

  it('P3 시각에 붙은 (GMT+9)는 시간대로 남고, 벽시계 시각은 그대로', async () => {
    const T = `시간대 ${id(92)}.csv`;
    const body = await send([
      { name: `시간대 쪽 ${id(91)}.md`, data: `# 시간대 쪽\n\n[시간대](${enc(T)})\n` },
      { name: T, data: '이름,표기,표기없음,하루\n가,2025-07-15 10:00 (GMT+9),2025-07-15 10:00,2025-07-15 (GMT+9)\n' },
    ]);
    const col = Object.values(body.recordMap.collection).map(val).find((c: any) => c.name?.[0]?.[0] === '시간대') as any;
    const row = (Object.values(body.recordMap.block).map(val) as any[]).find((b) => b.parent_table === 'collection' && b.parent_id === col.id);
    const at = (name: string) => row.properties[Object.entries(col.schema).find(([, p]: [string, any]) => p.name === name)![0]];
    expect(at('표기')[0][1][0][1]).toEqual({ type: 'datetime', start_date: '2025-07-15', start_time: '10:00', time_zone: 'Asia/Seoul' });
    expect(at('표기없음')[0][1][0][1]).toEqual({ type: 'datetime', start_date: '2025-07-15', start_time: '10:00' });
    expect(at('하루')).toEqual([['2025-07-15 (GMT+9)']]); // 시각 없는 날짜에는 시간대를 담을 수 없어 글자 그대로
  });
});

describe('맥미니 CX-QA 3차(a7c4be7cb FAIL P3) — 빠진 파일마다 안내 하나', () => {
  it('P3 공통 폴더 안팎에 같은 이름: 안내 2건(크기도 각각)', async () => {
    const { prepareLargeZip } = await import('../../src/litpage/web/features/import/largeZipImport.ts');
    const { reset } = await import('../../src/litpage/server/ratelimit.ts');
    reset(`import:${kim.id}`);
    const entries = [
      { name: `Export/같은 이름 ${id(93)}.md`, data: '# 같은 이름\n\n[안쪽](asset.bin)\n' },
      { name: `Export/같은 이름 짝 ${id(94)}.md`, data: '# 같은 이름 짝\n\n본문\n' },
      { name: 'Export/asset.bin', data: Buffer.alloc(3 * 1024) },
      { name: 'asset.bin', data: Buffer.alloc(9 * 1024) },
    ];
    const small = await importZip(entries);
    let url = '';
    const p = await prepareLargeZip(new Blob([new Uint8Array(zip.writeZip(entries))]), 'flat.zip', spaceId, {
      job: async () => { throw new Error('그림이 없으면 작업을 열지 않아야 한다'); },
      put: async () => false,
      uploadPages: async (b: Blob) => {
        const data = Buffer.from(await b.arrayBuffer());
        url = db.withRequestCache(() => files.storeFile('flat.zip', data, kim.id, spaceId, 'application/zip')).url;
        return { url };
      },
    });
    const large = await runtime.runRpc('importFiles', { spaceId, parent: { kind: 'private' }, files: [{ name: 'flat.zip', url, omitted: p.omitted }] }, kim);
    for (const r of [small, large]) {
      expect(r.status).toBe(200);
      const roots = treeOf(r.body);
      // 안쪽 파일은 링크 자리, 바깥 파일은 묶음
      expect(find(roots, (n) => n.title === '같은 이름')!.children![0].text).toContain('(3KB)');
      expect(roots.find((n) => n.title === '가져오지 못한 파일')!.children!.map((c) => c.text)).toEqual([expect.stringContaining('(9KB)')]);
    }
  });

  it('배치 속성: 어느 폴더 조합이든 빠진 파일 수 = 안내 수, 작은 ZIP = 큰 ZIP', async () => {
    const { prepareLargeZip } = await import('../../src/litpage/web/features/import/largeZipImport.ts');
    const { reset } = await import('../../src/litpage/server/ratelimit.ts');
    // 크기(KB)가 모두 달라 어느 파일의 안내인지 가려진다
    const pool = ['asset.bin', 'Export/asset.bin', 'sub/asset.bin', 'Export/sub/asset.bin', 'Other/asset.bin', 'inner.zip', 'Export/inner.zip'];
    const picks: number[][] = [pool.map((_, i) => i)];
    pool.forEach((_, i) => {
      picks.push([i]);
      for (let j = i + 1; j < pool.length; j++) picks.push([i, j]);
    });
    const bad: string[] = [];
    for (const prefix of ['', 'Export/']) {
      for (const pick of picks) {
        reset(`import:${kim.id}`);
        const entries: E[] = [
          { name: `${prefix}배치 ${id(95)}.md`, data: '# 배치\n\n[자료](asset.bin)\n' },
          { name: `${prefix}배치 짝 ${id(96)}.md`, data: '# 배치 짝\n\n본문\n' },
          ...pick.map((i) => ({ name: pool[i], data: Buffer.alloc((i + 2) * 1024) })),
        ];
        const small = await importZip(entries);
        let url = '';
        const p = await prepareLargeZip(new Blob([new Uint8Array(zip.writeZip(entries))]), 'flat.zip', spaceId, {
          job: async () => { throw new Error('그림이 없으면 작업을 열지 않아야 한다'); },
          put: async () => false,
          uploadPages: async (b: Blob) => {
            const data = Buffer.from(await b.arrayBuffer());
            url = db.withRequestCache(() => files.storeFile('flat.zip', data, kim.id, spaceId, 'application/zip')).url;
            return { url };
          },
        });
        const large = await runtime.runRpc('importFiles', { spaceId, parent: { kind: 'private' }, files: [{ name: 'flat.zip', url, omitted: p.omitted }] }, kim);
        const label = `${prefix || '(맨 위)'} + ${pick.map((i) => pool[i]).join(', ')}`;
        if (small.status !== 200 || large.status !== 200) {
          bad.push(`${label}: 상태 ${small.status}/${large.status}`);
          continue;
        }
        const [s, l] = [JSON.stringify(treeOf(small.body)), JSON.stringify(treeOf(large.body))];
        if (s !== l) bad.push(`${label}: 작은/큰 결과가 다름`);
        for (const [which, out] of [['작은', s], ['큰', l]]) {
          const notes = out.match(/📎[^"]*/g) ?? [];
          if (notes.length !== pick.length || pick.some((i) => !notes.some((n) => n.includes(`(${i + 2}KB)`)))) bad.push(`${label}: ${which} ZIP 안내 ${notes.length}/${pick.length}`);
        }
      }
    }
    expect(bad).toEqual([]);
  }, 180_000);
});

describe('맥미니 CX-QA 4차(3682fd9fa FAIL P3) — 상대 링크는 ZIP 원본 경로 기준', () => {
  it('링크 속성: 어떤 모양의 상대 링크든 원본 경로가 가리키는 그 파일의 안내', async () => {
    const { posix } = await import('node:path');
    const { prepareLargeZip } = await import('../../src/litpage/web/features/import/largeZipImport.ts');
    const { reset } = await import('../../src/litpage/server/ratelimit.ts');
    const hrefs = ['asset.bin', './asset.bin', '../asset.bin', '%2E%2E/asset.bin', '../Export/asset.bin', 'sub/../asset.bin', 'sub/asset.bin', '../Export/sub/asset.bin', '../Other/asset.bin', './../asset.bin'];
    const all = ['Export/asset.bin', 'asset.bin', 'Export/sub/asset.bin', 'Other/asset.bin'];
    const bad: string[] = [];
    for (let mask = 1; mask < 1 << all.length; mask++) {
      const present = all.filter((_, i) => mask & (1 << i));
      const kb = (name: string) => all.indexOf(name) + 2;
      const entries: E[] = [
        {
          name: `Export/상대 링크 ${id(97)}.md`,
          data: ['# 상대 링크', ...hrefs.map((h) => `[자료](${h})`), ...hrefs.map((h) => `![그림](${h})`), `[다음](../Export/${enc(`상대 다음 ${id(98)}.md`)})`].join('\n\n'),
        },
        { name: `Export/상대 다음 ${id(98)}.md`, data: '# 상대 다음\n\n본문\n' },
        ...present.map((name) => ({ name, data: Buffer.alloc(kb(name) * 1024) })),
      ];
      reset(`import:${kim.id}`);
      const small = await importZip(entries);
      let url = '';
      const p = await prepareLargeZip(new Blob([new Uint8Array(zip.writeZip(entries))]), 'flat.zip', spaceId, {
        job: async () => { throw new Error('그림이 없으면 작업을 열지 않아야 한다'); },
        put: async () => false,
        uploadPages: async (b: Blob) => {
          const data = Buffer.from(await b.arrayBuffer());
          url = db.withRequestCache(() => files.storeFile('flat.zip', data, kim.id, spaceId, 'application/zip')).url;
          return { url };
        },
      });
      const large = await runtime.runRpc('importFiles', { spaceId, parent: { kind: 'private' }, files: [{ name: 'flat.zip', url, omitted: p.omitted }] }, kim);
      for (const [which, r] of [['작은', small], ['큰', large]] as const) {
        const label = `${which} [${present.join(', ')}]`;
        const roots = treeOf(r.body);
        const page = find(roots, (n) => n.title === '상대 링크')!;
        const kids = page.children ?? [];
        // 안내 줄의 크기 순서 = 정답(원본 경로로 푼 파일)의 크기 순서
        const target = (h: string) => posix.normalize(posix.join('Export', decodeURIComponent(h)));
        const want = [...hrefs, ...hrefs].map(target).filter((t) => present.includes(t)).map(kb);
        const got = kids.flatMap((c) => /^📎.*\((\d+)KB\)/.exec(c.text ?? '')?.[1] ?? []).map(Number);
        if (got.join() !== want.join()) bad.push(`${label}: 안내 ${got.join()} ≠ ${want.join()}`);
        const boxed = (roots.find((n) => n.title === '가져오지 못한 파일')?.children ?? []).map((c) => Number(/\((\d+)KB\)/.exec(c.text!)![1])).sort();
        const unlinked = present.filter((t) => !hrefs.map(target).includes(t)).map(kb).sort();
        if (boxed.join() !== unlinked.join()) bad.push(`${label}: 묶음 ${boxed.join()} ≠ ${unlinked.join()}`);
        if (!kids.some((c) => c.title === '상대 다음')) bad.push(`${label}: ../Export/ 로 건 하위 페이지가 자리에 없음`);
      }
    }
    expect(bad).toEqual([]);
  }, 120_000);
});
