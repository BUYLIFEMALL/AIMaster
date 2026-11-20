// 강의 일정 확정 저장 A2(WS-LECTURE-CONFIRM-LOCAL A2, Master msg_38cdd3aece70 · Mac msg_8c80b2a66716 P2 세 건).
// 1) 성공 뒤 효과(실시간 알림·commitHooks)는 가장 바깥 COMMIT이 성공한 뒤에만, 정확히 한 번 — 되돌려지면 0번. 활동 기록(DB 쓰기)은 트랜잭션과 함께 되돌려진다.
//    트랜잭션 밖에서 부르는 기존 호출자(mergeCsv·importFiles·직접 applyTransactions)는 예전처럼 한 번씩.
// 2) 확정 저장의 실제 잠금: lockRecords는 한 번뿐, 집합은 표·컬렉션·보기 → 공간 → 공간 보기 → 설정(새 레코드 없음), 안쪽 applyTransactions는 다시 잠그지 않는다.
//    사전 잠금 계약(prelocked): 잠그지 않은 기존 레코드를 쓰려 하면 전체 되돌림, 트랜잭션 밖에서 주면 거절.
// 3) 콜드 초기화: 빈 fixture에서 모듈 불러오기·첫 명령의 초기화가 쓰는 것을 따로 재고, 요청 업무의 0쓰기는 초기화 뒤부터임을 확인한다.
// 자료는 익명 합성 값. 서명 키는 시험 고정 바이트(환경변수 없음). 로컬 Postgres 전용 fixture만.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import postgres from 'postgres';
import { writeFileSync } from 'node:fs';
import { setupLocalDb } from '../setup-local-db.mjs';

process.env.AWW_DATABASE_URL = await setupLocalDb({ reset: true });

const h = vi.hoisted(() => ({
  locks: [] as string[][], broadcasts: 0, broadcastInTx: [] as boolean[],
  // A3 주입 손잡이: 알림 실패, 첫 훅 실패·다음 훅 횟수, persistHooks가 잠그지 않은 기존 레코드를 더함
  failBroadcast: false, failFirstHook: false, firstHookCalls: 0, nextHookCalls: 0, persistAdd: null as null | { table: string; id: string },
  /** 실제로 보낸 잠금 SQL(SELECT … FOR UPDATE)의 인자 순서 */ lockSql: [] as string[], captureSql: false,
}));
vi.mock('../../src/litpage/server/db.ts', async (orig) => {
  const real = await orig<typeof import('../../src/litpage/server/db.ts')>();
  return {
    ...real,
    lockRecords: (pointers: { table?: unknown; id?: unknown }[]) => {
      h.locks.push(pointers.filter((p) => typeof p?.table === 'string' && typeof p?.id === 'string').map((p) => `${p.table}:${p.id}`));
      return real.lockRecords(pointers);
    },
  };
});

// ── 3) 콜드 초기화 계측: 모듈을 불러오기 전의 빈 fixture를 별도 연결로 잰다 ─────────────────────
async function rawSnapshot(): Promise<Record<string, string>> {
  const sql = postgres(process.env.AWW_DATABASE_URL!, { max: 1, onnotice: () => {} });
  try {
    const tables = (await sql.unsafe("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE' ORDER BY 1")) as unknown as { t: string }[];
    const out: Record<string, string> = {};
    for (const { t } of tables) {
      const r = (await sql.unsafe(`SELECT count(*)::int AS n FROM "${t}"`)) as unknown as { n: number }[];
      out[t] = String(r[0].n);
    }
    return out;
  } finally {
    await sql.end();
  }
}
const cold: { before?: Record<string, string>; afterImport?: Record<string, string>; afterFirstCall?: Record<string, string>; firstStatus?: number } = {};
cold.before = await rawSnapshot();

let runtime: typeof import('../../src/server/runtime');
let db: typeof import('../../src/litpage/server/db.ts');
let files: typeof import('../../src/litpage/server/content/files.ts');
let ratelimit: typeof import('../../src/litpage/server/ratelimit.ts');
let records: typeof import('../../src/litpage/server/records.ts');
let importMod: typeof import('../../src/litpage/server/api/modules/import.ts');
let realtime: typeof import('../../src/litpage/server/realtime.ts');

const kim = { id: 'a9a9a9a9-a9a9-4a9a-8a9a-a9a9a9a9a9a9', email: 'effects-kim@example.com', name: '킴' };
const lee = { id: 'b9b9b9b9-b9b9-4b9b-8b9b-b9b9b9b9b9b9', email: 'effects-lee@example.com', name: '리' };
const ghost = { id: 'c9c9c9c9-c9c9-4c9c-8c9c-c9c9c9c9c9c9', email: 'effects-ghost@example.com', name: '유령' };
type M = typeof kim;
const KEY = new Uint8Array(32).fill(41);
const spaces = new Map<string, string>();
const sp = (m: M) => spaces.get(m.id)!;
/** commitHooks 기록: 몇 번 불렸고, 그때 트랜잭션 밖이었나 */
const hooks: { inTx: boolean; userId: string; changes: number }[] = [];

beforeAll(async () => {
  runtime = await import('../../src/server/runtime');
  db = await import('../../src/litpage/server/db.ts');
  files = await import('../../src/litpage/server/content/files.ts');
  ratelimit = await import('../../src/litpage/server/ratelimit.ts');
  records = await import('../../src/litpage/server/records.ts');
  importMod = await import('../../src/litpage/server/api/modules/import.ts');
  realtime = await import('../../src/litpage/server/realtime.ts');
  cold.afterImport = await rawSnapshot();
  // 첫 명령(아직 회원 레코드 없는 회원의 확정) — 실행기의 첫 초기화가 여기서 일어난다
  const first = await runtime.runRpc('commitLectureImport', { spaceId: 'x', url: 'x', name: 'a.csv', target: { kind: 'new' }, mapping: { title: '제목', date: '날짜' }, timeZone: 'Asia/Seoul', wallClock: false, token: 'x' }, ghost);
  cold.firstStatus = first.status;
  cold.afterFirstCall = await rawSnapshot();
  // 훅 순서: (가) 실패 주입용 첫 훅 → (나) 기록 훅 → (다) 다음 훅 횟수
  records.onCommit(() => {
    if (!h.failFirstHook) return;
    h.firstHookCalls++;
    throw new Error('주입한 훅 실패');
  });
  records.onCommit((info) => hooks.push({ inTx: db.inTransaction(), userId: info.userId, changes: info.changes.length }));
  records.onCommit(() => { if (h.failFirstHook) h.nextHookCalls++; });
  records.onBeforePersist((changed) => {
    if (!h.persistAdd) return;
    const rec0 = db.getRecord<any>(h.persistAdd.table as never, h.persistAdd.id);
    changed.set(`${h.persistAdd.table}:${h.persistAdd.id}`, { table: h.persistAdd.table as never, record: { ...rec0 }, spaceId: rec0?.space_id ?? null } as never);
  });
  const rt = realtime.realtime;
  const orig = rt.broadcastChanges.bind(rt);
  vi.spyOn(rt, 'broadcastChanges').mockImplementation((...args: Parameters<typeof orig>) => {
    h.broadcasts++;
    h.broadcastInTx.push(db.inTransaction());
    if (h.failBroadcast) throw new Error('주입한 알림 실패');
    return orig(...args);
  });
  // 실제로 보낸 잠금 SQL 기록(lockRecords 안의 SELECT … FOR UPDATE — 같은 db 객체를 쓴다)
  const prep = db.db.prepare.bind(db.db);
  (db.db as any).prepare = (sql: string) => {
    const st = prep(sql);
    if (!/FOR UPDATE/.test(sql) || !/tbl = \? AND id = \?/.test(sql)) return st;
    return new Proxy(st as object, {
      get(target: any, p) {
        if (p === 'all') return (...args: unknown[]) => { if (h.captureSql) h.lockSql.push(`${args[0]}\u0000${args[1]}`); return target.all(...args); };
        const v = target[p];
        return typeof v === 'function' ? v.bind(target) : v;
      },
    });
  };
  for (const m of [kim, lee]) {
    await runtime.runRpc('loadAccountData', {}, m);
    const r = await runtime.runRpc('createWorkspace', { name: `${m.name} 효과 시험` }, m);
    spaces.set(m.id, (r.body as any).spaceId ?? (r.body as any).space?.id ?? (r.body as any).id);
  }
});

beforeEach(() => {
  runtime.setLecturePreviewTestOverrides({ key: KEY });
  importMod.setLectureCommitTestHook(undefined);
  hooks.length = 0;
  h.locks.length = 0;
  h.broadcasts = 0;
  h.broadcastInTx.length = 0;
  Object.assign(h, { failBroadcast: false, failFirstHook: false, firstHookCalls: 0, nextHookCalls: 0, persistAdd: null, captureSql: false });
  h.lockSql.length = 0;
  for (const m of [kim, lee]) for (const k of [`lecture-preview:${m.id}`, `import:${m.id}`]) ratelimit.reset(k);
});

const csvOf = (rows: string[][]) => '﻿' + [['제목', '날짜'], ...rows].map((r) => r.join(',')).join('\r\n') + '\r\n';
const lessons = (n: number, tag: string) => Array.from({ length: n }, (_, i) => [`합성 효과${tag} ${i + 1}`, `2026년 6월 ${i + 1}일 오전 10:00 (GMT+9)`]);
const store = (m: M, text: string) => db.withRequestCache(() => files.storeFile('lecture.csv', Buffer.from(text, 'utf8'), m.id, sp(m), 'text/csv'));
const rec = <T = any>(table: string, id: string) => db.withRequestCache(() => db.getRecord<T>(table as never, id)) as T | undefined;
function snapshot(): Record<string, string> {
  const tables = db.db.prepare("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE' ORDER BY 1").all() as { t: string }[];
  const out: Record<string, string> = {};
  for (const { t } of tables) {
    const r = db.db.prepare(`SELECT count(*)::int AS n, md5(coalesce(string_agg(x::text, '|' ORDER BY x::text), '')) AS h FROM "${t}" x`).get() as { n: number; h: string };
    out[t] = `${r.n}:${r.h}`;
  }
  return out;
}
async function prepared(m: M, rows: string[][], target: Record<string, unknown> = { kind: 'new' }) {
  const f = store(m, csvOf(rows));
  const body = { spaceId: sp(m), url: f.url, name: 'lecture.csv', target, mapping: { title: '제목', date: '날짜' }, timeZone: 'Asia/Seoul', wallClock: false };
  const p = await runtime.runRpc('previewLectureImport', body, m);
  expect(p.status).toBe(200);
  return { ...body, token: (p.body as any).token as string };
}
const tableOf = (m: M) => (rec<any>('user_settings', m.id)?.settings?.aww_lecture_schedule_db ?? {})[sp(m)] as string | undefined;

describe('1) 성공 뒤 효과는 가장 바깥 COMMIT 뒤 정확히 한 번', () => {
  it('db.afterCommit: 밖에서는 바로, 안에서는 최외곽 COMMIT 뒤 한 번(안쪽 tx 끝에서는 아님), 되돌리면 0번, 실패한 효과가 다른 효과를 막지 않음', () => {
    const seen: string[] = [];
    db.afterCommit(() => seen.push('out'));
    expect(seen).toEqual(['out']);
    db.tx(() => {
      db.afterCommit(() => seen.push('a'));
      db.tx(() => db.afterCommit(() => { throw new Error('주입'); }));
      db.tx(() => db.afterCommit(() => seen.push('b')));
      expect(seen).toEqual(['out']); // 안쪽 tx가 끝나도 아직
    });
    expect(seen).toEqual(['out', 'a', 'b']);
    expect(() => db.tx(() => { db.afterCommit(() => seen.push('never')); throw new Error('되돌림'); })).toThrow('되돌림');
    db.tx(() => {}); // 다음 트랜잭션에 남은 효과가 새지 않는다
    expect(seen).toEqual(['out', 'a', 'b']);
  });

  it('확정 저장 성공(새 표): commitHooks·실시간 알림이 트랜잭션 밖에서 정확히 한 번', async () => {
    const body = await prepared(kim, lessons(3, ' 성공'));
    const r = await runtime.runRpc('commitLectureImport', body, kim);
    expect(r.status).toBe(200);
    expect(hooks).toHaveLength(1);
    expect(hooks[0]).toMatchObject({ inTx: false, userId: kim.id });
    expect(hooks[0].changes).toBeGreaterThanOrEqual(3 + 4); // 행 3 + 표 페이지·컬렉션·보기 2 (+공간 보기)
    expect(h.broadcasts).toBe(1);
    expect(h.broadcastInTx).toEqual([false]);
  });

  it('쓴 뒤 실패(주입) · 설정 다시 읽기 불일치(주입) → commitHooks·알림 0번, 활동 기록 포함 DB 0쓰기', async () => {
    const body = await prepared(lee, lessons(2, ' 실패'));
    for (const stage of ['afterApply', 'beforeReadback'] as const) {
      importMod.setLectureCommitTestHook((s, info) => {
        if (s !== stage) return;
        if (stage === 'afterApply') throw new Error('주입한 실패');
        const st = db.getRecord<any>('user_settings', info.uid);
        db.putRecord('user_settings', { ...st, version: st.version + 1, settings: { ...st.settings, aww_lecture_schedule_db: { [info.spaceId]: 'x' } } });
      });
      const before = snapshot();
      hooks.length = 0;
      h.broadcasts = 0;
      const r = await runtime.runRpc('commitLectureImport', body, lee);
      expect(r.status).toBe(500);
      expect(hooks).toHaveLength(0);
      expect(h.broadcasts).toBe(0);
      expect(snapshot()).toEqual(before); // activity 표 포함
    }
  });

  it('A3 알림 실패 격리: 확정 저장 200·행 저장, 첫 훅 실패 뒤에도 다음 훅까지 각 1회 — 직접 호출·mergeCsv도 같은 결과', async () => {
    h.failBroadcast = true;
    h.failFirstHook = true;
    const body = await prepared(lee, lessons(2, ' 알림실패'), tableOf(lee) ? { kind: 'table', blockId: tableOf(lee)! } : { kind: 'new' });
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const r = await runtime.runRpc('commitLectureImport', body, lee);
      expect(r.status).toBe(200);
      expect((r.body as any).written.rows).toBe(2);
      expect(h.broadcasts).toBe(1);
      expect(h.firstHookCalls).toBe(1);
      expect(hooks).toHaveLength(1);
      expect(h.nextHookCalls).toBe(1);
      // 고정 문구만 기록(주입한 오류 내용을 싣지 않는다)
      expect(err.mock.calls.some((c) => c[0] === '[realtime] broadcast after commit failed' && c.length === 1)).toBe(true);
      // 직접 호출(트랜잭션 밖)
      const id = '0000aaaa-0000-4000-8000-00000000aa05';
      const out = records.applyTransactions(lee.id, [{ id: 'tx-effects-5', spaceId: sp(lee), operations: [{ pointer: { table: 'block', id, spaceId: sp(lee) }, path: [], command: 'set', args: { id, type: 'text', parent_id: sp(lee), parent_table: 'space', space_id: sp(lee), alive: true } }] as any }] as any);
      expect(out.length).toBeGreaterThan(0);
      expect([h.broadcasts, h.firstHookCalls, hooks.length, h.nextHookCalls]).toEqual([2, 2, 2, 2]);
      // CSV 합치기 경로
      const f = store(lee, 'Name,Note\n가,1\n');
      const imp = await runtime.runRpc('importFiles', { spaceId: sp(lee), parent: { kind: 'private' }, files: [{ name: 'plain.csv', url: f.url }] }, lee);
      expect(imp.status).toBe(200);
      const g = store(lee, 'Name,Note\n나,2\n');
      const merge = await runtime.runRpc('mergeCsv', { blockId: (imp.body as any).pageIds[0], url: g.url, name: 'plain.csv' }, lee);
      expect(merge.status).toBe(200);
      expect([h.broadcasts, h.firstHookCalls, hooks.length, h.nextHookCalls]).toEqual([4, 4, 4, 4]);
    } finally {
      err.mockRestore();
    }
  });

  it('기존 호출자 보존: 트랜잭션 밖 applyTransactions는 돌아오기 전에 한 번, mergeCsv·importFiles도 한 번씩', async () => {
    const id = '0000aaaa-0000-4000-8000-00000000aa01';
    const out = records.applyTransactions(kim.id, [{ id: 'tx-effects-1', spaceId: sp(kim), operations: [{ pointer: { table: 'block', id, spaceId: sp(kim) }, path: [], command: 'set', args: { id, type: 'text', parent_id: sp(kim), parent_table: 'space', space_id: sp(kim), alive: true } } as any] }] as any);
    expect(out.length).toBeGreaterThan(0);
    expect(hooks).toHaveLength(1);
    expect(hooks[0].inTx).toBe(false);
    hooks.length = 0;
    const f = store(kim, 'Name,Note\n가,1\n나,2\n');
    const imp = await runtime.runRpc('importFiles', { spaceId: sp(kim), parent: { kind: 'private' }, files: [{ name: 'plain.csv', url: f.url }] }, kim);
    expect(imp.status).toBe(200);
    expect(hooks).toHaveLength(1);
    hooks.length = 0;
    const g = store(kim, 'Name,Note\n다,3\n');
    const merge = await runtime.runRpc('mergeCsv', { blockId: (imp.body as any).pageIds[0], url: g.url, name: 'plain.csv' }, kim);
    expect(merge.status).toBe(200);
    expect(hooks).toHaveLength(1);
    expect(hooks.every((x) => !x.inTx)).toBe(true);
  });
});

describe('2) 확정 저장의 실제 잠금 집합과 사전 잠금 계약', () => {
  it('합치기: lockRecords 호출 한 번, 실제로 보낸 잠금 SQL은 키 「table + NUL + id」 글자열 정렬 순(표 이름 block < collection < collection_view < space < space_view < user_settings, 같은 표 안은 id 순) — 새 행 id 없음, 안쪽에서 다시 잠그지 않음', async () => {
    const tableId = tableOf(kim)!;
    expect(tableId).toBeTruthy();
    const block = rec<any>('block', tableId);
    const body = await prepared(kim, lessons(4, ' 잠금'), { kind: 'table', blockId: tableId });
    h.locks.length = 0;
    h.captureSql = true;
    const r = await runtime.runRpc('commitLectureImport', body, kim);
    h.captureSql = false;
    expect(r.status).toBe(200);
    expect((r.body as any).written.rows).toBe(4);
    expect(h.locks).toHaveLength(1);
    const sv = (db.db.prepare("SELECT id FROM records WHERE tbl = 'space_view' AND data::text LIKE ?").get(`%${sp(kim)}%`) as { id: string }).id;
    const expectedSet = [`block\u0000${tableId}`, `collection\u0000${block.collection_id}`, ...block.view_ids.map((v: string) => `collection_view\u0000${v}`), `space\u0000${sp(kim)}`, `space_view\u0000${sv}`, `user_settings\u0000${kim.id}`];
    // 실제 SQL 순서 = 집합을 글자열 정렬한 순서(호출 때 넘긴 순서가 아니다)
    expect(h.lockSql).toEqual([...expectedSet].sort());
    const newRows = (db.db.prepare("SELECT id FROM records WHERE tbl = 'block' AND parent_id = ? AND alive = 1").all(block.collection_id) as { id: string }[]).map((x) => `block\u0000${x.id}`);
    expect(newRows.some((k) => h.lockSql.includes(k))).toBe(false);
  });

  it('prelocked: persistHooks가 잠그지 않은 기존 레코드를 더하면 전체 되돌림·0쓰기·효과 0', () => {
    const before = snapshot();
    const newId = '0000aaaa-0000-4000-8000-00000000aa04';
    h.persistAdd = { table: 'space', id: sp(lee) }; // 잠그지 않은(남의) 기존 공간 레코드
    expect(() => db.tx(() => {
      records.applyTransactions(kim.id, [{ id: 'tx-effects-4', spaceId: sp(kim), operations: [{ pointer: { table: 'block', id: newId, spaceId: sp(kim) }, path: [], command: 'set', args: { id: newId, type: 'text', parent_id: sp(kim), parent_table: 'space', space_id: sp(kim), alive: true } }] as any }] as any, undefined, { prelocked: new Set() });
    })).toThrow(/existing space record was not pre-locked/);
    h.persistAdd = null;
    expect(snapshot()).toEqual(before);
    expect(hooks).toHaveLength(0);
    expect(h.broadcasts).toBe(0);
    expect(rec('block', newId)).toBeUndefined();
  });

  it('prelocked: 잠그지 않은 기존 레코드를 쓰면 전체 되돌림·0쓰기·효과 0, 트랜잭션 밖에서 주면 거절', () => {
    const tableId = tableOf(kim)!;
    const block = rec<any>('block', tableId);
    const before = snapshot();
    const newId = '0000aaaa-0000-4000-8000-00000000aa02';
    expect(() => db.tx(() => {
      db.lockRecords([{ table: 'space', id: sp(kim) }]);
      records.applyTransactions(kim.id, [{ id: 'tx-effects-2', spaceId: sp(kim), operations: [
        { pointer: { table: 'block', id: newId, spaceId: sp(kim) }, path: [], command: 'set', args: { id: newId, type: 'text', parent_id: sp(kim), parent_table: 'space', space_id: sp(kim), alive: true } },
        { pointer: { table: 'block', id: tableId, spaceId: sp(kim) }, path: ['format', 'page_icon'], command: 'set', args: '📚' },
      ] as any }] as any, undefined, { prelocked: new Set([`space\u0000${sp(kim)}`]) });
    })).toThrow(/not pre-locked/);
    expect(snapshot()).toEqual(before);
    expect(hooks).toHaveLength(0);
    expect(rec<any>('block', tableId).format?.page_icon).toBe(block.format?.page_icon);
    expect(() => records.applyTransactions(kim.id, [] as any, undefined, { prelocked: new Set() })).toThrow(/outer transaction/);
  });

  it('prelocked: 새 레코드만 쓰는 것은 잠금 집합과 무관하게 된다(새 레코드는 잠글 대상이 없다)', () => {
    const newId = '0000aaaa-0000-4000-8000-00000000aa03';
    db.tx(() => {
      records.applyTransactions(kim.id, [{ id: 'tx-effects-3', spaceId: sp(kim), operations: [{ pointer: { table: 'block', id: newId, spaceId: sp(kim) }, path: [], command: 'set', args: { id: newId, type: 'text', parent_id: sp(kim), parent_table: 'space', space_id: sp(kim), alive: true } }] as any }] as any, undefined, { prelocked: new Set() });
      expect(hooks).toHaveLength(0); // 아직 COMMIT 전
    });
    expect(hooks).toHaveLength(1);
    expect(rec<any>('block', newId)?.alive).toBe(true);
  });
});

describe('3) 콜드 초기화와 요청 업무 0쓰기의 범위', () => {
  it('빈 fixture → 모듈 불러오기 → 첫 명령: 초기화가 쓰는 것을 따로 기록하고, 첫 확정 명령 자체(회원 없음 403)는 레코드를 만들지 않는다', () => {
    const changed = (a: Record<string, string>, b: Record<string, string>) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k]).sort();
    const importDiff = changed(cold.before!, cold.afterImport!);
    const firstDiff = changed(cold.afterImport!, cold.afterFirstCall!);
    // 계측 기록(보고의 근거) — COLD_INIT_OUT 경로가 주어지면 JSON으로 남긴다(시험 실행기는 콘솔을 보이지 않는다)
    const report = {
      moduleImport: importDiff.map((k) => `${k}:${cold.before![k] ?? '없음'}→${cold.afterImport![k] ?? '없음'}`),
      firstCall: firstDiff.map((k) => `${k}:${cold.afterImport![k] ?? '없음'}→${cold.afterFirstCall![k] ?? '없음'}`),
      tablesBefore: Object.keys(cold.before!).length,
      tablesAfter: Object.keys(cold.afterFirstCall!).length,
    };
    if (process.env.COLD_INIT_OUT) writeFileSync(process.env.COLD_INIT_OUT, JSON.stringify(report, null, 2));
    expect(cold.firstStatus).toBe(403);
    // 계측 결과(2026-11-21): 모듈 불러오기는 0변화(초기화는 첫 명령에서), 첫 명령의 초기화는 표 만들기(DDL)와 예약 작업 줄만 —
    // 행이 생긴 표는 scheduled_jobs 하나뿐이다. 요청 업무(이 확정 명령)가 쓴 줄은 없다
    expect(importDiff).toEqual([]);
    const withRows = Object.entries(cold.afterFirstCall!).filter(([, n]) => n !== '0').map(([t]) => t);
    expect(withRows).toEqual(['scheduled_jobs']);
    // 첫 명령은 회원·공간·설정·블록 레코드를 만들지 않는다(초기화가 만드는 것은 표 구조·예약 작업 같은 기반뿐)
    expect(cold.afterFirstCall!.records ?? '0').toBe(cold.afterImport!.records ?? '0');
    expect(rec('lit_user', ghost.id)).toBeUndefined();
  });

  it('초기화 뒤(따뜻한 상태) 같은 첫 명령을 다시 보내면 DB 전체가 그대로다 — 0쓰기 약속은 이 범위', async () => {
    const before = snapshot();
    const r = await runtime.runRpc('commitLectureImport', { spaceId: 'x', url: 'x', name: 'a.csv', target: { kind: 'new' }, mapping: { title: '제목', date: '날짜' }, timeZone: 'Asia/Seoul', wallClock: false, token: 'x' }, ghost);
    expect(r.status).toBe(403);
    expect(snapshot()).toEqual(before);
  });
});
