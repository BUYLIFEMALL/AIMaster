// 공간 도메인 중복 막기 1단계(2026-11-27 WS-SPACE-DOMAIN-UNIQUE, [역할: workspace] Claude-workspace, PLAN_20261125_SPACE_DOMAIN_UNIQUE §6)
// — 로컬 전용 fixture만. setSpaceDomain이 새 도메인 판정 잠금(pg_advisory_xact_lock)을 기다려 잡은 뒤 다시 확인하는지,
// createWorkspace가 다른 공간이 쓰거나(삭제 공간 포함) 다른 거래가 판정 중인 후보를 기다리지 않고 건너뛰는지,
// 기존 도메인 모양·삭제 공간 점유·소유자 권한 규칙이 그대로인지, 거래가 끝나면 advisory 잠금이 남지 않는지 확인한다.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import postgres from 'postgres';
import { setupLocalDb } from '../setup-local-db.mjs';

process.env.AWW_DATABASE_URL = await setupLocalDb({ reset: true });

let runtime: typeof import('../../src/server/runtime');
let db: typeof import('../../src/litpage/server/db.ts');
let seed: typeof import('../../src/litpage/server/seed.ts');
let ws: typeof import('../../src/litpage/server/api/modules/workspace.ts');
type M = { id: string; email: string; name: string };
const mk = (n: number, name: string): M => ({ id: `d${n}d${n}d${n}d${n}-d${n}d${n}-4d${n}d-8d${n}d-d${n}d${n}d${n}d${n}d${n}d${n}`, email: `domain-${n}@example.com`, name });
const sq = (v: string) => v.replace(/'/g, "''");
const KEY = (d: string) => `aww-space-domain:${d}`;
const URL = () => process.env.AWW_DATABASE_URL!;

beforeAll(async () => {
  runtime = await import('../../src/server/runtime');
  db = await import('../../src/litpage/server/db.ts');
  seed = await import('../../src/litpage/server/seed.ts');
  ws = await import('../../src/litpage/server/api/modules/workspace.ts');
});
afterEach(() => vi.restoreAllMocks());

const row = (tbl: string, id: string) => db.db.prepare('SELECT version, data FROM records WHERE tbl = ? AND id = ?').get(tbl, id) as { version: number; data: string } | undefined;
const dataOf = (tbl: string, id: string) => JSON.parse(row(tbl, id)!.data);
const member = (m: M) => db.withRequestCache(() => runtime.ensureMember(m));
const create = (uid: string, name: string) => db.withRequestCache(() => seed.createWorkspace(uid, name)).space;
const call = (name: string, uid: string, body: Record<string, unknown>) => db.withRequestCache(() => (ws.handlers as any)[name]({ userId: uid, ip: '127.0.0.1' }, body));
const spacesWith = (d: string) => (db.db.prepare(`SELECT id FROM records WHERE tbl = 'space' AND json_extract(data, '$.domain') = ?`).all(d) as { id: string }[]).map((r) => r.id).sort();
/** 다른 서버의 쓰기 흉내: space 도메인 칸을 바꾸고 version을 올린다 */
const setDomainSql = (spaceId: string, d: string) =>
  `UPDATE records SET version = version + 1, data = jsonb_set(jsonb_set(data::jsonb, '{domain}', to_jsonb('${sq(d)}'::text)), '{version}', to_jsonb(version + 1))::text WHERE tbl = 'space' AND id = '${spaceId}';`;
const markDeletedSql = (spaceId: string) =>
  `UPDATE records SET data = jsonb_set(data::jsonb, '{deleted_time}', to_jsonb(${Date.now()}))::text WHERE tbl = 'space' AND id = '${spaceId}';`;
const run = async (sql: string) => {
  const c = postgres(URL(), { max: 1, onnotice: () => {} });
  try { await c.unsafe(sql).simple(); } finally { await c.end(); }
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 키가 다른 연결에 잡혀 있을 때까지 기다린다(비대기 잠금이 실패하면 잡혀 있음) */
async function waitHeld(key: string) {
  const probe = postgres(URL(), { max: 1, onnotice: () => {} });
  try {
    for (let i = 0; i < 150; i++) {
      const r = (await probe.unsafe(`SELECT pg_try_advisory_xact_lock(hashtext('${sq(key)}')) AS ok`)) as unknown as { ok: boolean }[];
      if (!r[0].ok) return;
      await sleep(30);
    }
    throw new Error(`lock not held: ${key}`);
  } finally {
    await probe.end();
  }
}

/** 다른 연결이 도메인 키를 쥔 채 sql을 실행하고, 이 키를 기다리는 연결이 생기는지 서버에서 확인한 뒤(최대 약 10초) 커밋한다 */
function holdDomainUntilWaited(d: string, sql: string) {
  const other = postgres(URL(), { max: 1, onnotice: () => {} });
  const held = other.unsafe(`
    BEGIN;
    SELECT pg_advisory_xact_lock(hashtext('${sq(KEY(d))}'));
    ${sql}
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
      await other.end();
      return sets[sets.length - 1][0] as { seen: boolean; wait_type: string };
    },
  };
}

/** 다른 연결이 키들을 ms 동안 쥐고 있다가 커밋한다(생성 쪽은 기다리지 않아야 함) */
function holdDomainsFor(domains: string[], ms: number) {
  const other = postgres(URL(), { max: 1, onnotice: () => {} });
  const locks = domains.map((d) => `SELECT pg_advisory_xact_lock(hashtext('${sq(KEY(d))}'));`).join('\n');
  const held = other.unsafe(`BEGIN;\n${locks}\nSELECT pg_sleep(${ms / 1000});\nCOMMIT;`).simple().execute();
  return { async done() { await held; await other.end(); } };
}

/** Math.random이 slugDomain 4자리 접미로 지정 값을 내도록(그 뒤로는 실제 난수) */
function forceSuffixes(...suffixes: number[]) {
  const real = Math.random.bind(Math);
  const queue = suffixes.map((n) => (n - 1000 + 0.5) / 9000);
  vi.spyOn(Math, 'random').mockImplementation(() => (queue.length ? queue.shift()! : real()));
}

const A = mk(1, '갑');
const B = mk(2, '을');
const C = mk(3, '병');

describe('공간 도메인 중복 막기 1단계', () => {
  beforeAll(() => {
    member(A);
    member(B);
    member(C);
  });

  it('S1 기본 이름 공간의 도메인 모양은 그대로(바탕 workspace + 4자리)', () => {
    const s = create(A.id, '내 워크스페이스');
    expect(s.domain).toMatch(/^workspace\d{4}$/);
    const e = create(A.id, 'Acme Team');
    expect(e.domain).toMatch(/^acmeteam\d{4}$/);
  });

  it('S2 같은 도메인을 노리는 두 변경은 차례로 판정되어 하나만 저장된다(다른 서버가 판정 중이면 기다림)', async () => {
    const s1 = create(A.id, 'Race One');
    const s2 = create(B.id, 'Race Two');
    const hold = holdDomainUntilWaited('acme-race', setDomainSql(s2.id, 'acme-race'));
    await waitHeld(KEY('acme-race'));
    expect(() => call('setSpaceDomain', A.id, { spaceId: s1.id, domain: 'acme-race' })).toThrow(/already taken/);
    const sig = await hold.signal();
    expect(sig.seen).toBe(true);
    expect(sig.wait_type).toBe('Lock');
    expect(spacesWith('acme-race')).toEqual([s2.id]);
    expect(dataOf('space', s1.id).domain).toBe(s1.domain);
  });

  it('S3 생성은 다른 거래가 판정 중인 후보를 기다리지 않고 건너뛴다', async () => {
    const hold = holdDomainsFor(['workspace4821'], 2500);
    await waitHeld(KEY('workspace4821'));
    forceSuffixes(4821, 5003);
    const t0 = Date.now();
    const s = create(C.id, '내 워크스페이스');
    const took = Date.now() - t0;
    await hold.done();
    expect(s.domain).toBe('workspace5003');
    expect(took).toBeLessThan(2000);
  });

  it('S4 생성은 다른 공간(삭제된 공간 포함)이 쓰는 후보를 건너뛴다', async () => {
    const other = create(B.id, 'Taken Holder');
    await run(setDomainSql(other.id, 'workspace6111') + markDeletedSql(other.id));
    forceSuffixes(6111, 6222);
    const s = create(C.id, '새 공간');
    expect(s.domain).toBe('workspace6222');
    expect(spacesWith('workspace6111')).toEqual([other.id]);
  });

  it('S5 기본 후보가 모두 막히면 긴 접미(6자리) 한 번으로 만든다', async () => {
    const hold = holdDomainsFor(['workspace7001'], 2500);
    await waitHeld(KEY('workspace7001'));
    forceSuffixes(...Array(8).fill(7001));
    const s = create(C.id, '내 워크스페이스');
    await hold.done();
    expect(s.domain).toMatch(/^workspace[0-9a-z]{6}$/);
  });

  it('S6 삭제된 공간의 도메인은 계속 거부되고, 자기 도메인으로 다시 저장은 된다', async () => {
    const del = create(B.id, 'Deleted Owner');
    await run(setDomainSql(del.id, 'gone-space') + markDeletedSql(del.id));
    const s = create(A.id, 'Keeper');
    expect(() => call('setSpaceDomain', A.id, { spaceId: s.id, domain: 'gone-space' })).toThrow(/already taken/);
    expect(() => call('setSpaceDomain', A.id, { spaceId: s.id, domain: s.domain })).not.toThrow();
    call('setSpaceDomain', A.id, { spaceId: s.id, domain: 'keeper-new' });
    expect(dataOf('space', s.id).domain).toBe('keeper-new');
  });

  it('S7 이미 겹쳐 있는 도메인이면(자기 공간이 그중 하나여도) 다른 공간 기준으로 거부한다', async () => {
    const x = create(A.id, 'Dup X');
    const y = create(B.id, 'Dup Y');
    await run(setDomainSql(x.id, 'dup-both') + setDomainSql(y.id, 'dup-both'));
    const z = create(A.id, 'Dup Z');
    expect(() => call('setSpaceDomain', A.id, { spaceId: z.id, domain: 'dup-both' })).toThrow(/already taken/);
  });

  it('S8 소유자가 아니면 그대로 403', () => {
    const s = create(A.id, 'Owner Only');
    let err: any;
    try { call('setSpaceDomain', B.id, { spaceId: s.id, domain: 'not-mine' }); } catch (e) { err = e; }
    expect(err?.status ?? err?.code).toBeDefined();
    expect(String(err?.message)).toMatch(/owners|not a member|could not be found|403/i);
    expect(spacesWith('not-mine')).toEqual([]);
  });

  it('S9 거래가 끝나면 이번에 쓴 도메인 키가 모두 풀려 있다(다른 연결이 바로 잡을 수 있음)', async () => {
    await sleep(100);
    const used = ['acme-race', 'workspace4821', 'workspace5003', 'workspace6111', 'workspace6222', 'workspace7001', 'gone-space', 'keeper-new', 'dup-both', 'not-mine'];
    const c = postgres(URL(), { max: 1, onnotice: () => {} });
    try {
      // 참고 기록: 남아 있는 advisory 잠금(도메인 키가 아닌 앱의 다른 잠금일 수 있음 — 판정에는 쓰지 않음)
      const rest = await c.unsafe(`SELECT l.classid, l.objid, l.objsubid, l.mode, l.granted, left(coalesce(a.query, ''), 120) AS q FROM pg_locks l LEFT JOIN pg_stat_activity a ON a.pid = l.pid WHERE l.locktype = 'advisory'`);
      console.log('[S9] advisory locks still present:', JSON.stringify(rest));
      for (const d of used) {
        const r = (await c.unsafe(`SELECT pg_try_advisory_xact_lock(hashtext('${sq(KEY(d))}')) AS ok`)) as unknown as { ok: boolean }[];
        expect(r[0].ok, d).toBe(true);
      }
    } finally {
      await c.end();
    }
  });
});
