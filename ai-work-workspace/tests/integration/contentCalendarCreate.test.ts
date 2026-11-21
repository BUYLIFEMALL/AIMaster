// 「📅 콘텐츠 캘린더」 최초 생성 직렬화(2026-11-21 WS-CONTENT-CALENDAR-CREATE-LOCAL, Master msg_2ed19e316a89) — 로컬 전용 fixture만.
// ensureCalendarDb 최초 생성: 실제로 있는 space_view → user_settings를 한 트랜잭션에서 잠그고 다시 읽은 뒤 템플릿 생성 + 설정 기억.
// 별도 DB 연결로: 설정 줄 경합 중 변경 보존·잠금 대기, 동시 첫 생성 1개(이긴 쪽 사용·0쓰기), space_view 잠금 대기, 강의 확정과 같은 잠금 집합을
// 쥔 연결 뒤 교착 없음. 설정 행 없음 409·0쓰기, 실패 주입 전부 되돌림, 이미 있으면 잠금 없이 같은 id(기존 계약), 현황판 경유 같은 경계.
import { beforeAll, describe, expect, it } from 'vitest';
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
