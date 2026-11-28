// 상위 페이지(조상) 판정 범위 잠금 — 접근 요청 결정·게스트 초대 결정 두 경로(2026-11-28 WS-ANCESTOR-LOCK-IMPLEMENT, Master `msg_2c43b85210c4`,
// [역할: workspace]). 로컬 전용 fixture만. 결정이 대상 page·space(FOR UPDATE)와 함께 상위 페이지·마지막 팀을 FOR SHARE로 잡아, 조상 권한·위치를
// 바꾸는 다른 거래가 커밋할 때까지 기다린 뒤 최신 값으로 판정하는지, 범위가 바뀌었거나 키가 한도를 넘으면 409·쓰기 0인지, 결정끼리는 공유
// 잠금이라 서로 막지 않는지 확인한다. 준비·잠금 대기 흉내는 detachMemberTx.test.ts와 같은 방식(그 파일은 건드리지 않음).
import { beforeAll, describe, expect, it } from 'vitest';
import postgres from 'postgres';
import { setupLocalDb } from '../setup-local-db.mjs';

process.env.AWW_DATABASE_URL = await setupLocalDb({ reset: true });

let runtime: typeof import('../../src/server/runtime');
let db: typeof import('../../src/litpage/server/db.ts');
let seed: typeof import('../../src/litpage/server/seed.ts');
let rq: typeof import('../../src/litpage/server/api/modules/requests.ts');
type M = { id: string; email: string; name: string };
const hex = (n: number) => n.toString(16).padStart(4, '0');
const mk = (n: number, name: string): M => ({ id: `a${hex(n)}aaa-aaaa-4aaa-8aaa-aaaaaaa${hex(n)}a`, email: `anc-${n}@example.com`, name });
const sq = (v: string) => v.replace(/'/g, "''");

beforeAll(async () => {
  runtime = await import('../../src/server/runtime');
  db = await import('../../src/litpage/server/db.ts');
  seed = await import('../../src/litpage/server/seed.ts');
  rq = await import('../../src/litpage/server/api/modules/requests.ts');
});

const row = (tbl: string, id: string) => db.db.prepare('SELECT version, data FROM records WHERE tbl = ? AND id = ?').get(tbl, id) as { version: number; data: string } | undefined;
const dataOf = (tbl: string, id: string) => JSON.parse(row(tbl, id)!.data);
const member = (m: M) => db.withRequestCache(() => runtime.ensureMember(m));
const decide = (uid: string, body: Record<string, unknown>) => db.withRequestCache(() => (rq.handlers as any).decideAccessRequest({ userId: uid, ip: '127.0.0.1' }, body));
const reqRow = (id: string) => db.db.prepare('SELECT status, role FROM access_requests WHERE id = ?').get(id) as { status: string; role: string | null };
const userPerm = (blockId: string, userId: string) =>
  ((dataOf('block', blockId).permissions ?? []) as any[]).find((p) => p.type === 'user_permission' && p.user_id === userId)?.role as string | undefined;
const setSql = (tbl: string, id: string, field: string, json: string) =>
  `UPDATE records SET version = version + 1, data = jsonb_set(jsonb_set(data::jsonb, '{${field}}', '${sq(json)}'::jsonb), '{version}', to_jsonb(version + 1))::text WHERE tbl = '${tbl}' AND id = '${id}';`;

async function exec(sql: string) {
  const other = postgres(process.env.AWW_DATABASE_URL!, { max: 1, onnotice: () => {} });
  try {
    await other.unsafe(sql).simple();
  } finally {
    await other.end();
  }
}

/** 다른 연결이 row를 FOR UPDATE로 쥔 채 updateSql을 실행하고, 우리 쪽이 그 줄을 기다리는 것을 서버에서 확인한 뒤 커밋한다 */
function holdRow(r: { tbl: string; id: string }, updateSql = '') {
  const other = postgres(process.env.AWW_DATABASE_URL!, { max: 1, onnotice: () => {} });
  const held = other.unsafe(`
    BEGIN;
    SELECT id FROM records WHERE tbl = '${r.tbl}' AND id = '${r.id}' FOR UPDATE;
    ${updateSql}
    CREATE TEMP TABLE lock_signal (seen boolean, wait_type text);
    DO $wait$
    DECLARE i int := 0; w record;
    BEGIN
      LOOP
        SELECT a.wait_event_type INTO w FROM pg_stat_activity a WHERE pg_backend_pid() = ANY(pg_blocking_pids(a.pid)) LIMIT 1;
        EXIT WHEN w.wait_event_type IS NOT NULL OR i >= 100;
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
      return sets[sets.length - 1][0] as { seen: boolean; wait_type: string | null };
    },
    async ready() {
      const probe = postgres(process.env.AWW_DATABASE_URL!, { max: 1, onnotice: () => {} });
      try {
        let free = [{}] as unknown[];
        for (let i = 0; i < 100 && free.length; i++) {
          free = await probe.unsafe(`SELECT id FROM records WHERE tbl = '${r.tbl}' AND id = '${r.id}' FOR UPDATE SKIP LOCKED`);
          if (free.length) await new Promise((res) => setTimeout(res, 30));
        }
        expect(free.length).toBe(0);
      } finally {
        await probe.end();
      }
    },
    end: () => other.end(),
  };
}

async function whileHeld(r: { tbl: string; id: string }, sql: string, fn: () => unknown) {
  const h = holdRow(r, sql);
  let res: any;
  let err: any;
  let sig: { seen: boolean; wait_type: string | null };
  try {
    await h.ready();
    try {
      res = await fn();
    } catch (e) {
      err = e;
    }
    sig = await h.signal();
  } finally {
    await h.end();
  }
  return { res, err, sig: sig! };
}

let seq = 0;
let nb = 0;
const bid = (tag: string) => `b${String(++nb).padStart(7, '0')}-0000-4000-8000-${tag.replace(/[^0-9a-f]/g, 'a').padEnd(12, 'a').slice(0, 12)}`;
const insertBlockSql = (b: Record<string, any>) =>
  `INSERT INTO records (tbl, id, version, space_id, parent_id, parent_table, alive, last_edited_time, data) VALUES ('block', '${b.id}', 1, '${b.space_id}', '${b.parent_id}', '${b.parent_table}', 1, ${Date.now()}, '${sq(JSON.stringify(b))}');`;
const page = (id: string, spaceId: string, parentId: string, parentTable: string, permissions: unknown[] = []) =>
  ({ id, version: 1, type: 'page', space_id: spaceId, parent_id: parentId, parent_table: parentTable, alive: true, properties: { title: [['페이지']] }, permissions });
// 빈 목록이면 공간 역할로 되돌아가므로(effectiveRole), 권한 회수는 결정자가 아닌 사람 한 줄만 남기는 방식으로 흉내 낸다
const OUTSIDER = '0000aaaa-0000-4000-8000-00000000ffff';
const up = (userId: string, role = 'editor') => ({ type: 'user_permission', role, user_id: userId, added_timestamp: 1 });

/**
 * 소유자·편집자·요청자가 있는 공간 + 공간 아래 조상 G(권한: 결정자 editor) → P(권한 없음) → 대상 X(권한 없음).
 * 결정자의 X 전체 권한은 G에서만 온다(조상을 고치면 판정이 바뀜). 요청자(공간 회원)는 X에 권한 없음.
 */
async function nested(tag: string, opts: { requesterFullOnG?: boolean } = {}) {
  const owner = mk(++seq, `소유-${tag}`);
  const editor = mk(++seq, `편집-${tag}`);
  member(owner);
  member(editor);
  const { space, team } = seed.createWorkspace(owner.id, `공간-${tag}`);
  db.withRequestCache(() => seed.addMember(space.id, editor.id, 'editor'));
  const G = bid(tag), P = bid(tag), X = bid(tag);
  const gPerms = [up(owner.id), ...(opts.requesterFullOnG ? [up(editor.id)] : [])];
  await exec(insertBlockSql(page(G, space.id, space.id, 'space', gPerms)) + insertBlockSql(page(P, space.id, G, 'block')) + insertBlockSql(page(X, space.id, P, 'block')));
  return { owner, editor, space, team, G, P, X };
}
let nr = 0;
async function pageRequest(spaceId: string, pageId: string, requesterId: string, kind = 'page_access') {
  const id = `anc-pr-${++nr}`;
  await exec(`INSERT INTO access_requests (id, kind, target_id, space_id, requester_id, message, role, status, created_time, data) VALUES ('${id}', '${kind}', '${pageId}', '${spaceId}', '${requesterId}', '', 'reader', 'pending', ${Date.now()}, NULL);`);
  return id;
}
async function guestRequest(spaceId: string, pageId: string, requesterId: string, email: string) {
  const id = `anc-gi-${++nr}`;
  await exec(`INSERT INTO access_requests (id, kind, target_id, space_id, requester_id, message, role, status, created_time, data) VALUES ('${id}', 'guest_invite', '${pageId}', '${spaceId}', '${requesterId}', '', 'reader', 'pending', ${Date.now()}, '${sq(JSON.stringify({ emails: [email] }))}');`);
  return id;
}

describe('A1 decisionScope — effectiveRole과 같은 범위', () => {
  it('A1-1 중첩 페이지: 조상 블록·공간만, 대상 자신은 빠짐', async () => {
    const f = await nested('a11');
    const s = db.withRequestCache(() => rq.decisionScope(f.X));
    const keys = s.pointers.map((p) => `${p.table}:${p.id}`).sort();
    expect(keys).toEqual([`block:${f.G}`, `block:${f.P}`, `space:${f.space.id}`].sort());
    expect(s.signature).toContain(`end:space:${f.space.id}`);
  });

  it('A1-2 팀 아래 페이지: 마지막 팀과 team_permission 팀이 들어감', async () => {
    const f = await nested('a12');
    const T = bid('a12');
    await exec(insertBlockSql(page(T, f.space.id, f.team.id, 'team', [{ type: 'team_permission', role: 'reader', team_id: f.team.id }])));
    const s = db.withRequestCache(() => rq.decisionScope(T));
    expect(s.pointers.filter((p) => p.table === 'team').map((p) => p.id)).toEqual([f.team.id]);
    expect(s.signature).toContain(`end:team:${f.team.id}`);
  });

  it('A1-3 끊긴 페이지(permissions_unlinked)는 그 위를 넣지 않음', async () => {
    const f = await nested('a13');
    await exec(setSql('block', f.P, 'permissions_unlinked', 'true'));
    const s = db.withRequestCache(() => rq.decisionScope(f.X));
    expect(s.pointers.map((p) => p.id)).not.toContain(f.G);
    expect(s.signature).toContain('end:unlinked');
  });
});

describe('A2 접근 요청 결정 — 조상 공유 잠금', () => {
  it('A2-1 중첩 페이지 승인은 그대로 성공(쓰기용 prelocked에 대상 page만 — 「not pre-locked」 오류 없음)', async () => {
    const f = await nested('a21');
    const requestId = await pageRequest(f.space.id, f.X, f.editor.id);
    const r = await decide(f.owner.id, { requestId, approve: true, role: 'reader' });
    expect(r).toMatchObject({ status: 'approved', role: 'reader' });
    expect(userPerm(f.X, f.editor.id)).toBe('reader');
  });

  it('A2-2 다른 거래가 조상 G를 쥔 채 결정자의 권한을 회수 → 결정은 G를 기다린 뒤 최신 권한으로 403·쓰기 0·요청 대기', async () => {
    const f = await nested('a22');
    const requestId = await pageRequest(f.space.id, f.X, f.editor.id);
    const xVer = row('block', f.X)!.version;
    const { err, sig } = await whileHeld({ tbl: 'block', id: f.G }, setSql('block', f.G, 'permissions', JSON.stringify([up(OUTSIDER, 'reader')])), () => decide(f.owner.id, { requestId, approve: true }));
    expect(sig).toEqual({ seen: true, wait_type: 'Lock' }); // 공유 잠금이 없으면 기다리지 않고 옛 권한으로 승인됨(변이 검출 지점)
    expect(err?.status).toBe(403);
    expect(row('block', f.X)!.version).toBe(xVer);
    expect(userPerm(f.X, f.editor.id)).toBeUndefined();
    expect(reqRow(requestId).status).toBe('pending');
  });

  it('A2-3 대기 중 중간 조상 P가 공간 바로 아래로 옮겨짐 → 범위 바뀜 409·쓰기 0·요청 대기', async () => {
    const f = await nested('a23');
    const requestId = await pageRequest(f.space.id, f.X, f.editor.id);
    const move = setSql('block', f.P, 'parent_table', '"space"') + setSql('block', f.P, 'parent_id', JSON.stringify(f.space.id)) + setSql('block', f.P, 'permissions', JSON.stringify([up(f.owner.id)]));
    const xVer = row('block', f.X)!.version;
    const { err, sig } = await whileHeld({ tbl: 'block', id: f.P }, move, () => decide(f.owner.id, { requestId, approve: true }));
    expect(sig.seen).toBe(true);
    expect(err?.status).toBe(409);
    expect(row('block', f.X)!.version).toBe(xVer);
    expect(reqRow(requestId).status).toBe('pending');
    // 다시 시도하면 새 범위로 성공
    const retry = await decide(f.owner.id, { requestId, approve: true });
    expect(retry).toMatchObject({ status: 'approved' });
  });

  it('A2-4 다른 거래가 조상 G를 FOR SHARE로 쥐고 있어도 결정은 기다리지 않음(결정끼리 서로 막지 않음)', async () => {
    const f = await nested('a24');
    const requestId = await pageRequest(f.space.id, f.X, f.editor.id);
    const other = postgres(process.env.AWW_DATABASE_URL!, { max: 1, onnotice: () => {} });
    try {
      await other.unsafe(`BEGIN; SELECT id FROM records WHERE tbl = 'block' AND id = '${f.G}' FOR SHARE;`).simple();
      const r = await decide(f.owner.id, { requestId, approve: true });
      expect(r).toMatchObject({ status: 'approved' });
      await other.unsafe('COMMIT;').simple();
    } finally {
      await other.end();
    }
  });

  it('A2-5 팀 아래 페이지: 다른 거래가 팀을 쥔 채 결정자를 팀에서 뺌 → 팀을 기다린 뒤 403·쓰기 0', async () => {
    const f = await nested('a25');
    const T = bid('a25');
    await exec(insertBlockSql(page(T, f.space.id, f.team.id, 'team')));
    await exec(setSql('team', f.team.id, 'settings', JSON.stringify({ ...(dataOf('team', f.team.id).settings ?? {}), type: 'closed' })));
    const requestId = await pageRequest(f.space.id, T, f.editor.id);
    const membership = (dataOf('team', f.team.id).membership ?? []).filter((m: any) => m.user_id !== f.owner.id);
    const tVer = row('block', T)!.version;
    const { err, sig } = await whileHeld({ tbl: 'team', id: f.team.id }, setSql('team', f.team.id, 'membership', JSON.stringify(membership)), () => decide(f.owner.id, { requestId, approve: true }));
    expect(sig).toEqual({ seen: true, wait_type: 'Lock' });
    expect(err?.status).toBe(403);
    expect(row('block', T)!.version).toBe(tVer);
    expect(reqRow(requestId).status).toBe('pending');
  });

  it('A2-6 조상 사슬이 한도(2,000 키)를 넘음 → 잠그기 전 409·쓰기 0·요청 대기', async () => {
    const f = await nested('a26');
    // 공간 아래 2,000단계 사슬(맨 위만 결정자 권한) — generate_series 한 문장으로 넣는다
    const ids = Array.from({ length: 2001 }, () => bid('a26'));
    const values = ids.map((id, i) => {
      const parent = i === 0 ? f.space.id : ids[i - 1];
      const b = page(id, f.space.id, parent, i === 0 ? 'space' : 'block', i === 0 ? [up(f.owner.id)] : []);
      return `('block', '${id}', 1, '${f.space.id}', '${parent}', '${i === 0 ? 'space' : 'block'}', 1, ${Date.now()}, '${sq(JSON.stringify(b))}')`;
    });
    await exec(`INSERT INTO records (tbl, id, version, space_id, parent_id, parent_table, alive, last_edited_time, data) VALUES ${values.join(',')};`);
    const leaf = ids[ids.length - 1];
    const requestId = await pageRequest(f.space.id, leaf, f.editor.id);
    const ver = row('block', leaf)!.version;
    let err: any;
    try {
      await decide(f.owner.id, { requestId, approve: true });
    } catch (e) {
      err = e;
    }
    expect(err?.status).toBe(409);
    expect(row('block', leaf)!.version).toBe(ver);
    expect(reqRow(requestId).status).toBe('pending');
  });

  it('A2-7 이미 결정된 요청은 범위가 바뀌었어도 예전처럼 already(쓰기 0) — 단일 결정 보장 유지', async () => {
    const f = await nested('a27');
    const requestId = await pageRequest(f.space.id, f.X, f.editor.id);
    await decide(f.owner.id, { requestId, approve: false });
    await exec(setSql('block', f.P, 'parent_table', '"space"') + setSql('block', f.P, 'parent_id', JSON.stringify(f.space.id)));
    const r = await decide(f.owner.id, { requestId, approve: true });
    expect(r).toMatchObject({ status: 'denied', already: true });
  });
});

describe('A3 게스트 초대 결정 — 조상 공유 잠금', () => {
  it('A3-1 중첩 페이지 승인 성공(요청자 전체 권한은 G에서 옴)', async () => {
    const f = await nested('a31', { requesterFullOnG: true });
    const requestId = await guestRequest(f.space.id, f.X, f.editor.id, `g-a31-${seq}@guestmail.test`);
    const r = await decide(f.owner.id, { requestId, approve: true });
    expect(r).toMatchObject({ status: 'approved' });
  });

  it('A3-2 다른 거래가 G를 쥔 채 요청자의 전체 권한을 회수 → G를 기다린 뒤 거부·쓰기 0·요청 대기', async () => {
    const f = await nested('a32', { requesterFullOnG: true });
    const requestId = await guestRequest(f.space.id, f.X, f.editor.id, `g-a32-${seq}@guestmail.test`);
    const xVer = row('block', f.X)!.version;
    const { err, sig } = await whileHeld({ tbl: 'block', id: f.G }, setSql('block', f.G, 'permissions', JSON.stringify([up(f.owner.id)])), () => decide(f.owner.id, { requestId, approve: true }));
    expect(sig).toEqual({ seen: true, wait_type: 'Lock' });
    expect(String(err?.message)).toContain('no longer has full access');
    expect(row('block', f.X)!.version).toBe(xVer);
    expect(reqRow(requestId).status).toBe('pending');
  });

  it('A3-3 대기 중 P가 옮겨짐 → 409·쓰기 0·요청 대기', async () => {
    const f = await nested('a33', { requesterFullOnG: true });
    const requestId = await guestRequest(f.space.id, f.X, f.editor.id, `g-a33-${seq}@guestmail.test`);
    const move = setSql('block', f.P, 'parent_table', '"space"') + setSql('block', f.P, 'parent_id', JSON.stringify(f.space.id));
    const { err, sig } = await whileHeld({ tbl: 'block', id: f.P }, move, () => decide(f.owner.id, { requestId, approve: true }));
    expect(sig.seen).toBe(true);
    expect(err?.status).toBe(409);
    expect(reqRow(requestId).status).toBe('pending');
  });
});
