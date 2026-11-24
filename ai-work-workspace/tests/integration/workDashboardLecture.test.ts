// 업무 현황판 × 강의 일정 달력(2026-11-21 WS-LECTURE-DASHBOARD-LOCAL, PLAN_20261120_NOTION_LECTURE_IMPORT §7·A11) — 로컬 전용 fixture DB만.
// 새 현황판 두 단(오른쪽 강의 달력/안내) · 기존 현황판은 누를 때만 끝에 한 번 · 새 두 단의 오른쪽 자리에 넣기 · 멱등 ·
// 권한/격리 · 별도 DB 연결이 현황판을 쥔 동안 잠금 대기와 그 사이 바뀐 내용 보존 · 상태 조회 0쓰기.
// 강의 일정 표는 가져오기 흐름 대신 템플릿 표 + 회원 설정 aww_lecture_schedule_db로 준비한다(서버 식별 규칙 savedLectureTable과 같은 조건).
import { beforeAll, describe, expect, it } from 'vitest';
import postgres from 'postgres';
import { setupLocalDb } from '../setup-local-db.mjs';

process.env.AWW_DATABASE_URL = await setupLocalDb({ reset: true });

let runtime: typeof import('../../src/server/runtime');
let db: typeof import('../../src/litpage/server/db.ts');
type M = { id: string; email: string; name: string };
const mk = (n: number, name: string): M => ({ id: `${String(n).repeat(8)}-${String(n).repeat(4)}-4${String(n).repeat(3)}-8${String(n).repeat(3)}-${String(n).repeat(12)}`, email: `wdl${n}@example.com`, name });
const amy = mk(5, '에이미');
const ben = mk(6, '벤');
const cal = mk(7, '칼');
const dan = mk(8, '단');
const spaces = new Map<string, string>();

beforeAll(async () => {
  runtime = await import('../../src/server/runtime');
  db = await import('../../src/litpage/server/db.ts');
  for (const m of [amy, ben, cal, dan]) {
    await runtime.runRpc('loadAccountData', {}, m);
    const r = await runtime.runRpc('createWorkspace', { name: `${m.name} 팀` }, m);
    expect(r.status).toBe(200);
    const acc = await runtime.runRpc('loadAccountData', {}, m);
    spaces.set(m.id, Object.keys((acc.body as any).recordMap.space)[0]);
  }
});

const rec = <T = any>(table: string, id: string) => db.withRequestCache(() => db.getRecord<T>(table as never, id)) as T | undefined;
const put = (table: string, value: any) => db.withRequestCache(() => db.putRecord(table as never, value));
const kids = (id: string) => ((rec<any>('block', id)?.content ?? []) as string[]).map((c) => rec<any>('block', c));
/** 현황판 아래 살아 있는 배치 블록 전부(연결 보기·표 안은 들어가지 않음) */
function desc(id: string): any[] {
  const out: any[] = [];
  for (const b of kids(id)) {
    if (!b || b.alive === false) continue;
    out.push(b);
    if (!['collection_view', 'collection_view_page', 'page'].includes(b.type)) out.push(...desc(b.id));
  }
  return out;
}
const dashboard = async (m: M) => {
  const r = await runtime.runRpc('workInboxDashboard', {}, m);
  expect(r.status).toBe(200);
  return (r.body as any).pageId as string;
};
/** 새 회원 + 공간(현황판 아직 없음) */
async function member(n: number, name: string) {
  const m = mk(n, name);
  await runtime.runRpc('loadAccountData', {}, m);
  await runtime.runRpc('createWorkspace', { name: `${name} 팀` }, m);
  spaces.set(m.id, Object.keys(((await runtime.runRpc('loadAccountData', {}, m)).body as any).recordMap.space)[0]);
  return m;
}
/** 상태 조회(읽기 전용 명령)와 붙이기(쓰기 명령)는 2026-11-21 A2에서 나뉨 — 시험에서는 action으로 고른다 */
const lectureRpc = (m: M, body: { pageId?: unknown; action?: string }) =>
  body.action === 'add' ? runtime.runRpc('workInboxDashboardLecture', { pageId: body.pageId }, m) : runtime.runRpc('workInboxDashboardLectureStatus', { pageId: body.pageId }, m);
/** 강의 일정 표 준비: 템플릿 표 하나를 이 공간의 강의 표로 회원 설정에 적는다 */
async function lectureTable(m: M) {
  const t = await runtime.runRpc('getTemplate', { templateId: 'project-tracker', spaceId: spaces.get(m.id) }, m);
  const id = (t.body as any).pageId as string;
  const st = rec<any>('user_settings', m.id);
  put('user_settings', { ...st, version: (st.version ?? 0) + 1, settings: { ...st.settings, aww_lecture_schedule_db: { ...(st.settings?.aww_lecture_schedule_db ?? {}), [spaces.get(m.id)!]: id } } });
  return rec<any>('block', id);
}
const clearDashboard = (m: M) => {
  const st = rec<any>('user_settings', m.id);
  put('user_settings', { ...st, version: (st.version ?? 0) + 1, settings: { ...st.settings, aww_work_dashboard: null } });
};

/** DB의 모든 표: 줄 수와 내용 해시(0쓰기 확인) */
function snapshot(): Record<string, string> {
  const tables = db.db.prepare("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE' ORDER BY 1").all() as { t: string }[];
  const out: Record<string, string> = {};
  for (const { t } of tables) {
    const r = db.db.prepare(`SELECT count(*)::int AS n, md5(coalesce(string_agg(x::text, '|' ORDER BY x::text), '')) AS h FROM "${t}" x`).get() as { n: number; h: string };
    out[t] = `${r.n}:${r.h}`;
  }
  return out;
}
async function zeroWrites<T>(fn: () => Promise<T>): Promise<T> {
  const before = snapshot();
  const r = await fn();
  expect(snapshot()).toEqual(before);
  return r;
}

describe('새 현황판 — 두 단', () => {
  it('강의 표가 없으면: 왼쪽 기존 내용(안내·콘텐츠 캘린더·할 일), 오른쪽 안내 / 상태 조회는 0쓰기', async () => {
    const pageId = await dashboard(amy);
    const top = kids(pageId);
    expect(top.map((b) => b.type)).toEqual(['column_list']);
    const cols = kids(top[0].id);
    expect(cols.map((c) => c.type)).toEqual(['column', 'column']);
    expect(cols.map((c) => c.format.column_ratio)).toEqual([0.62, 0.38]);
    const left = kids(cols[0].id);
    expect(left[0].type).toBe('callout');
    const calendar = rec<any>('block', rec<any>('user_settings', amy.id).settings.aww_content_calendar_db);
    const calView = left.find((b) => b.type === 'collection_view' && b.collection_id === calendar.collection_id);
    expect(calView.parent_id).toBe(cols[0].id);
    expect(calView.view_ids.map((v: string) => rec<any>('collection_view', v).parent_id)).toEqual(calView.view_ids.map(() => calView.id));
    expect(left.some((b) => b.type === 'collection_view' && b.collection_id !== calendar.collection_id)).toBe(true); // 할 일 표
    const right = kids(cols[1].id);
    expect(cols[1].format.aww_lecture_slot).toBe(true);
    expect(right).toHaveLength(1);
    expect(right[0].format.aww_lecture_hint).toBe(true);
    expect(JSON.stringify(right[0].properties.title)).toContain('강의 일정을 가져오면 여기에 달력이 보입니다');
    const s = await zeroWrites(() => lectureRpc(amy, { pageId, action: 'status' }));
    expect(s.status).toBe(200);
    expect(s.body).toEqual({ lecture: false, attached: false, canEdit: true });
  });

  it('강의 표가 있으면: 오른쪽 단에 강의 달력 연결 보기(보기 복사·같은 원래 표) → 상태 attached, 「넣기」는 0쓰기', async () => {
    const lecture = await lectureTable(ben);
    const pageId = await dashboard(ben);
    const cols = kids(kids(pageId)[0].id);
    const right = kids(cols[1].id);
    expect(right).toHaveLength(1);
    expect(right[0].type).toBe('collection_view');
    expect(right[0].collection_id).toBe(lecture.collection_id);
    expect(right[0].parent_id).toBe(cols[1].id);
    expect(right[0].view_ids).toHaveLength(lecture.view_ids.length);
    expect(right[0].view_ids).not.toEqual(lecture.view_ids);
    expect((await lectureRpc(ben, { pageId })).body).toEqual({ lecture: true, attached: true, canEdit: true });
    const r = await zeroWrites(() => lectureRpc(ben, { pageId, action: 'add' }));
    expect(r.status).toBe(200);
    expect((r.body as any).added).toBe(false);
    expect((r.body as any).blockId).toBe(right[0].id);
  });
});

describe('표가 나중에 생긴 두 단 현황판 — 오른쪽 자리에 한 번', () => {
  it('누르면 오른쪽 단의 안내를 숨기고 그 단에 넣는다 / 두 번째는 0쓰기 / 왼쪽은 그대로', async () => {
    const pageId = await dashboard(cal);
    const cols = kids(kids(pageId)[0].id);
    const hint = kids(cols[1].id)[0];
    const leftBefore = JSON.stringify(kids(cols[0].id).map((b) => [b.id, b.version]));
    const lecture = await lectureTable(cal);
    expect((await lectureRpc(cal, { pageId })).body).toEqual({ lecture: true, attached: false, canEdit: true });
    const r = await lectureRpc(cal, { pageId, action: 'add' });
    expect(r.status).toBe(200);
    expect((r.body as any).added).toBe(true);
    const right = kids(cols[1].id).filter((b) => b.alive !== false);
    expect(right.map((b) => [b.type, b.collection_id])).toEqual([['collection_view', lecture.collection_id]]);
    expect(rec<any>('block', hint.id).alive).toBe(false);
    expect(kids(pageId).map((b) => b.type)).toEqual(['column_list']); // 페이지 끝에 따로 붙지 않음
    expect(JSON.stringify(kids(cols[0].id).map((b) => [b.id, b.version]))).toBe(leftBefore);
    expect((r.body as any).recordMap.block[(r.body as any).blockId]).toBeTruthy();
    const again = await zeroWrites(() => lectureRpc(cal, { pageId, action: 'add' }));
    expect((again.body as any)).toMatchObject({ added: false, blockId: (r.body as any).blockId });
    expect(desc(pageId).filter((b) => b.type === 'collection_view' && b.collection_id === lecture.collection_id)).toHaveLength(1);
  });
});

describe('기존(한 단) 현황판 — 누를 때만 페이지 끝에 한 번', () => {
  /** 두 단 이전 모양의 현황판: 회원이 손댄 블록 두 개 */
  async function legacyDashboard(m: M) {
    const { OpsBuilder } = await import('../../src/litpage/server/content/spec.ts');
    const { applyTransactions } = await import('../../src/litpage/server/records.ts');
    const space = spaces.get(m.id)!;
    const b = new OpsBuilder(space, m.id);
    const pid = b.block({ type: 'page', text: '📊 업무 현황판', children: [{ type: 'text', text: '내가 쓴 메모' }, { type: 'to_do', text: '내 할 일' }] } as any, space, 'space');
    db.withRequestCache(() => applyTransactions(m.id, [{ id: crypto.randomUUID(), spaceId: space, operations: b.ops }] as any));
    const st = rec<any>('user_settings', m.id);
    put('user_settings', { ...st, version: (st.version ?? 0) + 1, settings: { ...st.settings, aww_work_dashboard: pid } });
    return pid;
  }

  it('상태 조회·다시 열기는 무변경, 누르면 끝에 하나(기존 블록 순서·내용 그대로), 두 번째는 0쓰기', async () => {
    const lecture = await lectureTable(dan);
    const pageId = await legacyDashboard(dan);
    const before = kids(pageId).map((b) => [b.id, b.version]);
    await zeroWrites(async () => {
      expect((await lectureRpc(dan, { pageId })).body).toEqual({ lecture: true, attached: false, canEdit: true });
    });
    const open = await runtime.runRpc('workInboxDashboard', {}, dan); // 다시 열기 = 자동 추가 없음
    expect((open.body as any).created).toBe(false);
    expect(kids(pageId).map((b) => [b.id, b.version])).toEqual(before);
    const r = await lectureRpc(dan, { pageId, action: 'add' });
    expect((r.body as any).added).toBe(true);
    const after = kids(pageId);
    expect(after.slice(0, 2).map((b) => [b.id, b.version])).toEqual(before);
    expect(after).toHaveLength(3);
    expect(after[2]).toMatchObject({ type: 'collection_view', collection_id: lecture.collection_id, parent_id: pageId });
    const again = await zeroWrites(() => lectureRpc(dan, { pageId, action: 'add' }));
    expect((again.body as any).added).toBe(false);
    // 회원이 지우면(살아 있지 않음) 다시 넣을 수 있다
    put('block', { ...rec<any>('block', after[2].id), alive: false });
    expect((await lectureRpc(dan, { pageId })).body).toMatchObject({ attached: false });
  });
});

describe('권한·격리·입력', () => {
  it('남의 현황판 id·내 현황판이 아닌 페이지는 거절, 쓰기 0', async () => {
    const amyPage = rec<any>('user_settings', amy.id).settings.aww_work_dashboard;
    await zeroWrites(async () => {
      const r = await lectureRpc(ben, { pageId: amyPage, action: 'add' });
      expect(r.status).toBe(404);
      expect((await lectureRpc(ben, { pageId: amyPage })).status).toBe(404);
      expect((await lectureRpc(amy, { pageId: 'not-a-page' })).status).toBe(404);
    });
  });

  it('강의 표가 없으면 「넣기」는 409 lecture_missing·0쓰기 / 다른 회원 공간의 표를 설정에 적어도 강의 표로 보지 않는다', async () => {
    const amyPage = rec<any>('user_settings', amy.id).settings.aww_work_dashboard;
    const r = await zeroWrites(() => lectureRpc(amy, { pageId: amyPage, action: 'add' }));
    expect(r.status).toBe(409);
    const benTable = rec<any>('user_settings', ben.id).settings.aww_lecture_schedule_db[spaces.get(ben.id)!];
    const st = rec<any>('user_settings', amy.id);
    put('user_settings', { ...st, version: (st.version ?? 0) + 1, settings: { ...st.settings, aww_lecture_schedule_db: { [spaces.get(amy.id)!]: benTable } } });
    expect((await lectureRpc(amy, { pageId: amyPage })).body).toMatchObject({ lecture: false });
    const r2 = await zeroWrites(() => lectureRpc(amy, { pageId: amyPage, action: 'add' }));
    expect(r2.status).toBe(409);
  });
});

/** 별도 DB 연결: 레코드 한 줄을 FOR UPDATE로 쥐고(필요하면 그 줄을 바꾼 뒤) 다른 연결이 그 줄에서 기다리는 것을 본 다음 커밋한다 */
function holdRow(tbl: string, id: string, updateSql = '') {
  const other = postgres(process.env.AWW_DATABASE_URL!, { max: 1, onnotice: () => {} });
  const held = other.unsafe(`
    BEGIN;
    SELECT id FROM records WHERE tbl = '${tbl}' AND id = '${id}' FOR UPDATE;
    ${updateSql}
    CREATE TEMP TABLE lock_signal (seen boolean, wait_type text);
    DO $wait$
    DECLARE i int := 0; w record;
    BEGIN
      LOOP
        SELECT a.wait_event_type INTO w FROM pg_stat_activity a WHERE pg_backend_pid() = ANY(pg_blocking_pids(a.pid)) LIMIT 1;
        EXIT WHEN w.wait_event_type IS NOT NULL OR i >= 200;
        PERFORM pg_sleep(0.05);
        i := i + 1;
      END LOOP;
      INSERT INTO lock_signal VALUES (w.wait_event_type IS NOT NULL, w.wait_event_type);
    END
    $wait$;
    COMMIT;
    SELECT seen, wait_type FROM lock_signal;
  `).simple().execute();
  return {
    async signal() {
      const sets = (await held) as unknown as Record<string, unknown>[][];
      return sets[sets.length - 1][0] as { seen: boolean; wait_type: string };
    },
    async ready() {
      const probe = postgres(process.env.AWW_DATABASE_URL!, { max: 1, onnotice: () => {} });
      try {
        let free = [{}] as unknown[];
        for (let i = 0; i < 100 && free.length; i++) {
          free = await probe.unsafe(`SELECT id FROM records WHERE tbl = '${tbl}' AND id = '${id}' FOR UPDATE SKIP LOCKED`);
          if (free.length) await new Promise((r) => setTimeout(r, 30));
        }
        expect(free.length).toBe(0);
      } finally {
        await probe.end();
      }
    },
    end: () => other.end(),
  };
}

describe('별도 연결 경합', () => {
  it('다른 연결이 현황판 줄을 쥐고 그 사이 다른 블록을 끝에 붙여도: 「넣기」는 잠금 대기 뒤 그 블록을 보존하고 하나만 붙인다', async () => {
    const m = mk(9, '경합');
    await runtime.runRpc('loadAccountData', {}, m);
    await runtime.runRpc('createWorkspace', { name: '경합 팀' }, m);
    spaces.set(m.id, Object.keys(((await runtime.runRpc('loadAccountData', {}, m)).body as any).recordMap.space)[0]);
    const lecture = await lectureTable(m);
    const { OpsBuilder } = await import('../../src/litpage/server/content/spec.ts');
    const { applyTransactions } = await import('../../src/litpage/server/records.ts');
    const space = spaces.get(m.id)!;
    const b = new OpsBuilder(space, m.id);
    const pid = b.block({ type: 'page', text: '📊 업무 현황판', children: [{ type: 'text', text: '메모' }] } as any, space, 'space');
    db.withRequestCache(() => applyTransactions(m.id, [{ id: crypto.randomUUID(), spaceId: space, operations: b.ops }] as any));
    const st = rec<any>('user_settings', m.id);
    put('user_settings', { ...st, version: (st.version ?? 0) + 1, settings: { ...st.settings, aww_work_dashboard: pid } });
    const theirs = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
    const h = holdRow('block', pid, `UPDATE records SET version = version + 1, data = jsonb_set(data::jsonb, '{content}', (data::jsonb->'content') || '["${theirs}"]'::jsonb)::text WHERE tbl = 'block' AND id = '${pid}';`);
    try {
      await h.ready();
      const r = await lectureRpc(m, { pageId: pid, action: 'add' });
      expect(r.status).toBe(200);
      expect((r.body as any).added).toBe(true);
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
      const content = rec<any>('block', pid).content as string[];
      expect(content).toContain(theirs); // 다른 연결이 그 사이 붙인 블록 보존
      expect(content[content.length - 1]).toBe((r.body as any).blockId);
      expect(desc(pid).filter((x) => x.type === 'collection_view' && x.collection_id === lecture.collection_id)).toHaveLength(1);
    } finally {
      await h.end();
    }
  });

  it('다른 연결이 강의 표 줄을 쥔 동안에도 잠금 대기 뒤 정상 — 교착 없음', async () => {
    const pageId = rec<any>('user_settings', dan.id).settings.aww_work_dashboard;
    // 앞 시험에서 지운 연결 보기 뒤라 다시 넣을 수 있는 상태
    const lectureId = rec<any>('user_settings', dan.id).settings.aww_lecture_schedule_db[spaces.get(dan.id)!];
    const h = holdRow('block', lectureId);
    try {
      await h.ready();
      const r = await lectureRpc(dan, { pageId, action: 'add' });
      expect(r.status).toBe(200);
      expect((r.body as any).added).toBe(true);
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
  });

  // A2(2026-11-21): 예전에는 최초 생성의 saveSetting이 잠금 대기 뒤 예전 값으로 덮어써 aww_probe를 잃었다(it.fails로 기록) → 이제 성공 회귀
  it('현황판 최초 생성 중 다른 연결이 같은 설정 줄을 바꾸면: 잠금 대기 뒤 최신 설정을 읽어 그 변경을 남긴다', async () => {
    const m = await member(4, '최초');
    const h = holdRow('user_settings', m.id, `UPDATE records SET version = version + 1, data = jsonb_set(data::jsonb, '{settings,aww_probe}', '"other-writer"')::text WHERE tbl = 'user_settings' AND id = '${m.id}';`);
    let r: any;
    try {
      await h.ready();
      r = await runtime.runRpc('workInboxDashboard', {}, m);
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    expect(r.status).toBe(200);
    expect(r.body.created).toBe(true);
    const st = rec<any>('user_settings', m.id).settings;
    expect(st.aww_work_dashboard).toBe(r.body.pageId);
    expect(typeof st.aww_content_calendar_db).toBe('string'); // 콘텐츠 캘린더 경로도 같은 트랜잭션에서 기록
    expect(st.aww_probe).toBe('other-writer');
  });

  it('동시 첫 클릭: 다른 연결(먼저 만든 쪽)이 설정 줄을 쥐고 현황판을 적어 두면, 늦은 요청은 기다린 뒤 그 현황판을 연다 — 새로 만들지 않음(0쓰기)', async () => {
    const m = await member(3, '동시');
    const space = spaces.get(m.id)!;
    const { OpsBuilder } = await import('../../src/litpage/server/content/spec.ts');
    const { applyTransactions } = await import('../../src/litpage/server/records.ts');
    const b = new OpsBuilder(space, m.id);
    const winner = b.block({ type: 'page', text: '📊 업무 현황판', children: [] } as any, space, 'space');
    db.withRequestCache(() => applyTransactions(m.id, [{ id: crypto.randomUUID(), spaceId: space, operations: b.ops }] as any));
    // 다른 연결이 바꾸는 설정 줄(과 그에 따른 색인)을 뺀 나머지 레코드 전부
    const others = () => db.db.prepare("SELECT count(*)::int AS n, md5(coalesce(string_agg(tbl || ':' || id || ':' || version || ':' || data, '|' ORDER BY tbl, id), '')) AS h FROM records WHERE NOT (tbl = 'user_settings' AND id = ?)").get(m.id);
    const before = others();
    const h = holdRow('user_settings', m.id, `UPDATE records SET version = version + 1, data = jsonb_set(data::jsonb, '{settings,aww_work_dashboard}', '"${winner}"')::text WHERE tbl = 'user_settings' AND id = '${m.id}';`);
    let r: any;
    try {
      await h.ready();
      r = await runtime.runRpc('workInboxDashboard', {}, m);
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ pageId: winner, created: false });
    // 다른 연결의 설정 변경 외에는 아무것도 바뀌지 않음(콘텐츠 캘린더·현황판 새로 만들지 않음)
    expect(others()).toEqual(before);
    expect(rec<any>('user_settings', m.id).settings.aww_content_calendar_db ?? null).toBeNull();
  });

  it('다른 연결이 space_view 줄을 쥔 동안: 최초 생성은 잠금 대기 뒤 하나 만든다', async () => {
    const m = await member(2, '공간보기');
    const sv = Object.keys(((await runtime.runRpc('loadAccountData', {}, m)).body as any).recordMap.space_view)[0];
    const h = holdRow('space_view', sv);
    try {
      await h.ready();
      const r = await runtime.runRpc('workInboxDashboard', {}, m);
      expect(r.status).toBe(200);
      expect((r.body as any).created).toBe(true);
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
      expect(rec<any>('space_view', sv).private_pages[0]).toBe((r.body as any).pageId);
    } finally {
      await h.end();
    }
  });

  it('직렬화 근거인 회원 설정 행이 없으면 409·0쓰기(현황판·콘텐츠 캘린더 만들지 않음)', async () => {
    const m = await member(1, '설정없음');
    db.db.prepare("DELETE FROM records WHERE tbl = 'user_settings' AND id = ?").run(m.id);
    // 2026-11-24(WS-INBOX-ENSUREMEMBER-EXPECTATIONS 후속, 98649f9a7과 같은 정리): 7a13d538c 뒤 runRpc는 핸들러 전에 ensureMember가
    // 빠진 user_settings를 다시 만든다 → 409·0쓰기는 ensureMember를 거치지 않는 핸들러 직접 호출로 확인한다
    const { workInboxHandlers } = await import('../../src/server/workInbox.ts');
    const err = await zeroWrites(() => db.withRequestCache(() => workInboxHandlers.workInboxDashboard({ userId: m.id, secure: true, setCookie: () => {} } as any, {})).catch((e) => e));
    expect(err?.status).toBe(409);
  });

  it('설정 행이 없어도 runRpc 경로는 ensureMember가 기본 설정을 먼저 복구 → 현황판·콘텐츠 캘린더 생성, 두 설정 기억', async () => {
    const m = await member(5, '설정복구');
    db.db.prepare("DELETE FROM records WHERE tbl = 'user_settings' AND id = ?").run(m.id);
    const r = await runtime.runRpc('workInboxDashboard', {}, m);
    expect(r.status).toBe(200);
    const st = rec<any>('user_settings', m.id).settings;
    expect(st.aww_work_dashboard).toBe((r.body as any).pageId);
    expect(rec<any>('block', st.aww_content_calendar_db).type).toBe('collection_view_page');
  });

  it('중간 실패(현황판 저장 직전 실패 주입): 반쪽 생성 없음 — 콘텐츠 캘린더·현황판·설정 모두 0쓰기, 다음 시도는 정상', async () => {
    const m = await member(0, '실패');
    const { onBeforePersist } = await import('../../src/litpage/server/records.ts');
    let fail = true;
    onBeforePersist((changed) => {
      if (!fail) return;
      for (const ch of changed.values()) {
        const rcd = ch.record as any;
        if (ch.table === 'block' && rcd?.type === 'page' && rcd?.properties?.title?.[0]?.[0] === '📊 업무 현황판') throw new Error('주입한 실패');
      }
    });
    const r = await zeroWrites(() => runtime.runRpc('workInboxDashboard', {}, m));
    expect(r.status).toBe(500);
    fail = false;
    const ok = await runtime.runRpc('workInboxDashboard', {}, m);
    expect(ok.status).toBe(200);
    expect((ok.body as any).created).toBe(true);
    const st = rec<any>('user_settings', m.id).settings;
    expect(st.aww_work_dashboard).toBe((ok.body as any).pageId);
    expect(rec<any>('block', st.aww_content_calendar_db).type).toBe('collection_view_page');
  });

  it('「넣기」는 회원 설정을 쓰지 않는다 — 다른 연결이 설정 줄을 바꾸는 중이어도 기다리지 않고, 그 변경이 그대로 남는다', async () => {
    const pageId = rec<any>('user_settings', dan.id).settings.aww_work_dashboard;
    const added = desc(pageId).find((x) => x.type === 'collection_view' && x.alive !== false && x.parent_id === pageId && kids(pageId).at(-1)?.id === x.id);
    put('block', { ...rec<any>('block', added.id), alive: false });
    const h = holdRow('user_settings', dan.id, `UPDATE records SET version = version + 1, data = jsonb_set(data::jsonb, '{settings,aww_probe}', '"other-writer"')::text WHERE tbl = 'user_settings' AND id = '${dan.id}';`);
    try {
      await h.ready();
      const r = await lectureRpc(dan, { pageId, action: 'add' });
      expect((r.body as any).added).toBe(true);
    } finally {
      expect((await h.signal()).seen).toBe(false); // 설정 줄을 기다린 연결 없음
      await h.end();
    }
    expect(rec<any>('user_settings', dan.id).settings.aww_probe).toBe('other-writer');
  });
});
