// 환경설정 저장 세 곳(AI 모델·외부 알림·검색 도구)의 user_settings 직렬화(2026-11-21 WS-PREFERENCE-WRITERS-LOCAL, Master msg_2d1e8a1deb9f) — 로컬 전용 fixture만.
// 저장 함수가 한 거래에서 user_settings 줄을 실제로 잡고(FOR UPDATE, 잡을 때 0행이면 400) 잠근 뒤 최신 값에 자기 키만 더하는지,
// 다른 연결이 그 줄을 쥔 채 다른 키를 바꾸면 기다렸다가 그 키를 남기는지, 키 캐시 비우기가 성공 커밋 뒤에만 일어나는지,
// 기존 400/401·응답·값 검증이 그대로인지, 강의 확정 방향 잠금 집합(space → space_view → user_settings)과 교착이 없는지 확인한다.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import postgres from 'postgres';
import { setupLocalDb } from '../setup-local-db.mjs';

process.env.AWW_DATABASE_URL = await setupLocalDb({ reset: true });

const forgot = vi.hoisted(() => ({ ids: [] as string[] }));
vi.mock('../../src/server/memberAiKeys', async (orig) => ({
  ...(await orig<typeof import('../../src/server/memberAiKeys')>()),
  forgetMemberAiKeys: (id: string) => void forgot.ids.push(id),
}));

let runtime: typeof import('../../src/server/runtime');
let db: typeof import('../../src/litpage/server/db.ts');
let ai: typeof import('../../src/server/aiModelPrefs.ts');
let notify: typeof import('../../src/server/externalNotify.ts');
let search: typeof import('../../src/server/searchPrefs.ts');
type M = { id: string; email: string; name: string };
const mk = (n: number, name: string): M => ({ id: `e${n}e${n}e${n}e${n}-e${n}e${n}-4e${n}e-8e${n}e-e${n}e${n}e${n}e${n}e${n}e${n}`, email: `pref-${n}@example.com`, name });
const spaces = new Map<string, string>();

beforeAll(async () => {
  runtime = await import('../../src/server/runtime');
  db = await import('../../src/litpage/server/db.ts');
  ai = await import('../../src/server/aiModelPrefs.ts');
  notify = await import('../../src/server/externalNotify.ts');
  search = await import('../../src/server/searchPrefs.ts');
});
afterEach(() => { forgot.ids.length = 0; });

async function member(n: number, name: string) {
  const m = mk(n, name);
  await runtime.runRpc('loadAccountData', {}, m);
  await runtime.runRpc('createWorkspace', { name: `${name} 팀` }, m);
  spaces.set(m.id, Object.keys(((await runtime.runRpc('loadAccountData', {}, m)).body as any).recordMap.space)[0]);
  return m;
}
const ctxOf = (m: M) => ({ userId: m.id }) as any;
const raw = (m: M) => db.db.prepare("SELECT version, data FROM records WHERE tbl = 'user_settings' AND id = ?").get(m.id) as { version: number; data: string } | undefined;
const settingsOf = (m: M) => JSON.parse(raw(m)!.data).settings ?? {};
const svOf = async (m: M) => Object.keys(((await runtime.runRpc('loadAccountData', {}, m)).body as any).recordMap.space_view)[0];
const setKey = (m: M, key: string, json: string) => `UPDATE records SET version = version + 1, data = jsonb_set(data::jsonb, '{settings,${key}}', '${json}')::text WHERE tbl = 'user_settings' AND id = '${m.id}';`;

/** 세 저장 함수 — 같은 시험을 각각 돌린다 */
const WRITERS = [
  { name: 'AI 모델', key: 'aww_ai_models', clearsCache: true, save: (m: M) => ai.aiModelPrefHandlers.awwSaveAiModelPrefs(ctxOf(m), { models: { anthropic: 'claude-x' } }), expected: JSON.stringify({ anthropic: 'claude-x' }) },
  { name: '외부 알림', key: 'aww_notify_external', clearsCache: false, save: (m: M) => notify.notifyPrefHandlers.awwSaveNotifyPrefs(ctxOf(m), { reminder: ['email', 'kakao'] }), expected: 'email,kakao' },
  { name: '검색 도구', key: 'aww_search_tool', clearsCache: true, save: (m: M) => search.searchPrefHandlers.awwSaveSearchPrefs(ctxOf(m), { choice: 'builtin' }), expected: 'builtin' },
] as const;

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

let seq = 0;
describe.each(WRITERS)('$name 저장', (w) => {
  it('저장: 자기 키만·버전 +1·응답 그대로·캐시 비우기는 성공 뒤 한 번(해당 기능만)', async () => {
    const m = await member(++seq, `기본${seq}`);
    db.db.prepare(`UPDATE records SET data = jsonb_set(data::jsonb, '{settings,aww_probe}', '"keep"')::text WHERE tbl = 'user_settings' AND id = ?`).run(m.id);
    const v0 = raw(m)!.version;
    const out = w.save(m) as any;
    expect(out).toBeTruthy();
    expect(settingsOf(m)[w.key]).toBe(w.expected);
    expect(settingsOf(m).aww_probe).toBe('keep');
    expect(raw(m)!.version).toBe(v0 + 1);
    expect(forgot.ids).toEqual(w.clearsCache ? [m.id] : []);
    w.save(m);
    expect(raw(m)!.version).toBe(v0 + 2);
  });

  it('다른 연결이 줄을 쥔 채 다른 키를 바꾸면 → 잠금 대기 뒤 그 키를 남기고 자기 키만 더함', async () => {
    const m = await member(++seq, `대기${seq}`);
    const h0 = holdRows([{ tbl: 'user_settings', id: m.id }], setKey(m, 'aww_lecture_schedule_db', '{"s": "lecture-x"}'));
    try {
      await h0.ready();
      w.save(m);
      expect(await h0.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h0.end();
    }
    expect(settingsOf(m).aww_lecture_schedule_db).toEqual({ s: 'lecture-x' });
    expect(settingsOf(m)[w.key]).toBe(w.expected);
  });

  it('강의 확정 방향 잠금 집합(space → space_view → user_settings)을 쥔 연결 뒤에서도 교착 없이 대기 후 저장', async () => {
    const m = await member(++seq, `강의${seq}`);
    const sv = await svOf(m);
    const h0 = holdRows([{ tbl: 'space', id: spaces.get(m.id)! }, { tbl: 'space_view', id: sv }, { tbl: 'user_settings', id: m.id }], setKey(m, 'aww_lecture_schedule_db', '{"s": "lecture-y"}'));
    try {
      await h0.ready();
      w.save(m);
      expect(await h0.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h0.end();
    }
    expect(settingsOf(m).aww_lecture_schedule_db).toEqual({ s: 'lecture-y' });
    expect(settingsOf(m)[w.key]).toBe(w.expected);
  });

  it('잡을 때 0행(다른 거래가 아직 커밋 안 한 INSERT) → 400·0쓰기·캐시 그대로, 그 뒤 커밋된 값 그대로', async () => {
    const m = await member(++seq, `없음${seq}`);
    const row = db.db.prepare("SELECT version, space_id, parent_id, parent_table, data FROM records WHERE tbl = 'user_settings' AND id = ?").get(m.id) as any;
    db.db.prepare("DELETE FROM records WHERE tbl = 'user_settings' AND id = ?").run(m.id);
    const bData = JSON.stringify({ ...JSON.parse(row.data), settings: { ...(JSON.parse(row.data).settings ?? {}), aww_probe: 'b-writer' } });
    const other = postgres(process.env.AWW_DATABASE_URL!, { max: 1, onnotice: () => {} });
    try {
      const reserved = await other.reserve();
      await reserved`BEGIN`;
      await reserved`INSERT INTO records (tbl, id, version, space_id, parent_id, parent_table, alive, last_edited_time, data) VALUES ('user_settings', ${m.id}, ${row.version + 1}, ${row.space_id}, ${row.parent_id}, ${row.parent_table}, 1, ${Date.now()}, ${bData})`;
      expect(() => w.save(m)).toThrow(expect.objectContaining({ status: 400 }));
      expect(forgot.ids).toEqual([]);
      await reserved`COMMIT`;
      reserved.release();
    } finally {
      await other.end();
    }
    expect(raw(m)!.data).toBe(bData);
  });

  it('로그인 없음 → 401·쓰기 0', async () => {
    const m = await member(++seq, `권한${seq}`);
    const before = raw(m)!.data;
    const call = w.name === 'AI 모델' ? () => ai.aiModelPrefHandlers.awwSaveAiModelPrefs({} as any, { models: {} })
      : w.name === '외부 알림' ? () => notify.notifyPrefHandlers.awwSaveNotifyPrefs({} as any, { reminder: [] })
      : () => search.searchPrefHandlers.awwSaveSearchPrefs({} as any, { choice: 'auto' });
    expect(call).toThrow(expect.objectContaining({ status: 401 }));
    expect(raw(m)!.data).toBe(before);
  });
});

describe('검색 도구 — 값 검증·기존 값', () => {
  it('잘못된 선택은 잠금 전 400 — 기존 값·버전 그대로·캐시 그대로', async () => {
    const m = await member(++seq, `검색${seq}`);
    search.searchPrefHandlers.awwSaveSearchPrefs(ctxOf(m), { choice: 'auto' });
    forgot.ids.length = 0;
    const before = raw(m)!;
    expect(() => search.searchPrefHandlers.awwSaveSearchPrefs(ctxOf(m), { choice: 'nope' })).toThrow(expect.objectContaining({ status: 400 }));
    expect(raw(m)!).toEqual(before);
    expect(settingsOf(m).aww_search_tool).toBe('auto');
    expect(forgot.ids).toEqual([]);
  });

  it('바깥 거래가 실패하면 저장도 되돌리고 캐시를 비우지 않음(성공 커밋 뒤에만)', async () => {
    const m = await member(++seq, `되돌림${seq}`);
    const before = raw(m)!;
    expect(() => db.tx(() => {
      search.searchPrefHandlers.awwSaveSearchPrefs(ctxOf(m), { choice: 'builtin' });
      ai.aiModelPrefHandlers.awwSaveAiModelPrefs(ctxOf(m), { models: { openai: 'gpt-x' } });
      throw new Error('바깥 실패');
    })).toThrow('바깥 실패');
    expect(raw(m)!).toEqual(before);
    expect(forgot.ids).toEqual([]);
  });
});
