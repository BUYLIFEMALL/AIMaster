// 2026-11-28 WS-NOTION-CSV-CALENDAR-LOCAL: ZIP으로 가져온 표에 「달력」 보기가 붙는지 — ZIP 두 경로(한 층 노션 내보내기·일반 CSV)를 실제 importFiles로 확인한다.
// 날짜 속성이 하나이고 값이 있을 때만 [Table, 달력], 날짜 0개·2개·값 없음은 예전처럼 [Table] 하나. 행·값은 그대로.
// 단일 CSV 파일 가져오기(ZIP 아님)는 바뀌지 않아야 한다(rowsToDb 다른 호출처 유지).
// 로컬 Postgres 전용 fixture(AWW_LOCAL_ADMIN_URL·AWW_LOCAL_APP_URL)로만 실행한다.
import { beforeAll, describe, expect, it } from 'vitest';
import { setupLocalDb } from '../setup-local-db.mjs';

process.env.AWW_DATABASE_URL = await setupLocalDb({ reset: true });

let runtime: typeof import('../../src/server/runtime');
let db: typeof import('../../src/litpage/server/db.ts');
let files: typeof import('../../src/litpage/server/content/files.ts');
let zip: typeof import('../../src/litpage/server/content/zip.ts');

const kim = { id: '78787878-7878-4878-8878-787878787878', email: 'cal-kim@example.com', name: '김' };
let spaceId = '';

beforeAll(async () => {
  runtime = await import('../../src/server/runtime');
  db = await import('../../src/litpage/server/db.ts');
  files = await import('../../src/litpage/server/content/files.ts');
  zip = await import('../../src/litpage/server/content/zip.ts');
  await runtime.runRpc('loadAccountData', {}, kim);
  const r = await runtime.runRpc('createWorkspace', { name: '달력 보기 시험' }, kim);
  expect(r.status).toBe(200);
  spaceId = (r.body as any).spaceId ?? (r.body as any).space?.id ?? (r.body as any).id;
  expect(spaceId).toBeTruthy();
});

const id = (n: number) => String(n).padStart(2, '0').repeat(16);
const enc = (s: string) => encodeURIComponent(s);
const BOM = '﻿';
type E = { name: string; data: string | Buffer };

const upload = async (name: string, data: Buffer | string, type: string) => {
  const up = db.withRequestCache(() => files.storeFile(name, typeof data === 'string' ? Buffer.from(data) : data, kim.id, spaceId, type));
  const r = await runtime.runRpc('importFiles', { spaceId, parent: { kind: 'private' }, files: [{ name, url: up.url }] }, kim);
  expect(r.status).toBe(200);
  return r.body as any;
};

type V = { type: string; name: string; calendarProp?: string };
type T = { views: V[]; dateProps: string[]; rows: number; datedRows: number };

/** 응답의 표들: 이름 → 보기(종류·이름·달력이면 보이는 날짜 속성 이름)·날짜 속성 이름·행 수·날짜 값이 있는 행 수 */
function tablesOf(body: any): Record<string, T> {
  const table = (t: string) => Object.fromEntries(Object.entries(body.recordMap?.[t] ?? {}).map(([k, v]: [string, any]) => [k, v?.value?.value ?? v?.value ?? v]));
  const blocks = table('block'), cols = table('collection'), views = table('collection_view');
  const plain = (rt: any) => (rt ?? []).map((d: any) => d[0]).join('');
  const out: Record<string, T> = {};
  for (const b of Object.values(blocks) as any[]) {
    if (!b?.collection_id || !cols[b.collection_id]) continue;
    const c = cols[b.collection_id];
    const dateEntries = Object.entries(c.schema ?? {}).filter(([, p]: [string, any]) => p.type === 'date') as [string, any][];
    const rows = (Object.values(blocks) as any[]).filter((r) => r.parent_table === 'collection' && r.parent_id === b.collection_id);
    out[plain(c.name)] = {
      views: (b.view_ids ?? []).map((vid: string): V => {
        const v = views[vid];
        expect(v, `보기 레코드 ${vid}`).toBeTruthy();
        if (v.type !== 'calendar') return { type: v.type, name: v.name };
        const vis = (v.format?.calendar_properties ?? []).filter((x: any) => x.visible && x.property !== 'title').map((x: any) => c.schema[x.property]?.name);
        return { type: v.type, name: v.name, calendarProp: vis.join(',') };
      }),
      dateProps: dateEntries.map(([, p]) => p.name),
      rows: rows.length,
      datedRows: dateEntries.length === 1 ? rows.filter((r) => r.properties?.[dateEntries[0][0]]).length : 0,
    };
  }
  return out;
}

const TABLE_ONLY: V[] = [{ type: 'table', name: 'Table' }];
const WITH_CAL: V[] = [{ type: 'table', name: 'Table' }, { type: 'calendar', name: '달력', calendarProp: '날짜' }];

describe('ZIP으로 가져온 표의 달력 보기', () => {
  it('한 층 노션 내보내기: 날짜 하나·값 있음 → [Table, 달력], 날짜 2개·없음 → [Table]', async () => {
    const SCHED = `드림팀 강의 행사일정 ${id(3)}.csv`;
    const SCHED_ALL = `드림팀 강의 행사일정 ${id(3)}_all.csv`;
    const TWO = `기간표 ${id(4)}.csv`;
    const NONE = `물품 ${id(5)}.csv`;
    const entries: E[] = [
      { name: `Academy ${id(1)}.md`, data: ['# Academy', '', `[드림팀 강의 행사일정](${enc(SCHED)})`, '', `[기간표](${enc(TWO)})`, '', `[물품](${enc(NONE)})`, ''].join('\n') },
      { name: SCHED, data: `${BOM}속성,날짜,강사\n특강A,2024년 7월 31일 오후 9:00,외부강사\n` },
      { name: SCHED_ALL, data: `${BOM}속성,날짜,강사\n특강A,2024년 7월 31일 오후 9:00,외부강사\n특강B,2024년 8월 3일 오후 2:00,콜라보\n빈날,,유승엽\n` },
      { name: TWO, data: `${BOM}이름,시작,끝\n행사,2024년 9월 1일,2024년 9월 3일\n` },
      { name: NONE, data: `${BOM}품목,수량\n사과,3\n` },
      { name: `특강A ${id(6)}.md`, data: '# 특강A\n\n날짜: 2024년 7월 31일 오후 9:00\n강사: 외부강사\n\n본문\n' },
    ];
    const t = tablesOf(await upload('flat.zip', zip.writeZip(entries), 'application/zip'));
    expect(t['드림팀 강의 행사일정']?.views).toEqual(WITH_CAL);
    expect(t['드림팀 강의 행사일정'].rows).toBe(3);
    expect(t['드림팀 강의 행사일정'].dateProps).toEqual(['날짜']);
    expect(t['드림팀 강의 행사일정'].datedRows).toBe(2);
    expect(t['기간표']?.dateProps).toHaveLength(2);
    expect(t['기간표'].views).toEqual(TABLE_ONLY);
    expect(t['물품']?.dateProps).toEqual([]);
    expect(t['물품'].views).toEqual(TABLE_ONLY);
  });

  it('일반 ZIP(노션 id 없는 파일들): 같은 규칙, 값이 모두 빈 날짜 열은 [Table]', async () => {
    const entries: E[] = [
      { name: '메모.md', data: '# 메모\n\n그냥 문서\n' },
      { name: '일정.csv', data: '이름,날짜\n회의,2025-05-01\n점검,2025-05-02\n' },
      { name: '두날짜.csv', data: '이름,시작,끝\n행사,2025-05-01,2025-05-03\n' },
      { name: '빈날짜.csv', data: '이름,날짜\n회의,\n' },
    ];
    const t = tablesOf(await upload('plain.zip', zip.writeZip(entries), 'application/zip'));
    expect(t['일정']?.views).toEqual(WITH_CAL);
    expect(t['일정'].rows).toBe(2);
    expect(t['일정'].datedRows).toBe(2);
    expect(t['두날짜']?.views).toEqual(TABLE_ONLY);
    expect(t['빈날짜']?.views).toEqual(TABLE_ONLY);
  });

  it('단일 CSV 파일 가져오기(ZIP 아님)는 예전 그대로 [Table] 하나', async () => {
    const t = tablesOf(await upload('단일일정.csv', '이름,날짜\n회의,2025-05-01\n', 'text/csv'));
    expect(t['단일일정']?.views).toEqual(TABLE_ONLY);
  });
});
