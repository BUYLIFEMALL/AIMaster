// 「📅 콘텐츠 캘린더」 최초 생성 직렬화(2026-11-21 WS-CONTENT-CALENDAR-CREATE-LOCAL, Master msg_2ed19e316a89) — 로컬 전용 fixture만.
// ensureCalendarDb 최초 생성: 실제로 있는 space_view → user_settings를 한 트랜잭션에서 잠그고 다시 읽은 뒤 템플릿 생성 + 설정 기억.
// 별도 DB 연결로: 설정 줄 경합 중 변경 보존·잠금 대기, 동시 첫 생성 1개(이긴 쪽 사용·0쓰기), space_view 잠금 대기, 강의 확정과 같은 잠금 집합을
// 쥔 연결 뒤 교착 없음. 설정 행 없음 409·0쓰기, 실패 주입 전부 되돌림, 이미 있으면 잠금 없이 같은 id(기존 계약), 현황판 경유 같은 경계.
// A2(Mac P2): 잠글 때 0행이던 user_settings를 그 직후 다른 연결이 넣고 커밋해도(시험 전용 신호로 그 창을 정확히 만듦) 409·되돌림,
// 캘린더·현황판 생성 0·다른 연결이 넣은 값 그대로. 중첩 재사용은 같은 회원 + 같은 공간만.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import postgres from 'postgres';
import { setupLocalDb } from '../setup-local-db.mjs';

process.env.AWW_DATABASE_URL = await setupLocalDb({ reset: true });

let runtime: typeof import('../../src/server/runtime');
let db: typeof import('../../src/litpage/server/db.ts');
let inbox: typeof import('../../src/server/workInbox.ts');
type M = { id: string; email: string; name: string };
const mk = (n: number, name: string): M => ({ id: `e${n}e${n}e${n}e${n}-e${n}e${n}-4e${n}e-8e${n}e-e${n}e${n}e${n}e${n}e${n}e${n}`, email: `cal-${n}@example.com`, name });
const spaces = new Map<string, string>();

beforeAll(async () => {
  runtime = await import('../../src/server/runtime');
  db = await import('../../src/litpage/server/db.ts');
  inbox = await import('../../src/server/workInbox.ts');
});

async function member(n: number, name: string) {
  const m = mk(n, name);
  await runtime.runRpc('loadAccountData', {}, m);
  await runtime.runRpc('createWorkspace', { name: `${name} 팀` }, m);
  spaces.set(m.id, Object.keys(((await runtime.runRpc('loadAccountData', {}, m)).body as any).recordMap.space)[0]);
  return m;
}
const rec = <T = any>(table: string, id: string) => db.withRequestCache(() => db.getRecord<T>(table as never, id)) as T | undefined;
const settings = (m: M) => rec<any>('user_settings', m.id)?.settings ?? {};
/** 실제 서버 경로와 같게: 요청 캐시 안에서 ensureCalendarDb */
const ensure = (m: M) => db.withRequestCache(() => inbox.ensureCalendarDb({ userId: m.id } as any, m.id, inbox.memberSpace(m.id)));
/** 이 공간의 「내 페이지」 표 블록 수(살아 있는 collection_view_page) */
const tables = (m: M) => (db.db.prepare("SELECT count(*)::int AS n FROM records WHERE tbl = 'block' AND space_id = ? AND alive = 1 AND (data::jsonb)->>'type' = 'collection_view_page'").get(spaces.get(m.id)) as { n: number }).n;
const svOf = async (m: M) => Object.keys(((await runtime.runRpc('loadAccountData', {}, m)).body as any).recordMap.space_view)[0];

function snapshot(): Record<string, string> {
  const ts = db.db.prepare("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE' ORDER BY 1").all() as { t: string }[];
  const out: Record<string, string> = {};
  for (const { t } of ts) {
    const r = db.db.prepare(`SELECT count(*)::int AS n, md5(coalesce(string_agg(x::text, '|' ORDER BY x::text), '')) AS h FROM "${t}" x`).get() as { n: number; h: string };
    out[t] = `${r.n}:${r.h}`;
  }
  return out;
}

/** 별도 DB 연결: 여러 줄을 주어진 순서로 FOR UPDATE로 쥐고(필요하면 바꾼 뒤) 다른 연결이 기다리는 것을 본 다음 커밋 */
function holdRows(rows: { tbl: string; id: string }[], updateSql = '') {
  const other = postgres(process.env.AWW_DATABASE_URL!, { max: 1, onnotice: () => {} });
  const locks = rows.map((r) => `SELECT id FROM records WHERE tbl = '${r.tbl}' AND id = '${r.id}' FOR UPDATE;`).join('\n');
  const held = other.unsafe(`
    BEGIN;
    ${locks}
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
        const r0 = rows[rows.length - 1];
        let free = [{}] as unknown[];
        for (let i = 0; i < 100 && free.length; i++) {
          free = await probe.unsafe(`SELECT id FROM records WHERE tbl = '${r0.tbl}' AND id = '${r0.id}' FOR UPDATE SKIP LOCKED`);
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
const setKey = (m: M, key: string, json: string) => `UPDATE records SET version = version + 1, data = jsonb_set(data::jsonb, '{settings,${key}}', '${json}')::text WHERE tbl = 'user_settings' AND id = '${m.id}';`;

describe('콘텐츠 캘린더 최초 생성', () => {
  it('처음: 표 1개 생성·설정 기억 / 다시 부르면 잠금 없이 같은 id·0쓰기(기존 성공 계약)', async () => {
    const m = await member(1, '처음');
    const before = tables(m);
    const id = ensure(m);
    expect(rec<any>('block', id).type).toBe('collection_view_page');
    expect(settings(m).aww_content_calendar_db).toBe(id);
    expect(tables(m)).toBe(before + 1);
    const snap = snapshot();
    expect(ensure(m)).toBe(id);
    expect(snapshot()).toEqual(snap);
  });

  it('다른 연결이 설정 줄을 쥐고 다른 키를 바꾸는 동안: 잠금 대기 뒤 최신 설정에 키만 더함(변경 보존)', async () => {
    const m = await member(2, '경합');
    const h = holdRows([{ tbl: 'user_settings', id: m.id }], setKey(m, 'aww_probe', '"other-writer"'));
    let id = '';
    try {
      await h.ready();
      id = ensure(m);
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    const st = settings(m);
    expect(st.aww_content_calendar_db).toBe(id);
    expect(st.aww_probe).toBe('other-writer');
  });

  it('동시 첫 생성: 다른 연결(먼저 만든 쪽)이 설정에 캘린더를 적어 두면 늦은 쪽은 기다린 뒤 그 표를 쓴다 — 새 표 0·다른 레코드 0쓰기', async () => {
    const m = await member(3, '동시');
    const t = await runtime.runRpc('getTemplate', { templateId: 'project-tracker', spaceId: spaces.get(m.id) }, m);
    const winner = (t.body as any).pageId as string;
    const count = tables(m);
    const others = () => db.db.prepare("SELECT count(*)::int AS n, md5(coalesce(string_agg(tbl || ':' || id || ':' || version || ':' || data, '|' ORDER BY tbl, id), '')) AS h FROM records WHERE NOT (tbl = 'user_settings' AND id = ?)").get(m.id);
    const before = others();
    const h = holdRows([{ tbl: 'user_settings', id: m.id }], setKey(m, 'aww_content_calendar_db', `"${winner}"`));
    let id = '';
    try {
      await h.ready();
      id = ensure(m);
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    expect(id).toBe(winner);
    expect(tables(m)).toBe(count);
    expect(others()).toEqual(before);
  });

  it('다른 연결이 space_view 줄을 쥔 동안: 잠금 대기 뒤 하나 만든다', async () => {
    const m = await member(4, '공간보기');
    const sv = await svOf(m);
    const h = holdRows([{ tbl: 'space_view', id: sv }]);
    try {
      await h.ready();
      const id = ensure(m);
      expect(settings(m).aww_content_calendar_db).toBe(id);
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
  });

  it('강의 확정 저장과 같은 방향의 잠금 집합(space → space_view → user_settings)을 쥔 연결 뒤에도 교착 없이 대기 후 성공', async () => {
    const m = await member(5, '강의순서');
    const sv = await svOf(m);
    const h = holdRows([{ tbl: 'space', id: spaces.get(m.id)! }, { tbl: 'space_view', id: sv }, { tbl: 'user_settings', id: m.id }], setKey(m, 'aww_lecture_schedule_db', `{"${spaces.get(m.id)}": "lecture-x"}`));
    let id = '';
    try {
      await h.ready();
      id = ensure(m);
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    const st = settings(m);
    expect(st.aww_content_calendar_db).toBe(id);
    expect(st.aww_lecture_schedule_db).toEqual({ [spaces.get(m.id)!]: 'lecture-x' });
  });

  it('직렬화 근거인 회원 설정 행이 없으면 409·0쓰기(템플릿 표를 만들지 않음)', async () => {
    const m = await member(6, '설정없음');
    db.db.prepare("DELETE FROM records WHERE tbl = 'user_settings' AND id = ?").run(m.id);
    const snap = snapshot();
    expect(() => ensure(m)).toThrow(/회원 설정을 찾지 못했습니다/);
    expect(snapshot()).toEqual(snap);
  });

  it('템플릿 저장 직전 실패 주입: 표·설정 모두 되돌림(반쪽 생성 0) → 다시 하면 정상', async () => {
    const m = await member(7, '실패');
    const { onBeforePersist } = await import('../../src/litpage/server/records.ts');
    let fail = true;
    onBeforePersist((changed) => {
      if (!fail) return;
      for (const ch of changed.values()) {
        const r = ch.record as any;
        if (ch.table === 'block' && r?.type === 'collection_view_page' && r?.space_id === spaces.get(m.id)) throw new Error('주입한 실패');
      }
    });
    const snap = snapshot();
    expect(() => ensure(m)).toThrow('주입한 실패');
    expect(snapshot()).toEqual(snap);
    fail = false;
    const id = ensure(m);
    expect(settings(m).aww_content_calendar_db).toBe(id);
  });

  it('현황판 최초 생성 경유: 같은 경계 안에서 캘린더·현황판이 한 번에 — 캘린더 1개, 두 설정 모두 기억, 경합 중 다른 키 보존', async () => {
    const m = await member(8, '현황판');
    const before = tables(m);
    const h = holdRows([{ tbl: 'user_settings', id: m.id }], setKey(m, 'aww_probe', '"other-writer"'));
    let r: any;
    try {
      await h.ready();
      r = await runtime.runRpc('workInboxDashboard', {}, m);
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    expect(r.status).toBe(200);
    const st = settings(m);
    expect(st.aww_work_dashboard).toBe(r.body.pageId);
    expect(rec<any>('block', st.aww_content_calendar_db).type).toBe('collection_view_page');
    expect(st.aww_probe).toBe('other-writer');
    expect(tables(m)).toBe(before + 1); // 콘텐츠 캘린더 하나(현황판은 page, 할 일 표는 현황판 안의 collection_view)
  });
});

describe('A2 — 실제로 잡은 줄로 판정(0행 잠금 뒤 다른 연결의 INSERT 커밋 창)', () => {
  afterEach(() => inbox.setSettingsLockTestHook(undefined));

  /** 별도 node 프로세스(=별도 DB 연결)로 records에 한 줄 넣고 커밋 — 동기 신호 안에서 부를 수 있게 동기 실행 */
  function insertAndCommit(row: { tbl: string; id: string; version: number; space_id: string | null; parent_id: string | null; parent_table: string | null; data: string }) {
    const code = `import postgres from 'postgres';
const sql = postgres(process.env.AWW_DATABASE_URL, { max: 1, onnotice: () => {} });
const r = JSON.parse(process.env.ROW);
await sql\`INSERT INTO records (tbl, id, version, space_id, parent_id, parent_table, alive, last_edited_time, data) VALUES (\${r.tbl}, \${r.id}, \${r.version}, \${r.space_id}, \${r.parent_id}, \${r.parent_table}, 1, \${Date.now()}, \${r.data})\`;
await sql.end();`;
    execFileSync(process.execPath, ['--input-type=module', '-e', code], { cwd: process.cwd(), env: { ...process.env, ROW: JSON.stringify(row) }, stdio: 'pipe' });
  }
  /** 설정 줄을 지우고, 잠근 직후 신호에서 다른 연결이 「B 값」으로 다시 넣고 커밋하게 준비 */
  function arrangeWindow(m: M) {
    const raw = db.db.prepare("SELECT version, space_id, parent_id, parent_table, data FROM records WHERE tbl = 'user_settings' AND id = ?").get(m.id) as any;
    const data = JSON.parse(raw.data);
    const bData = JSON.stringify({ ...data, settings: { ...(data.settings ?? {}), aww_probe: 'b-writer' } });
    db.db.prepare("DELETE FROM records WHERE tbl = 'user_settings' AND id = ?").run(m.id);
    let calls = 0;
    inbox.setSettingsLockTestHook(() => {
      calls++;
      if (calls === 1) insertAndCommit({ tbl: 'user_settings', id: m.id, version: raw.version + 1, space_id: raw.space_id, parent_id: raw.parent_id, parent_table: raw.parent_table, data: bData });
    });
    return { bData, calls: () => calls };
  }
  const rawSettings = (m: M) => (db.db.prepare("SELECT data FROM records WHERE tbl = 'user_settings' AND id = ?").get(m.id) as { data: string } | undefined)?.data;

  it('캘린더: 잠글 때 0행 → 그 사이 다른 연결이 넣고 커밋 → 409·되돌림, 캘린더 0·B 값 그대로', async () => {
    const m = await member(11, '창캘린더');
    const count = tables(m);
    const w = arrangeWindow(m);
    expect(() => ensure(m)).toThrow(/회원 설정을 찾지 못했습니다/);
    expect(w.calls()).toBe(1);
    expect(tables(m)).toBe(count);
    expect(rawSettings(m)).toBe(w.bData); // 다른 연결이 넣은 값 그대로(덮어쓰지 않음)
    expect(JSON.parse(rawSettings(m)!).settings.aww_content_calendar_db).toBeUndefined();
    // 창이 닫힌 뒤(줄이 있음) 다시 하면 정상
    inbox.setSettingsLockTestHook(undefined);
    const id = ensure(m);
    expect(settings(m).aww_content_calendar_db).toBe(id);
    expect(settings(m).aww_probe).toBe('b-writer');
  });

  it('현황판: 같은 창 → 409, 현황판·캘린더 생성 0·B 값 그대로', async () => {
    const m = await member(12, '창현황판');
    const count = tables(m);
    const pages = () => (db.db.prepare("SELECT count(*)::int AS n FROM records WHERE tbl = 'block' AND space_id = ? AND alive = 1 AND (data::jsonb)->>'type' = 'page'").get(spaces.get(m.id)) as { n: number }).n;
    const p0 = pages();
    const w = arrangeWindow(m);
    // 2026-11-21(WS-INBOX-ENSUREMEMBER-EXPECTATIONS): 7a13d538c 뒤 runRpc는 핸들러 전에 ensureMember가 빠진 user_settings를 다시 만든다 →
    // 0행 잠금 창은 ensureMember를 거치지 않는 핸들러 직접 호출로 재현한다(캘린더 사례의 ensureCalendarDb 직접 호출과 같은 방식)
    const err = await db.withRequestCache(() => inbox.workInboxHandlers.workInboxDashboard({ userId: m.id, secure: true, setCookie: () => {} } as any, {})).catch((e) => e);
    expect(err?.status).toBe(409);
    expect(w.calls()).toBe(1);
    expect(tables(m)).toBe(count);
    expect(pages()).toBe(p0);
    expect(rawSettings(m)).toBe(w.bData);
  });

  it('현황판(runRpc 경로): 설정 행이 없으면 ensureMember가 기본 설정을 먼저 복구 → 현황판·캘린더 1개씩 생성, 두 설정 기억', async () => {
    const m = await member(20, '현황판복구');
    const count = tables(m);
    db.db.prepare("DELETE FROM records WHERE tbl = 'user_settings' AND id = ?").run(m.id);
    const r = await runtime.runRpc('workInboxDashboard', {}, m);
    expect(r.status).toBe(200);
    const st = settings(m);
    expect([st.locale, st.time_zone]).toEqual(['ko-KR', 'Asia/Seoul']); // ensureMember가 만든 기본값
    expect(st.aww_work_dashboard).toBe((r.body as any).pageId);
    expect(rec<any>('block', st.aww_work_dashboard).type).toBe('page');
    expect(rec<any>('block', st.aww_content_calendar_db).type).toBe('collection_view_page');
    expect(tables(m)).toBe(count + 1);
  });

  it('중첩 재사용은 같은 회원 + 같은 공간만: 같은 공간 안쪽 호출은 다시 잠그지 않고, 다른 공간 안쪽 호출은 경계를 새로 거친다', async () => {
    const m = await member(13, '중첩');
    const r2 = await runtime.runRpc('createWorkspace', { name: '중첩 둘째' }, m);
    const other = (r2.body as any).spaceId ?? (r2.body as any).space?.id ?? (r2.body as any).id;
    expect(other).not.toBe(spaces.get(m.id));
    let locks = 0;
    inbox.setSettingsLockTestHook(() => { locks++; });
    const space = db.withRequestCache(() => inbox.memberSpace(m.id));
    const otherSpace = rec<any>('space', other);
    db.withRequestCache(() => inbox.withMemberSettingsLock(m.id, space, () => {
      expect(locks).toBe(1);
      inbox.ensureCalendarDb({ userId: m.id } as any, m.id, space); // 같은 공간: 재사용(잠금 0회 추가)
      expect(locks).toBe(1);
      // 다른 공간: 재사용하지 않고 경계를 다시 거친다(잠금 신호 +1). 이 회원의 기본 공간이 아니라 409
      expect(() => inbox.withMemberSettingsLock(m.id, otherSpace, () => 'x')).toThrow();
      expect(locks).toBe(2);
      return null;
    }));
  });
});
