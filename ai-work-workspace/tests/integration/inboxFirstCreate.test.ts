// 「📨 받은 업무 표」 기본 표 최초 생성(2026-11-21 WS-INBOX-FIRST-CREATE-LOCAL 안 b, Master msg_237bcd33bfc0·msg_3a148df14a8c) — 로컬 전용 fixture만.
// 입력(표 스펙)은 트랜잭션 밖(Buffer → decodeText → pageFromText), space → space_view → user_settings를 실제로 잡은 한 트랜잭션에서
// 권한·공간·승자 표 재확인 뒤 생성 + 설정 기억(prelocked). 승자가 있으면 만들지 않고 기존 mergeCsv(트랜잭션 밖)로 넣는다.
// 확인: importFiles 경로와 같은 표 계약·응답 recordMap, 가져오기 횟수 정확히 1회(승자 병합 때도 이중 차감 없음), 별도 연결 경합(설정 보존·
// 승자 재사용·space/강의 방향 잠금 대기), 0행 잠금 창 409, 설정 행 없음 409·0쓰기, 실패 되돌림, 회원이 고른 표 경로 그대로.
// 받은 업무 행 저장소(Supabase work_inbox)만 가짜로 둔다 — 실제 외부 접속 0.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import postgres from 'postgres';
import { setupLocalDb } from '../setup-local-db.mjs';

process.env.AWW_DATABASE_URL = await setupLocalDb({ reset: true });

const h = vi.hoisted(() => ({ rows: new Map<string, any>(), marked: [] as { id: string; ref: string }[] }));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: () => {
      const q: any = { _id: '', _update: null as any };
      q.select = () => q;
      q.update = (u: any) => { q._update = u; return q; };
      q.eq = (k: string, v: string) => { if (k === 'id') q._id = v; return q; };
      q.maybeSingle = async () => ({ data: h.rows.get(q._id) ?? null, error: null });
      q.then = (res: (v: unknown) => void) => {
        if (q._update) h.marked.push({ id: q._id, ref: q._update.imported_ref });
        res({ data: null, error: null });
      };
      return q;
    },
  }),
}));

let runtime: typeof import('../../src/server/runtime');
let db: typeof import('../../src/litpage/server/db.ts');
let inbox: typeof import('../../src/server/workInbox.ts');
let files: typeof import('../../src/litpage/server/content/files.ts');
let ratelimit: typeof import('../../src/litpage/server/ratelimit.ts');
type M = { id: string; email: string; name: string };
const mk = (n: number, name: string): M => ({ id: `f${n}f${n}f${n}f${n}-f${n}f${n}-4f${n}f-8f${n}f-f${n}f${n}f${n}f${n}f${n}f${n}`, email: `inbox-${n}@example.com`, name });
const spaces = new Map<string, string>();

beforeAll(async () => {
  runtime = await import('../../src/server/runtime');
  db = await import('../../src/litpage/server/db.ts');
  inbox = await import('../../src/server/workInbox.ts');
  files = await import('../../src/litpage/server/content/files.ts');
  ratelimit = await import('../../src/litpage/server/ratelimit.ts');
});
afterEach(() => inbox.setSettingsLockTestHook(undefined));

async function member(n: number, name: string) {
  const m = mk(n, name);
  await runtime.runRpc('loadAccountData', {}, m);
  await runtime.runRpc('createWorkspace', { name: `${name} 팀` }, m);
  spaces.set(m.id, Object.keys(((await runtime.runRpc('loadAccountData', {}, m)).body as any).recordMap.space)[0]);
  ratelimit.reset(`import:${m.id}`);
  return m;
}
let rowSeq = 0;
/** 받은 업무 행 하나(가짜 저장소) */
function row(title: string) {
  const id = `row-${++rowSeq}`;
  h.rows.set(id, { id, source_slug: 'ai-auto-blog', kind: 'note', title, body_md: '', data: { 상태: '대기' }, source_url: 'https://example.com/a', created_at: '2026-11-21T01:00:00.000Z', imported_at: null, imported_ref: null });
  return id;
}
const importRow = (m: M, body: Record<string, unknown>) => runtime.runRpc('workInboxImportRow', body, m);
/** runRpc의 ensureMember를 거치지 않는 핸들러 직접 호출(ensureMember 뒤 설정 행이 사라진 상황 재현용) */
const directImport = (m: M, body: Record<string, unknown>) =>
  db.withRequestCache(() => inbox.workInboxHandlers.workInboxImportRow({ userId: m.id, secure: true, setCookie: () => {} } as any, body));
const rec = <T = any>(table: string, id: string) => db.withRequestCache(() => db.getRecord<T>(table as never, id)) as T | undefined;
const settings = (m: M) => rec<any>('user_settings', m.id)?.settings ?? {};
const tables = (m: M) => (db.db.prepare("SELECT count(*)::int AS n FROM records WHERE tbl = 'block' AND space_id = ? AND alive = 1 AND (data::jsonb)->>'type' = 'collection_view_page'").get(spaces.get(m.id)) as { n: number }).n;
const rowsOf = (tableId: string) => {
  const col = rec<any>('block', tableId).collection_id;
  return db.db.prepare("SELECT data FROM records WHERE tbl = 'block' AND parent_id = ? AND parent_table = 'collection' AND alive = 1").all(col).map((r: any) => JSON.parse(r.data));
};
const charged = (m: M) => ratelimit.count(`import:${m.id}`, 12 * 3600_000);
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
/** 같은 CSV로 예전 경로(storeFile + importFiles)가 만드는 표 — 계약 비교용(다른 회원) */
async function legacyTable(m: M, title: string) {
  const { inboxRowCsv } = await import('../../src/server/workInboxCsv.ts');
  const id = row(title);
  const csv = inboxRowCsv(h.rows.get(id));
  const name = '📨 받은 업무 표.csv';
  const file = db.withRequestCache(() => files.storeFile(name, csv, m.id, spaces.get(m.id)!, 'text/csv', { private: true }));
  const r = await runtime.runRpc('importFiles', { spaceId: spaces.get(m.id), files: [{ name, url: file.url }], csvTypes: { 1: 'select', 2: 'select', 3: 'date', 4: 'url' } }, m);
  expect(r.status).toBe(200);
  return { tableId: (r.body as any).pageIds[0] as string, body: r.body as any };
}
/** 표 계약: 제목·열 이름과 유형·보기 유형·행의 값(id 제외) */
function shape(tableId: string) {
  const b = rec<any>('block', tableId);
  const col = rec<any>('collection', b.collection_id);
  const schema = Object.values(col.schema).map((p: any) => [p.name, p.type]).sort();
  const views = b.view_ids.map((v: string) => rec<any>('collection_view', v).type);
  const rows = rowsOf(tableId).map((r: any) => Object.values(r.properties ?? {}).map((v) => JSON.stringify(v)).sort());
  return { title: JSON.stringify(b.properties?.title), colName: JSON.stringify(col.name), schema, views, rows, perms: b.permissions };
}

describe('받은 업무 기본 표 — 최초 생성', () => {
  it('처음: 새 표 1개·설정 기억·내 페이지 맨 위·행 1개·가져오기 1회·표시 기록, 응답 recordMap에 표', async () => {
    const m = await member(1, '처음');
    const before = tables(m);
    const r = await importRow(m, { id: row('첫 항목') });
    expect(r.status).toBe(200);
    const pageId = (r.body as any).pageId as string;
    expect(rec<any>('block', pageId).type).toBe('collection_view_page');
    expect(settings(m).aww_work_inbox_db).toBe(pageId);
    expect(rec<any>('space_view', await svOf(m)).private_pages[0]).toBe(pageId);
    expect(tables(m)).toBe(before + 1);
    expect(rowsOf(pageId)).toHaveLength(1);
    expect(charged(m)).toBe(1);
    expect(h.marked.at(-1)!.ref).toBe(pageId);
    expect((r.body as any).recordMap.block[pageId]).toBeTruthy();
  });

  it('예전 경로(storeFile + importFiles)와 같은 표 계약 — 제목·열 이름·유형·보기·행 값·권한, 응답 recordMap 표 종류', async () => {
    const a = await member(2, '새경로');
    const b = await member(3, '예전경로');
    const r = await importRow(a, { id: row('계약 항목') });
    const old = await legacyTable(b, '계약 항목');
    const sa = shape((r.body as any).pageId);
    const sb = shape(old.tableId);
    expect({ ...sa, perms: undefined }).toEqual({ ...sb, perms: undefined });
    expect(sa.perms.map((p: any) => [p.type, p.role])).toEqual(sb.perms.map((p: any) => [p.type, p.role]));
    expect(Object.keys((r.body as any).recordMap).sort()).toEqual(Object.keys(old.body.recordMap).sort());
  });

  it('이미 기억된 표가 있으면 만들지 않고 그 표에 넣는다(기존 경로) — 가져오기 1회', async () => {
    const m = await member(4, '두번째');
    const first = (await importRow(m, { id: row('하나') })).body as any;
    const count = tables(m);
    const c0 = charged(m);
    const r = await importRow(m, { id: row('둘') });
    expect((r.body as any).pageId).toBe(first.pageId);
    expect(tables(m)).toBe(count);
    expect(rowsOf(first.pageId)).toHaveLength(2);
    expect(charged(m) - c0).toBe(1);
  });

  it('회원이 고른 표 경로(dbId)는 그대로 — 설정을 바꾸지 않고 그 표에 넣는다', async () => {
    const m = await member(5, '고른표');
    const t = await runtime.runRpc('getTemplate', { templateId: 'project-tracker', spaceId: spaces.get(m.id) }, m);
    const pick = (t.body as any).pageId as string;
    const s0 = JSON.stringify(settings(m));
    const r = await importRow(m, { id: row('고른 표 항목'), dbId: pick });
    expect(r.status).toBe(200);
    expect((r.body as any).pageId).toBe(pick);
    expect(JSON.stringify(settings(m))).toBe(s0);
  });
});

describe('별도 연결 경합', () => {
  it('승자 재사용: 다른 연결이 설정 줄을 쥐고 받은 업무 표를 기억해 두면, 늦은 요청은 기다린 뒤 그 표에 넣는다 — 새 표 0·가져오기 1회(이중 차감 없음)', async () => {
    const m = await member(6, '승자');
    const winner = (await legacyTable(m, '승자 표 원래 행')).tableId;
    const count = tables(m);
    ratelimit.reset(`import:${m.id}`);
    const h0 = holdRows([{ tbl: 'user_settings', id: m.id }], setKey(m, 'aww_work_inbox_db', `"${winner}"`));
    let r: any;
    try {
      await h0.ready();
      r = await importRow(m, { id: row('늦은 항목') });
      expect(await h0.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h0.end();
    }
    expect(r.status).toBe(200);
    expect(r.body.pageId).toBe(winner);
    expect(tables(m)).toBe(count);
    expect(rowsOf(winner)).toHaveLength(2);
    expect(charged(m)).toBe(1);
  });

  it('설정 보존: 다른 연결이 설정 줄을 쥐고 다른 키를 바꾸는 동안 → 잠금 대기 뒤 그 키를 남기고 받은 업무 키만 더함', async () => {
    const m = await member(7, '보존');
    const h0 = holdRows([{ tbl: 'user_settings', id: m.id }], setKey(m, 'aww_probe', '"other-writer"'));
    let r: any;
    try {
      await h0.ready();
      r = await importRow(m, { id: row('보존 항목') });
      expect(await h0.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h0.end();
    }
    expect(settings(m).aww_work_inbox_db).toBe(r.body.pageId);
    expect(settings(m).aww_probe).toBe('other-writer');
  });

  it('space 줄을 쥔 연결 → 대기 뒤 생성(space까지 잠금), 강의 확정 방향 잠금 집합(space → space_view → user_settings) 뒤에도 교착 없이 성공', async () => {
    const a = await member(8, '공간잠금');
    const h1 = holdRows([{ tbl: 'space', id: spaces.get(a.id)! }]);
    try {
      await h1.ready();
      expect((await importRow(a, { id: row('공간 대기') })).status).toBe(200);
      expect(await h1.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h1.end();
    }
    const b = await member(9, '강의순서');
    const sv = await svOf(b);
    const h2 = holdRows([{ tbl: 'space', id: spaces.get(b.id)! }, { tbl: 'space_view', id: sv }, { tbl: 'user_settings', id: b.id }], setKey(b, 'aww_lecture_schedule_db', `{"${spaces.get(b.id)}": "lecture-x"}`));
    let r: any;
    try {
      await h2.ready();
      r = await importRow(b, { id: row('강의 순서') });
      expect(await h2.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h2.end();
    }
    expect(r.status).toBe(200);
    expect(settings(b).aww_lecture_schedule_db).toEqual({ [spaces.get(b.id)!]: 'lecture-x' });
    expect(settings(b).aww_work_inbox_db).toBe(r.body.pageId);
  });
});

describe('누락·실패', () => {
  it('잠글 때 user_settings 0행 → 그 사이 다른 프로세스가 넣고 커밋 → 409·표 0·가져오기 0·표시 기록 0·다른 쪽 값 그대로', async () => {
    const m = await member(10, '창');
    const raw = db.db.prepare("SELECT version, space_id, parent_id, parent_table, data FROM records WHERE tbl = 'user_settings' AND id = ?").get(m.id) as any;
    const bData = JSON.stringify({ ...JSON.parse(raw.data), settings: { ...(JSON.parse(raw.data).settings ?? {}), aww_probe: 'b-writer' } });
    db.db.prepare("DELETE FROM records WHERE tbl = 'user_settings' AND id = ?").run(m.id);
    const count = tables(m);
    const marked0 = h.marked.length;
    let calls = 0;
    inbox.setSettingsLockTestHook(() => {
      if (++calls !== 1) return;
      const code = `import postgres from 'postgres';
const sql = postgres(process.env.AWW_DATABASE_URL, { max: 1, onnotice: () => {} });
const r = JSON.parse(process.env.ROW);
await sql\`INSERT INTO records (tbl, id, version, space_id, parent_id, parent_table, alive, last_edited_time, data) VALUES ('user_settings', \${r.id}, \${r.version}, \${r.space_id}, \${r.parent_id}, \${r.parent_table}, 1, \${Date.now()}, \${r.data})\`;
await sql.end();`;
      execFileSync(process.execPath, ['--input-type=module', '-e', code], { cwd: process.cwd(), env: { ...process.env, ROW: JSON.stringify({ id: m.id, version: raw.version + 1, space_id: raw.space_id, parent_id: raw.parent_id, parent_table: raw.parent_table, data: bData }) }, stdio: 'pipe' });
    });
    // 2026-11-21(WS-INBOX-ENSUREMEMBER-EXPECTATIONS): 7a13d538c 뒤 runRpc는 핸들러 전에 ensureMember가 빠진 user_settings를 다시 만든다 →
    // 0행 잠금 창은 ensureMember를 거치지 않는 핸들러 직접 호출로 재현한다(회원·공간은 이미 있음)
    const err = await directImport(m, { id: row('창 항목') }).catch((e) => e);
    expect(err?.status).toBe(409);
    expect(calls).toBe(1);
    expect(tables(m)).toBe(count);
    expect(charged(m)).toBe(0);
    expect(h.marked.length).toBe(marked0);
    expect((db.db.prepare("SELECT data FROM records WHERE tbl = 'user_settings' AND id = ?").get(m.id) as any).data).toBe(bData);
  });

  it('설정 행 없음(핸들러 직접 — ensureMember 뒤 행이 사라진 상황): 409·0쓰기·가져오기 0', async () => {
    const m = await member(11, '설정없음');
    db.db.prepare("DELETE FROM records WHERE tbl = 'user_settings' AND id = ?").run(m.id);
    const id = row('없음 항목');
    const snap = snapshot();
    const err = await directImport(m, { id }).catch((e) => e);
    expect(err?.status).toBe(409);
    expect(snapshot()).toEqual(snap);
    expect(charged(m)).toBe(0);
  });

  it('설정 행 없음(runRpc 경로): ensureMember가 기본 설정을 먼저 복구 → 새 표 1개·설정 기억·행 1개·가져오기 1회·표시 기록', async () => {
    const m = await member(30, '설정복구');
    db.db.prepare("DELETE FROM records WHERE tbl = 'user_settings' AND id = ?").run(m.id);
    const before = tables(m);
    const marked0 = h.marked.length;
    const r = await importRow(m, { id: row('복구 항목') });
    expect(r.status).toBe(200);
    const pageId = (r.body as any).pageId as string;
    const st = settings(m);
    expect([st.locale, st.time_zone]).toEqual(['ko-KR', 'Asia/Seoul']); // ensureMember가 만든 기본값
    expect(st.aww_work_inbox_db).toBe(pageId);
    expect(rec<any>('block', pageId).type).toBe('collection_view_page');
    expect(tables(m)).toBe(before + 1);
    expect(rowsOf(pageId)).toHaveLength(1);
    expect(charged(m)).toBe(1);
    expect(h.marked.length).toBe(marked0 + 1);
    expect(h.marked.at(-1)!.ref).toBe(pageId);
  });

  it('표 저장 직전 실패 주입: 표·설정·내 페이지 모두 되돌림(0쓰기)·표시 기록 0 → 다시 하면 정상', async () => {
    const m = await member(12, '실패');
    const { onBeforePersist } = await import('../../src/litpage/server/records.ts');
    let fail = true;
    onBeforePersist((changed) => {
      if (!fail) return;
      for (const ch of changed.values()) {
        const r = ch.record as any;
        if (ch.table === 'block' && r?.type === 'collection_view_page' && r?.space_id === spaces.get(m.id)) throw new Error('주입한 실패');
      }
    });
    const id = row('실패 항목');
    const marked0 = h.marked.length;
    const snap = snapshot();
    const r = await importRow(m, { id });
    expect(r.status).toBe(500);
    expect(snapshot()).toEqual(snap);
    expect(h.marked.length).toBe(marked0);
    fail = false;
    const ok = await importRow(m, { id });
    expect(ok.status).toBe(200);
    expect(settings(m).aww_work_inbox_db).toBe((ok.body as any).pageId);
  });
});

// A2(Mac P2, Master msg_771f0c141d03): importFiles와 같은 CSV 크기 한도 — 실제 UTF-8 바이트를 해석 전에, 잠근 뒤 최신 공간 플랜으로 다시
describe('CSV 크기 한도(A2)', () => {
  const MB = 1024 * 1024;
  /** 그 행의 CSV가 정확히 target 바이트가 되게 제목을 '가'(3바이트)와 'a'로 채운다 — 글자 수는 바이트의 약 1/3 */
  async function sizedRow(target: number) {
    const { inboxRowCsv } = await import('../../src/server/workInboxCsv.ts');
    const id = row('');
    const base = Buffer.byteLength(inboxRowCsv(h.rows.get(id)), 'utf8');
    const rest = target - base;
    const k = Math.floor(rest / 3);
    h.rows.get(id).title = '가'.repeat(k) + 'a'.repeat(rest - 3 * k);
    const csv = inboxRowCsv(h.rows.get(id));
    expect(Buffer.byteLength(csv, 'utf8')).toBe(target);
    expect(csv.length).toBeLessThan(target / 2); // 글자 수로 재면 한도 안
    return id;
  }
  const setPlan = (m: M, plan: string) => db.db.prepare(`UPDATE records SET data = jsonb_set(data::jsonb, '{plan_type}', '"${plan}"')::text WHERE tbl = 'space' AND id = ?`).run(spaces.get(m.id));

  it('무료 공간: 정확히 5MB는 생성·가져오기 1회, 5MB+1바이트(멀티바이트)는 413·DB 0쓰기·차감 0·표시 0', async () => {
    const m = await member(13, '경계');
    setPlan(m, 'free');
    const over = await sizedRow(5 * MB + 1);
    const snap = snapshot();
    const marked0 = h.marked.length;
    const r = await importRow(m, { id: over });
    expect(r.status).toBe(413);
    expect(snapshot()).toEqual(snap);
    expect(charged(m)).toBe(0);
    expect(h.marked.length).toBe(marked0);
    expect(settings(m).aww_work_inbox_db).toBeUndefined();
    const count = tables(m);
    const ok = await importRow(m, { id: await sizedRow(5 * MB) });
    expect(ok.status).toBe(200);
    expect(tables(m)).toBe(count + 1);
    expect(charged(m)).toBe(1);
    expect(settings(m).aww_work_inbox_db).toBe((ok.body as any).pageId);
  }, 120_000);

  it('잠그기 전엔 유료 플랜(통과), 잠근 뒤 최신 플랜이 무료로 바뀌어 있으면 413·되돌림·차감 0·표시 0', async () => {
    const m = await member(14, '플랜변경');
    setPlan(m, 'plus');
    const id = await sizedRow(6 * MB);
    const snap = snapshot();
    const marked0 = h.marked.length;
    let calls = 0;
    inbox.setSettingsLockTestHook(() => {
      if (++calls === 1) setPlan(m, 'free'); // 잠근 거래 안에서 바꿈 — 다른 쓰기가 먼저 커밋된 것과 같은 최신 값
    });
    const r = await importRow(m, { id });
    expect(r.status).toBe(413);
    expect(calls).toBe(1);
    expect(snapshot()).toEqual(snap);
    expect(charged(m)).toBe(0);
    expect(h.marked.length).toBe(marked0);
  }, 120_000);

  it('이미 기억된 표(기존 경로, 변경 없음)에 한도 초과 → 기존 mergeCsv가 413 — 표 행 그대로·차감은 기존대로 정확히 1회(이중 차감 없음)', async () => {
    const m = await member(15, '기존경로초과');
    setPlan(m, 'free');
    const saved = (await legacyTable(m, '원래 행')).tableId;
    db.db.prepare(`UPDATE records SET data = jsonb_set(data::jsonb, '{settings,aww_work_inbox_db}', '"${saved}"')::text WHERE tbl = 'user_settings' AND id = ?`).run(m.id);
    ratelimit.reset(`import:${m.id}`);
    const r = await importRow(m, { id: await sizedRow(5 * MB + 1) });
    expect(r.status).toBe(413);
    expect(rowsOf(saved)).toHaveLength(1);
    expect(charged(m)).toBe(1);
  }, 120_000);

  it('동시 승자: 다른 연결이 승자 표를 기억하는 동안 잠근 뒤 최신 플랜이 무료로 바뀌어 있으면 → 승자 병합 전에 413·승자 행 그대로·차감 0·표시 0', async () => {
    const m = await member(16, '승자플랜');
    setPlan(m, 'plus');
    const winner = (await legacyTable(m, '승자 원래 행')).tableId;
    ratelimit.reset(`import:${m.id}`);
    const id = await sizedRow(6 * MB);
    const marked0 = h.marked.length;
    let calls = 0;
    inbox.setSettingsLockTestHook(() => {
      if (++calls === 1) setPlan(m, 'free');
    });
    const h0 = holdRows([{ tbl: 'user_settings', id: m.id }], setKey(m, 'aww_work_inbox_db', `"${winner}"`));
    let r: any;
    try {
      await h0.ready();
      r = await importRow(m, { id });
      expect(await h0.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h0.end();
    }
    expect(r.status).toBe(413);
    expect(rowsOf(winner)).toHaveLength(1);
    expect(charged(m)).toBe(0);
    expect(h.marked.length).toBe(marked0);
    expect(settings(m).aww_work_inbox_db).toBe(winner);
  }, 120_000);

  it('동시 승자 + 유효한 큰 입력(유료 플랜 6MB): 대기 뒤 승자 표에 넣음·새 표 0·차감 정확히 1회', async () => {
    const m = await member(17, '승자큰입력');
    setPlan(m, 'plus');
    const winner = (await legacyTable(m, '승자 원래 행')).tableId;
    ratelimit.reset(`import:${m.id}`);
    const count = tables(m);
    const id = await sizedRow(6 * MB);
    const h0 = holdRows([{ tbl: 'user_settings', id: m.id }], setKey(m, 'aww_work_inbox_db', `"${winner}"`));
    let r: any;
    try {
      await h0.ready();
      r = await importRow(m, { id });
      expect(await h0.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h0.end();
    }
    expect(r.status).toBe(200);
    expect(r.body.pageId).toBe(winner);
    expect(tables(m)).toBe(count);
    expect(rowsOf(winner)).toHaveLength(2);
    expect(charged(m)).toBe(1);
  }, 120_000);
});
