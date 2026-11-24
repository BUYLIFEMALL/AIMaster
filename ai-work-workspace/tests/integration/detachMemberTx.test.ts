// 회원 내보내기·나가기·워크스페이스 삭제의 거래화·잠금(2026-11-24 WS-USER-ROOT-SPACE-VIEWS 2단계, [역할: workspace])
// — 로컬 전용 fixture만. workspace.ts detachMemberLocked·deleteWorkspace가 space를 먼저 실제로 잠그고, 잠근 뒤 최신 값으로
// 권한·소유자 수를 다시 판정하고, team·user_root·space_view를 잠근 뒤 최신 값으로 정리하는지, 중간 실패 때 전부 되돌리는지 확인한다.
import { beforeAll, describe, expect, it } from 'vitest';
import postgres from 'postgres';
import { setupLocalDb } from '../setup-local-db.mjs';

process.env.AWW_DATABASE_URL = await setupLocalDb({ reset: true });

let runtime: typeof import('../../src/server/runtime');
let db: typeof import('../../src/litpage/server/db.ts');
let seed: typeof import('../../src/litpage/server/seed.ts');
let ws: typeof import('../../src/litpage/server/api/modules/workspace.ts');
type M = { id: string; email: string; name: string };
const mk = (n: number, name: string): M => ({ id: `e${n}e${n}e${n}e${n}-e${n}e${n}-4e${n}e-8e${n}e-e${n}e${n}e${n}e${n}e${n}e${n}`, email: `detach-${n}@example.com`, name });
const sq = (v: string) => v.replace(/'/g, "''");

beforeAll(async () => {
  runtime = await import('../../src/server/runtime');
  db = await import('../../src/litpage/server/db.ts');
  seed = await import('../../src/litpage/server/seed.ts');
  ws = await import('../../src/litpage/server/api/modules/workspace.ts');
});

const row = (tbl: string, id: string) => db.db.prepare('SELECT version, data FROM records WHERE tbl = ? AND id = ?').get(tbl, id) as { version: number; data: string } | undefined;
const dataOf = (tbl: string, id: string) => JSON.parse(row(tbl, id)!.data);
const member = (m: M) => db.withRequestCache(() => runtime.ensureMember(m));
const call = (name: string, uid: string, body: Record<string, unknown>) => db.withRequestCache(() => (ws.handlers as any)[name]({ userId: uid, ip: '127.0.0.1' }, body));
const permIds = (spaceId: string) => (dataOf('space', spaceId).permissions ?? []).map((p: any) => p.user_id);
const svOf = (userId: string, spaceId: string) => (dataOf('user_root', userId).space_views as string[]).map((id) => dataOf('space_view', id)).find((v: any) => v.space_id === spaceId);

/** jsonb 배열 칸에 값을 덧붙이고 열·데이터 version을 함께 올리는 SQL(다른 서버의 쓰기 흉내) */
const appendSql = (tbl: string, id: string, field: string, json: string) =>
  `UPDATE records SET version = version + 1, data = jsonb_set(jsonb_set(data::jsonb, '{${field}}', COALESCE(data::jsonb->'${field}', '[]'::jsonb) || '${sq(json)}'::jsonb), '{version}', to_jsonb(version + 1))::text WHERE tbl = '${tbl}' AND id = '${id}';`;
/** 칸 값을 통째로 바꾸는 SQL */
const setSql = (tbl: string, id: string, field: string, json: string) =>
  `UPDATE records SET version = version + 1, data = jsonb_set(jsonb_set(data::jsonb, '{${field}}', '${sq(json)}'::jsonb), '{version}', to_jsonb(version + 1))::text WHERE tbl = '${tbl}' AND id = '${id}';`;
const insertSvSql = (svId: string, spaceId: string, userId: string) => {
  const data = { id: svId, version: 1, space_id: spaceId, parent_id: userId, parent_table: 'user_root', alive: true, private_pages: [], bookmarked_pages: [], joined_teams: [], settings: {} };
  return `INSERT INTO records (tbl, id, version, space_id, parent_id, parent_table, alive, last_edited_time, data) VALUES ('space_view', '${svId}', 1, '${spaceId}', '${userId}', 'user_root', 1, ${Date.now()}, '${sq(JSON.stringify(data))}');`;
};

/** 다른 연결이 rows를 FOR UPDATE로 쥔 채 updateSql을 실행하고, 우리 쪽 대기를 서버에서 확인한 뒤 커밋한다(1단계 시험과 같은 방식) */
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

async function exec(sql: string) {
  const other = postgres(process.env.AWW_DATABASE_URL!, { max: 1, onnotice: () => {} });
  try {
    await other.unsafe(sql).simple();
  } finally {
    await other.end();
  }
}

/** 지정한 행이 쓰일 때 오류를 내는 트리거(중간 실패 흉내) */
async function withFailTrigger(tbl: string, id: string, fn: () => void | Promise<void>) {
  await exec(`
    CREATE OR REPLACE FUNCTION aww_dmt_fail() RETURNS trigger AS $f$
    BEGIN
      IF NEW.tbl = '${tbl}' AND NEW.id = '${id}' THEN RAISE EXCEPTION 'injected'; END IF;
      RETURN NEW;
    END $f$ LANGUAGE plpgsql;
    DROP TRIGGER IF EXISTS aww_dmt_fail ON records;
    CREATE TRIGGER aww_dmt_fail BEFORE INSERT OR UPDATE ON records FOR EACH ROW EXECUTE FUNCTION aww_dmt_fail();
  `);
  try {
    await fn();
  } finally {
    await exec('DROP TRIGGER IF EXISTS aww_dmt_fail ON records; DROP FUNCTION IF EXISTS aww_dmt_fail();');
  }
}

let seq = 0;
/** 소유자 하나와 편집자 하나가 있는 워크스페이스 */
function fixture(tag: string) {
  const owner = mk(++seq, `소유-${tag}`);
  const editor = mk(++seq, `편집-${tag}`);
  member(owner);
  member(editor);
  const { space, team } = seed.createWorkspace(owner.id, `공간-${tag}`);
  db.withRequestCache(() => seed.addMember(space.id, editor.id, 'editor'));
  return { owner, editor, space, team };
}
/** 새 회원을 만들어 같은 공간에 넣는다 */
function joinNew(spaceId: string, tag: string, role = 'editor') {
  const m = mk(++seq, tag);
  member(m);
  db.withRequestCache(() => seed.addMember(spaceId, m.id, role));
  return m;
}

describe('C1 내보내기·나가기 — 잠근 뒤 최신 값으로 정리', () => {
  it('D1 기본 내보내기: 권한·팀 멤버·사이드바 항목이 빠지고 space_view는 죽은 표시', () => {
    const { owner, editor, space, team } = fixture('d1');
    const sv = svOf(editor.id, space.id);
    call('removeMember', owner.id, { spaceId: space.id, userId: editor.id });
    expect(permIds(space.id)).not.toContain(editor.id);
    expect(dataOf('team', team.id).membership.map((x: any) => x.user_id)).not.toContain(editor.id);
    expect(dataOf('user_root', editor.id).space_views).not.toContain(sv.id);
    expect(dataOf('user_root', editor.id).left_spaces).toContain(space.id);
    expect(dataOf('space_view', sv.id).alive).toBe(false);
  });

  it('D2 다른 연결이 space를 쥔 채 새 회원 권한을 넣고 커밋 → 대기 뒤 그 권한 보존', async () => {
    const { owner, editor, space } = fixture('d2');
    const third = mk(++seq, '셋째-d2');
    member(third);
    const perm = JSON.stringify([{ type: 'user_permission', role: 'editor', user_id: third.id, added_timestamp: 1 }]);
    const h = holdRows([{ tbl: 'space', id: space.id }], appendSql('space', space.id, 'permissions', perm));
    try {
      await h.ready();
      call('removeMember', owner.id, { spaceId: space.id, userId: editor.id });
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    expect(permIds(space.id)).toEqual(expect.arrayContaining([owner.id, third.id]));
    expect(permIds(space.id)).not.toContain(editor.id);
  });

  it('D3 다른 연결이 team을 쥔 채 새 팀 멤버를 넣고 커밋 → 대기 뒤 그 팀 멤버 보존', async () => {
    const { owner, editor, space, team } = fixture('d3');
    const third = mk(++seq, '셋째-d3');
    member(third);
    const mem = JSON.stringify([{ user_id: third.id, role: 'member', added_time: 1 }]);
    const h = holdRows([{ tbl: 'team', id: team.id }], appendSql('team', team.id, 'membership', mem));
    try {
      await h.ready();
      call('removeMember', owner.id, { spaceId: space.id, userId: editor.id });
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    const members = dataOf('team', team.id).membership.map((x: any) => x.user_id);
    expect(members).toContain(third.id);
    expect(members).not.toContain(editor.id);
  });

  it('D4 다른 연결이 대상 user_root를 쥔 채 다른 사이드바 항목을 넣고 커밋 → 대기 뒤 그 항목 보존', async () => {
    const { owner, editor, space } = fixture('d4');
    const sv = svOf(editor.id, space.id);
    const h = holdRows([{ tbl: 'user_root', id: editor.id }], appendSql('user_root', editor.id, 'space_views', '["sv-other-d4"]'));
    try {
      await h.ready();
      call('removeMember', owner.id, { spaceId: space.id, userId: editor.id });
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    const svs = dataOf('user_root', editor.id).space_views as string[];
    expect(svs).toContain('sv-other-d4');
    expect(svs).not.toContain(sv.id);
  });

  it('D5 다른 연결이 둘째 소유자를 빼고 커밋하는 사이 첫 소유자가 나가기 → 잠근 뒤 재판정으로 거부(소유자 0명 방지)', async () => {
    const { owner, editor, space } = fixture('d5');
    const second = joinNew(space.id, '둘째소유-d5', 'owner');
    const without = dataOf('space', space.id).permissions.filter((p: any) => p.user_id !== second.id);
    const h = holdRows([{ tbl: 'space', id: space.id }], setSql('space', space.id, 'permissions', JSON.stringify(without)));
    let err: unknown;
    try {
      await h.ready();
      try {
        call('leaveSpace', owner.id, { spaceId: space.id });
      } catch (e) {
        err = e;
      }
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    expect(String((err as Error)?.message)).toContain('Make someone else a workspace owner');
    expect(permIds(space.id)).toEqual(expect.arrayContaining([owner.id, editor.id]));
    expect(svOf(owner.id, space.id).alive).toBe(true);
  });

  it('D6 team 저장 중 실패 → 권한·사이드바·space_view 모두 되돌림(반쪽 저장 없음)', async () => {
    const { owner, editor, space, team } = fixture('d6');
    const before = { space: row('space', space.id)!.version, root: row('user_root', editor.id)!.version, team: row('team', team.id)!.version };
    const sv = svOf(editor.id, space.id);
    await withFailTrigger('team', team.id, () => {
      expect(() => call('removeMember', owner.id, { spaceId: space.id, userId: editor.id })).toThrow();
    });
    expect(permIds(space.id)).toContain(editor.id);
    expect(row('space', space.id)!.version).toBe(before.space);
    expect(row('user_root', editor.id)!.version).toBe(before.root);
    expect(row('team', team.id)!.version).toBe(before.team);
    expect(dataOf('space_view', sv.id).alive).toBe(true);
  });
});

describe('C2 워크스페이스 삭제 — 최신 회원 전원을 한 거래로', () => {
  it('D7 다른 연결이 space를 쥔 채 새 회원을 가입시키고 커밋 → 삭제가 그 회원까지 정리', async () => {
    const { owner, editor, space } = fixture('d7');
    const late = mk(++seq, '늦게-d7');
    member(late);
    const perm = JSON.stringify([{ type: 'user_permission', role: 'editor', user_id: late.id, added_timestamp: 1 }]);
    const h = holdRows([{ tbl: 'space', id: space.id }],
      insertSvSql('sv-late-d7', space.id, late.id)
      + appendSql('user_root', late.id, 'space_views', '["sv-late-d7"]')
      + appendSql('space', space.id, 'permissions', perm));
    try {
      await h.ready();
      call('deleteWorkspace', owner.id, { spaceId: space.id, confirmName: `공간-d7` });
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    const s = dataOf('space', space.id);
    expect(s.deleted_time).toBeTruthy();
    expect(s.permissions).toEqual([]);
    expect(dataOf('space_view', 'sv-late-d7').alive).toBe(false);
    expect(dataOf('user_root', late.id).space_views).not.toContain('sv-late-d7');
    expect(dataOf('user_root', editor.id).left_spaces).toContain(space.id);
  });

  it('D8 다른 연결이 소유자 역할을 편집자로 바꾸고 커밋하는 사이 삭제 → 잠근 뒤 재판정으로 거부', async () => {
    const { owner, space } = fixture('d8');
    const demoted = dataOf('space', space.id).permissions.map((p: any) => (p.user_id === owner.id ? { ...p, role: 'editor' } : p));
    const h = holdRows([{ tbl: 'space', id: space.id }], setSql('space', space.id, 'permissions', JSON.stringify(demoted)));
    let err: unknown;
    try {
      await h.ready();
      try {
        call('deleteWorkspace', owner.id, { spaceId: space.id, confirmName: `공간-d8` });
      } catch (e) {
        err = e;
      }
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    expect(String((err as Error)?.message)).toContain('Only workspace owners can delete');
    expect(dataOf('space', space.id).deleted_time).toBeFalsy();
  });

  it('D9 둘째 회원 정리 중 실패 → 삭제 표시·첫 회원 정리 모두 되돌림', async () => {
    const { owner, editor, space } = fixture('d9');
    const before = row('space', space.id)!.version;
    await withFailTrigger('user_root', editor.id, () => {
      expect(() => call('deleteWorkspace', owner.id, { spaceId: space.id, confirmName: `공간-d9` })).toThrow();
    });
    expect(row('space', space.id)!.version).toBe(before);
    expect(dataOf('space', space.id).deleted_time).toBeFalsy();
    expect(svOf(owner.id, space.id).alive).toBe(true);
  });

  it('D10 이미 삭제된 공간을 계정 삭제 경로가 다시 지우면 아무것도 쓰지 않음', () => {
    const { owner, space } = fixture('d10');
    call('deleteWorkspace', owner.id, { spaceId: space.id, confirmName: `공간-d10` });
    const v = row('space', space.id)!.version;
    db.withRequestCache(() => ws.deleteWorkspace(dataOf('space', space.id), owner.id));
    expect(row('space', space.id)!.version).toBe(v);
  });
});

describe('C3 임시 회원 만료 — 후보 목록 뒤 잠근 값으로 재확인', () => {
  const withExpiry = (spaceId: string, userId: string, at: number) =>
    dataOf('space', spaceId).permissions.map((p: any) => (p.user_id === userId ? { ...p, expires_at: at } : p));

  it('D11 기한이 지난 임시 회원은 정리(권한·space_view·팀)', async () => {
    const { editor, space, team } = fixture('d11');
    await exec(setSql('space', space.id, 'permissions', JSON.stringify(withExpiry(space.id, editor.id, 1000))));
    db.withRequestCache(() => ws.expireTemporaryMembers(5000));
    expect(permIds(space.id)).not.toContain(editor.id);
    expect(dataOf('team', team.id).membership.map((x: any) => x.user_id)).not.toContain(editor.id);
  });

  it('D12 다른 연결이 space를 쥔 채 기한을 늘리고 커밋 → 대기 뒤 정리하지 않음(옛 목록으로 내보내지 않음)', async () => {
    const { owner, editor, space } = fixture('d12');
    await exec(setSql('space', space.id, 'permissions', JSON.stringify(withExpiry(space.id, editor.id, 1000))));
    const h = holdRows([{ tbl: 'space', id: space.id }], setSql('space', space.id, 'permissions', JSON.stringify(withExpiry(space.id, editor.id, 9_000_000_000_000))));
    try {
      await h.ready();
      db.withRequestCache(() => ws.expireTemporaryMembers(5000));
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    expect(permIds(space.id)).toEqual(expect.arrayContaining([owner.id, editor.id]));
    expect(svOf(editor.id, space.id).alive).toBe(true);
  });
});

describe('C4 도메인 가입 요청 — space 잠금 뒤 최신 값에 덧붙임', () => {
  const requests = (spaceId: string) => (dataOf('space', spaceId).settings?.member_requests ?? []) as { emails: string[] }[];

  it('D13 요청은 한 번만 쌓이고 같은 이메일을 다시 보내면 쓰기 0', async () => {
    const { space } = fixture('d13');
    const asker = mk(++seq, '요청-d13');
    member(asker);
    const dj = await import('../../src/litpage/server/domainJoin.ts');
    db.withRequestCache(() => dj.requestDomainMembership(space, asker.id, asker.email));
    const v = row('space', space.id)!.version;
    db.withRequestCache(() => dj.requestDomainMembership(space, asker.id, asker.email.toUpperCase()));
    expect(requests(space.id).filter((r) => r.emails.includes(asker.email))).toHaveLength(1);
    expect(row('space', space.id)!.version).toBe(v);
  });

  it('D14 다른 연결이 space를 쥔 채 새 회원 권한을 넣고 커밋 → 대기 뒤 권한과 요청 둘 다 남음', async () => {
    const { owner, space } = fixture('d14');
    const asker = mk(++seq, '요청-d14');
    const third = mk(++seq, '셋째-d14');
    member(asker);
    member(third);
    const dj = await import('../../src/litpage/server/domainJoin.ts');
    const perm = JSON.stringify([{ type: 'user_permission', role: 'editor', user_id: third.id, added_timestamp: 1 }]);
    const stale = dataOf('space', space.id);
    const h = holdRows([{ tbl: 'space', id: space.id }], appendSql('space', space.id, 'permissions', perm));
    try {
      await h.ready();
      db.withRequestCache(() => dj.requestDomainMembership(stale, asker.id, asker.email));
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    expect(permIds(space.id)).toEqual(expect.arrayContaining([owner.id, third.id]));
    expect(requests(space.id).some((r) => r.emails.includes(asker.email))).toBe(true);
  });
});

describe('C5 MCP 클라이언트 정책 — space 잠금 뒤 최신 정책으로 계산', () => {
  const approvedKeys = (spaceId: string) => ((dataOf('space', spaceId).settings?.mcp_clients_approved ?? []) as { key: string }[]).map((a) => a.key);
  /** settings 안 배열(mcp_clients_approved)에 항목을 덧붙이는 SQL(다른 관리자의 동시 승인 흉내) */
  const approveSql = (spaceId: string, key: string) => {
    const item = JSON.stringify([{ key, name: key, approved_by: 'other', approved_time: 1 }]);
    return `UPDATE records SET version = version + 1, data = jsonb_set(jsonb_set(data::jsonb, '{settings,mcp_clients_approved}', COALESCE(data::jsonb #> '{settings,mcp_clients_approved}', '[]'::jsonb) || '${sq(item)}'::jsonb), '{version}', to_jsonb(version + 1))::text WHERE tbl = 'space' AND id = '${spaceId}';`;
  };
  const mcp = () => import('../../src/litpage/server/ai/litMcp.ts');

  it('D15 다른 관리자가 승인을 넣고 커밋하는 사이 승인 → 대기 뒤 둘 다 남음', async () => {
    const { owner, space } = fixture('d15');
    const m = await mcp();
    const h = holdRows([{ tbl: 'space', id: space.id }], approveSql(space.id, 'cursor'));
    let n = 0;
    try {
      await h.ready();
      n = db.withRequestCache(() => m.approveClients(owner.id, space.id, ['claude']));
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    expect(n).toBe(1);
    expect(approvedKeys(space.id)).toEqual(expect.arrayContaining(['cursor', 'claude']));
  });

  it('D16 다른 관리자가 「승인된 클라이언트만」을 켜고 커밋하는 사이 이름 변경 → 켜짐 보존', async () => {
    const { owner, space } = fixture('d16');
    const m = await mcp();
    db.withRequestCache(() => m.approveClients(owner.id, space.id, ['claude']));
    const h = holdRows([{ tbl: 'space', id: space.id }], setSql('space', space.id, 'settings,mcp_clients_restricted', 'true'));
    try {
      await h.ready();
      db.withRequestCache(() => m.renameClient(owner.id, space.id, 'claude', '우리 클로드'));
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    const st = dataOf('space', space.id).settings;
    expect(st.mcp_clients_restricted).toBe(true);
    expect(st.mcp_client_names.claude).toBe('우리 클로드');
  });

  it('D17 다른 관리자가 승인을 넣고 커밋하는 사이 다른 승인 제거 → 새 승인은 남고 대상만 빠짐', async () => {
    const { owner, space } = fixture('d17');
    const m = await mcp();
    db.withRequestCache(() => m.approveClients(owner.id, space.id, ['claude']));
    const h = holdRows([{ tbl: 'space', id: space.id }], approveSql(space.id, 'github'));
    try {
      await h.ready();
      db.withRequestCache(() => m.removeApprovedClient(owner.id, space.id, 'claude'));
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    expect(approvedKeys(space.id)).toContain('github');
    expect(approvedKeys(space.id)).not.toContain('claude');
  });

  it('D18 다른 연결이 소유자를 편집자로 바꾸고 커밋하는 사이 제한 켜기 → 잠근 뒤 재확인으로 거부·쓰기 0', async () => {
    const { owner, space } = fixture('d18');
    const m = await mcp();
    const demoted = dataOf('space', space.id).permissions.map((p: any) => (p.user_id === owner.id ? { ...p, role: 'editor' } : p));
    const h = holdRows([{ tbl: 'space', id: space.id }], setSql('space', space.id, 'permissions', JSON.stringify(demoted)));
    let err: unknown;
    try {
      await h.ready();
      try {
        db.withRequestCache(() => m.setClientRestriction(owner.id, space.id, true));
      } catch (e) {
        err = e;
      }
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    expect(String((err as Error)?.message)).toContain('Only workspace owners');
    expect(dataOf('space', space.id).settings?.mcp_clients_restricted).not.toBe(true);
  });
});

describe('C6 회원·업그레이드 요청과 팀 초대 링크 가입 — space 잠금 뒤 최신 값으로 (WS-MEMBER-REQUESTS-LOCK)', () => {
  const memberReqs = (spaceId: string) => (dataOf('space', spaceId).settings?.member_requests ?? []) as { id: string; emails: string[] }[];
  const upgradeReqs = (spaceId: string) => (dataOf('space', spaceId).settings?.upgrade_requests ?? []) as { id: string; plan: string }[];
  /** settings 안 배열 칸에 항목을 덧붙이는 SQL(다른 서버의 동시 요청 흉내) */
  const settingsAppendSql = (spaceId: string, field: string, json: string) =>
    `UPDATE records SET version = version + 1, data = jsonb_set(jsonb_set(data::jsonb, '{settings,${field}}', COALESCE(data::jsonb#>'{settings,${field}}', '[]'::jsonb) || '${sq(json)}'::jsonb, true), '{version}', to_jsonb(version + 1))::text WHERE tbl = 'space' AND id = '${spaceId}';`;
  const reqJson = (id: string, email: string, by: string) => JSON.stringify([{ id, emails: [email], requested_by: by, created_time: 1 }]);
  const mcall = async (name: string, uid: string, body: Record<string, unknown>) => {
    const ms = await import('../../src/litpage/server/api/modules/membership.ts');
    return db.withRequestCache(() => (ms.handlers as any)[name]({ userId: uid, ip: '127.0.0.1' }, body));
  };
  /** 편집자를 팀 멤버에서 빼 둔다(초대 링크로 다시 들어오게) */
  async function leaveTeamOnly(teamId: string, ownerId: string) {
    const owners = (dataOf('team', teamId).membership ?? []).filter((x: any) => x.user_id === ownerId);
    await exec(setSql('team', teamId, 'membership', JSON.stringify(owners)));
  }
  const teamIds = (teamId: string) => (dataOf('team', teamId).membership ?? []).map((x: any) => x.user_id);

  it('D19 다른 연결이 회원 요청을 넣고 커밋하는 사이 회원 요청 등록 → 대기 뒤 둘 다 남음', async () => {
    const { owner, editor, space } = fixture('d19');
    const h = holdRows([{ tbl: 'space', id: space.id }], settingsAppendSql(space.id, 'member_requests', reqJson('req-d19-other', 'other-d19@example.com', owner.id)));
    try {
      await h.ready();
      call('requestMembers', editor.id, { spaceId: space.id, emails: ['new-d19@example.com'] });
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    const emails = memberReqs(space.id).flatMap((r) => r.emails);
    expect(emails).toEqual(expect.arrayContaining(['other-d19@example.com', 'new-d19@example.com']));
  });

  it('D20 요청 하나를 거절하는 사이 다른 요청이 들어옴 → 거절한 것만 빠지고 새 요청은 남음', async () => {
    const { owner, editor, space } = fixture('d20');
    call('requestMembers', editor.id, { spaceId: space.id, emails: ['a-d20@example.com'] });
    const target = memberReqs(space.id).find((r) => r.emails.includes('a-d20@example.com'))!;
    const h = holdRows([{ tbl: 'space', id: space.id }], settingsAppendSql(space.id, 'member_requests', reqJson('req-d20-late', 'late-d20@example.com', editor.id)));
    try {
      await h.ready();
      call('resolveMemberRequest', owner.id, { spaceId: space.id, requestId: target.id, approve: false });
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    const ids = memberReqs(space.id).map((r) => r.id);
    expect(ids).not.toContain(target.id);
    expect(ids).toContain('req-d20-late');
  });

  it('D21 요금제를 바꾸는 사이 아직 못 채운 업그레이드 요청이 들어옴 → 그 요청은 남고 요금제는 바뀜', async () => {
    const { owner, space } = fixture('d21');
    const late = JSON.stringify([{ id: 'up-d21-late', plan: 'enterprise', note: '', requested_by: owner.id, created_time: 1 }]);
    const h = holdRows([{ tbl: 'space', id: space.id }], settingsAppendSql(space.id, 'upgrade_requests', late));
    try {
      await h.ready();
      call('changePlan', owner.id, { spaceId: space.id, plan: 'plus' });
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    expect(dataOf('space', space.id).plan_type).toBe('plus');
    expect(upgradeReqs(space.id).map((r) => r.id)).toContain('up-d21-late');
  });

  it('D22 다른 연결이 팀 멤버를 넣고 커밋하는 사이 초대 링크로 팀 가입 → 대기 뒤 둘 다 팀 멤버', async () => {
    const { owner, editor, space, team } = fixture('d22');
    const third = joinNew(space.id, '셋째-d22');
    await leaveTeamOnly(team.id, owner.id);
    const { code } = await mcall('getTeamInviteLink', owner.id, { teamId: team.id });
    const add = JSON.stringify([{ user_id: third.id, role: 'member', added_time: 1 }]);
    const h = holdRows([{ tbl: 'team', id: team.id }], appendSql('team', team.id, 'membership', add));
    try {
      await h.ready();
      await mcall('joinTeamByInviteLink', editor.id, { code });
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    expect(teamIds(team.id)).toEqual(expect.arrayContaining([owner.id, third.id, editor.id]));
    expect(svOf(editor.id, space.id).joined_teams).toContain(team.id);
  });

  it('D23 초대 링크 가입 도중 다른 관리자가 그 사람을 내보냄 → 거부·팀에 들어가지 않음', async () => {
    const { owner, editor, space, team } = fixture('d23');
    await leaveTeamOnly(team.id, owner.id);
    const { code } = await mcall('getTeamInviteLink', owner.id, { teamId: team.id });
    const keep = JSON.stringify((dataOf('space', space.id).permissions ?? []).filter((p: any) => p.user_id !== editor.id));
    const h = holdRows([{ tbl: 'space', id: space.id }], setSql('space', space.id, 'permissions', keep));
    let err: unknown;
    try {
      await h.ready();
      try {
        await mcall('joinTeamByInviteLink', editor.id, { code });
      } catch (e) {
        err = e;
      }
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    expect((err as { status?: number })?.status).toBe(403);
    expect(teamIds(team.id)).not.toContain(editor.id);
  });
});

describe('C7 게스트 회원 요청 — 잠근 최신 space로 자격 재판정 (WS-MEMBER-REQUESTS-LOCK 후속)', () => {
  it('D24 게스트가 요청 전 확인을 통과한 뒤, 잠금 대기 중 관리자가 게스트 요청을 끔 → 403·요청 0·관리자 알림 0', async () => {
    const { space } = fixture('d24');
    const guest = mk(++seq, '게스트-d24');
    member(guest);
    // 게스트 = 이 공간 페이지 하나에 권한이 있는 비회원(isGuestOf 판정과 같은 모양)
    const blockId = `b24b24b2-4b24-4b24-8b24-${'b24'.repeat(4)}`;
    const block = { id: blockId, version: 1, type: 'page', space_id: space.id, parent_id: space.id, parent_table: 'space', alive: true, permissions: [{ type: 'user_permission', role: 'reader', user_id: guest.id }] };
    await exec(`INSERT INTO records (tbl, id, version, space_id, parent_id, parent_table, alive, last_edited_time, data) VALUES ('block', '${blockId}', 1, '${space.id}', '${space.id}', 'space', 1, ${Date.now()}, '${sq(JSON.stringify(block))}');`);
    const notes = () => (db.db.prepare(`SELECT COUNT(*) AS n FROM records WHERE tbl = 'notification' AND space_id = ? AND data LIKE '%space_member_requested%'`).get(space.id) as { n: number | string }).n;
    const before = Number(notes());
    const ms = await import('../../src/litpage/server/api/modules/membership.ts');
    const h = holdRows([{ tbl: 'space', id: space.id }], setSql('space', space.id, 'settings,allow_guest_member_requests', 'false'));
    let err: unknown;
    try {
      await h.ready();
      try {
        db.withRequestCache(() => (ms.handlers as any).requestWorkspaceMembership({ userId: guest.id, ip: '127.0.0.1' }, { spaceId: space.id, message: '들어가고 싶어요' }));
      } catch (e) {
        err = e;
      }
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    expect((err as { status?: number })?.status).toBe(403);
    expect((dataOf('space', space.id).settings?.member_requests ?? []).some((r: any) => r.requested_by === guest.id)).toBe(false);
    expect(Number(notes())).toBe(before);
  });
});

describe('C8 권한·권한 그룹·임시 회원 기한 — 잠근 최신 space로 판정·계산 (WS-SPACE-PERMISSIONS-LOCK)', () => {
  const groupsAppendSql = (spaceId: string, json: string) =>
    `UPDATE records SET version = version + 1, data = jsonb_set(jsonb_set(data::jsonb, '{settings,groups}', COALESCE(data::jsonb#>'{settings,groups}', '[]'::jsonb) || '${sq(json)}'::jsonb, true), '{version}', to_jsonb(version + 1))::text WHERE tbl = 'space' AND id = '${spaceId}';`;
  const groupIds = (spaceId: string) => ((dataOf('space', spaceId).settings?.groups ?? []) as { id: string; name: string }[]).map((g) => g.id);
  const roleIn = (spaceId: string, userId: string) => (dataOf('space', spaceId).permissions ?? []).find((p: any) => p.user_id === userId)?.role;
  const otherGroup = (id: string, by: string) => JSON.stringify([{ id, name: `다른 그룹 ${id}`, member_ids: [], owner_ids: [by], created_time: 1, created_by_id: by }]);
  const permJson = (userId: string) => JSON.stringify([{ type: 'user_permission', role: 'editor', user_id: userId, added_timestamp: 1 }]);
  /** 다른 연결이 space를 쥔 채 sql을 실행·커밋하는 동안 fn을 부르고, 대기(Lock)를 확인한 뒤 fn의 오류를 돌려준다 */
  async function whileHeld(spaceId: string, sql: string, fn: () => unknown) {
    const h = holdRows([{ tbl: 'space', id: spaceId }], sql);
    let err: unknown;
    try {
      await h.ready();
      try {
        fn();
      } catch (e) {
        err = e;
      }
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    return err;
  }

  it('D25 두 소유자가 동시에 서로를 내림 → 먼저 내려진 쪽의 변경은 잠근 뒤 403, 되살아나지 않음', async () => {
    const { owner, space } = fixture('d25');
    const o2 = joinNew(space.id, '둘째소유-d25', 'owner');
    const demoted = JSON.stringify((dataOf('space', space.id).permissions ?? []).map((p: any) => (p.user_id === o2.id ? { ...p, role: 'editor' } : p)));
    const err = await whileHeld(space.id, setSql('space', space.id, 'permissions', demoted), () => call('setMemberRole', o2.id, { spaceId: space.id, userId: owner.id, role: 'editor' }));
    expect((err as { status?: number })?.status).toBe(403);
    expect(roleIn(space.id, owner.id)).toBe('owner');
    expect(roleIn(space.id, o2.id)).toBe('editor');
  });

  it('D26 역할 변경 중 다른 연결이 새 회원 권한을 넣음 → 둘 다 남음', async () => {
    const { owner, editor, space } = fixture('d26');
    const third = mk(++seq, '셋째-d26');
    member(third);
    const err = await whileHeld(space.id, appendSql('space', space.id, 'permissions', permJson(third.id)), () => call('setMemberRole', owner.id, { spaceId: space.id, userId: editor.id, role: 'membership_admin' }));
    expect(err).toBeUndefined();
    expect(roleIn(space.id, editor.id)).toBe('membership_admin');
    expect(roleIn(space.id, third.id)).toBe('editor');
  });

  it('D27 그룹 만들기 중 다른 그룹이 들어옴 → 둘 다 남음', async () => {
    const { owner, space } = fixture('d27');
    let made: { group: { id: string } } | undefined;
    const err = await whileHeld(space.id, groupsAppendSql(space.id, otherGroup('g-d27-other', owner.id)), () => { made = call('createGroup', owner.id, { spaceId: space.id, name: '새 그룹' }); });
    expect(err).toBeUndefined();
    expect(groupIds(space.id)).toEqual(expect.arrayContaining(['g-d27-other', made!.group.id]));
  });

  it('D28 그룹 이름 바꾸기 중 다른 그룹이 들어옴 → 다른 그룹 보존·이름 바뀜', async () => {
    const { owner, space } = fixture('d28');
    const { group } = call('createGroup', owner.id, { spaceId: space.id, name: '처음 이름' });
    const err = await whileHeld(space.id, groupsAppendSql(space.id, otherGroup('g-d28-other', owner.id)), () => call('updateGroup', owner.id, { spaceId: space.id, groupId: group.id, name: '바뀐 이름' }));
    expect(err).toBeUndefined();
    expect(groupIds(space.id)).toEqual(expect.arrayContaining(['g-d28-other', group.id]));
    expect((dataOf('space', space.id).settings.groups as any[]).find((g) => g.id === group.id).name).toBe('바뀐 이름');
  });

  it('D29 그룹 지우기 중 다른 그룹이 들어옴 → 지운 그룹만 빠짐', async () => {
    const { owner, space } = fixture('d29');
    const { group } = call('createGroup', owner.id, { spaceId: space.id, name: '지울 그룹' });
    const err = await whileHeld(space.id, groupsAppendSql(space.id, otherGroup('g-d29-other', owner.id)), () => call('deleteGroup', owner.id, { spaceId: space.id, groupId: group.id }));
    expect(err).toBeUndefined();
    expect(groupIds(space.id)).toContain('g-d29-other');
    expect(groupIds(space.id)).not.toContain(group.id);
  });

  it('D30 임시 회원 기한 지정 중 다른 연결이 새 회원 권한을 넣음 → 둘 다 남음', async () => {
    const { owner, editor, space } = fixture('d30');
    const third = mk(++seq, '셋째-d30');
    member(third);
    const until = Date.now() + 7 * 86_400_000;
    const err = await whileHeld(space.id, appendSql('space', space.id, 'permissions', permJson(third.id)), () => call('setMemberExpiration', owner.id, { spaceId: space.id, userId: editor.id, expiry: until }));
    expect(err).toBeUndefined();
    expect((dataOf('space', space.id).permissions as any[]).find((p) => p.user_id === editor.id).expires_at).toBe(until);
    expect(roleIn(space.id, third.id)).toBe('editor');
  });
});

describe('C9 도메인·초대 링크·이모지·기본 팀·허용 도메인 — 잠근 최신 space로 (WS-SPACE-SETTINGS-LOCK)', () => {
  const settingsAppend = (spaceId: string, field: string, json: string) =>
    `UPDATE records SET version = version + 1, data = jsonb_set(jsonb_set(data::jsonb, '{settings,${field}}', COALESCE(data::jsonb#>'{settings,${field}}', '[]'::jsonb) || '${sq(json)}'::jsonb, true), '{version}', to_jsonb(version + 1))::text WHERE tbl = 'space' AND id = '${spaceId}';`;
  const permJson = (userId: string) => JSON.stringify([{ type: 'user_permission', role: 'editor', user_id: userId, added_timestamp: 1 }]);
  const emojiJson = (id: string, name: string, by: string) => JSON.stringify([{ id, name, url: '/files/x.png', created_by_id: by, created_time: 1 }]);
  const emojis = (spaceId: string) => (dataOf('space', spaceId).settings?.custom_emojis ?? []) as { id: string; name: string }[];
  async function whileHeld(spaceId: string, sql: string, fn: () => unknown) {
    const h = holdRows([{ tbl: 'space', id: spaceId }], sql);
    let err: unknown;
    try {
      await h.ready();
      try {
        fn();
      } catch (e) {
        err = e;
      }
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    return err;
  }
  const newThird = (tag: string) => {
    const m = mk(++seq, tag);
    member(m);
    return m;
  };

  it('D31 도메인 변경 중 다른 연결이 새 회원 권한을 넣음 → 도메인 바뀌고 권한 보존', async () => {
    const { owner, space } = fixture('d31');
    const third = newThird('셋째-d31');
    const err = await whileHeld(space.id, appendSql('space', space.id, 'permissions', permJson(third.id)), () => call('setSpaceDomain', owner.id, { spaceId: space.id, domain: `d31-${seq}` }));
    expect(err).toBeUndefined();
    expect(dataOf('space', space.id).domain).toBe(`d31-${seq}`);
    expect(permIds(space.id)).toContain(third.id);
  });

  it('D32 초대 링크 끄기 중 다른 이모지가 들어옴 → 꺼지고 이모지 보존', async () => {
    const { owner, space } = fixture('d32');
    const err = await whileHeld(space.id, settingsAppend(space.id, 'custom_emojis', emojiJson('em-d32', 'other-d32', owner.id)), () => call('setInviteLinkEnabled', owner.id, { spaceId: space.id, enabled: false }));
    expect(err).toBeUndefined();
    expect(dataOf('space', space.id).settings.invite_link_enabled).toBe(false);
    expect(emojis(space.id).map((e) => e.id)).toContain('em-d32');
  });

  it('D33 같은 이름 이모지가 그사이 먼저 들어옴 → 잠근 뒤 중복으로 거절, 하나만 남음', async () => {
    const { owner, editor, space } = fixture('d33');
    const err = await whileHeld(space.id, settingsAppend(space.id, 'custom_emojis', emojiJson('em-d33', 'party', owner.id)), () => call('addCustomEmoji', editor.id, { spaceId: space.id, name: 'party', url: '/files/p.png' }));
    expect(String((err as Error)?.message)).toContain('already exists');
    expect(emojis(space.id).filter((e) => e.name === 'party').length).toBe(1);
  });

  it('D34 이모지 삭제 중 다른 이모지가 들어옴 → 지운 것만 빠짐', async () => {
    const { owner, space } = fixture('d34');
    const { emoji } = call('addCustomEmoji', owner.id, { spaceId: space.id, name: 'gone-d34', url: '/files/g.png' });
    const err = await whileHeld(space.id, settingsAppend(space.id, 'custom_emojis', emojiJson('em-d34', 'late-d34', owner.id)), () => call('removeCustomEmoji', owner.id, { spaceId: space.id, emojiId: emoji.id }));
    expect(err).toBeUndefined();
    const ids = emojis(space.id).map((e) => e.id);
    expect(ids).toContain('em-d34');
    expect(ids).not.toContain(emoji.id);
  });

  it('D35 기본 팀 지정 중 다른 관리자가 편집자를 내보냄 → 새 기본 팀에 넣지 않고 권한도 되살리지 않음', async () => {
    const { owner, editor, space, team } = fixture('d35');
    const t2 = `d35d35d3-5d35-4d35-8d35-${'d35'.repeat(4)}`;
    const data = { id: t2, version: 1, space_id: space.id, parent_id: space.id, parent_table: 'space', alive: true, name: '두 번째 팀', membership: [{ user_id: owner.id, role: 'owner', added_time: 1 }], settings: { type: 'open' } };
    await exec(`INSERT INTO records (tbl, id, version, space_id, parent_id, parent_table, alive, last_edited_time, data) VALUES ('team', '${t2}', 1, '${space.id}', '${space.id}', 'space', 1, ${Date.now()}, '${sq(JSON.stringify(data))}');`);
    const keep = JSON.stringify((dataOf('space', space.id).permissions ?? []).filter((p: any) => p.user_id !== editor.id));
    const err = await whileHeld(space.id, setSql('space', space.id, 'permissions', keep), () => call('setDefaultTeams', owner.id, { spaceId: space.id, teamIds: [team.id, t2] }));
    expect(err).toBeUndefined();
    expect((dataOf('team', t2).membership ?? []).map((m: any) => m.user_id)).not.toContain(editor.id);
    expect(permIds(space.id)).not.toContain(editor.id);
    expect(dataOf('space', space.id).default_team_ids).toEqual([team.id, t2]);
  });

  it('D36 허용 도메인 지정 중 다른 연결이 새 회원 권한을 넣음 → 목록 바뀌고 권한 보존', async () => {
    const { owner, space } = fixture('d36');
    const third = newThird('셋째-d36');
    const err = await whileHeld(space.id, appendSql('space', space.id, 'permissions', permJson(third.id)), () => call('setAllowedEmailDomains', owner.id, { spaceId: space.id, domains: ['example.com'] }));
    expect(err).toBeUndefined();
    expect(dataOf('space', space.id).settings.allowed_email_domains).toEqual(['example.com']);
    expect(permIds(space.id)).toContain(third.id);
  });
});

describe('C10 관리자 휴지통 페이지 되살리기 — 잠근 최신 space로 (WS-SPACE-ADMIN-RESTORE-LOCK)', () => {
  it('D37 원래 위치(워크스페이스 목록)로 되살리는 중 다른 연결이 다른 페이지를 목록에 넣음 → 둘 다 목록에 남음', async () => {
    const { owner, space } = fixture('d37');
    await exec(setSql('space', space.id, 'plan_type', '"enterprise"'));
    const pid = `d37d37d3-7d37-4d37-8d37-${'d37'.repeat(4)}`;
    const block = { id: pid, version: 1, type: 'page', space_id: space.id, parent_id: space.id, parent_table: 'space', alive: false, properties: { title: [['되살릴 페이지']] }, permissions: [{ type: 'space_permission', role: 'editor' }] };
    await exec(`INSERT INTO records (tbl, id, version, space_id, parent_id, parent_table, alive, last_edited_time, data) VALUES ('block', '${pid}', 1, '${space.id}', '${space.id}', 'space', 0, ${Date.now()}, '${sq(JSON.stringify(block))}');`);
    const adm = await import('../../src/litpage/server/api/modules/admin.ts');
    const h = holdRows([{ tbl: 'space', id: space.id }], appendSql('space', space.id, 'pages', JSON.stringify(['other-page-d37'])));
    let err: unknown;
    try {
      await h.ready();
      try {
        db.withRequestCache(() => (adm.handlers as any).adminRestorePage({ userId: owner.id, ip: '127.0.0.1' }, { spaceId: space.id, pageId: pid, to: 'original' }));
      } catch (e) {
        err = e;
      }
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    expect(err).toBeUndefined();
    expect(dataOf('space', space.id).pages).toEqual(expect.arrayContaining(['other-page-d37', pid]));
    expect(dataOf('block', pid).alive).toBe(true);
  });
});

describe('C9-2 허용 도메인 — 소속 회원 도메인도 잠근 최신 권한으로 재판정 (WS-SPACE-SETTINGS-LOCK, 맥미니 검토 msg_61b5844c1e33)', () => {
  it('D38 허용 도메인 추가 중 그 도메인의 마지막 회원이 내보내짐 → 거절·이전 설정 그대로', async () => {
    const { owner, space } = fixture('d38');
    const corp: M = { ...mk(++seq, '회사-d38'), email: `d38-${seq}@d38corp.com` };
    member(corp);
    db.withRequestCache(() => seed.addMember(space.id, corp.id, 'editor'));
    call('setAllowedEmailDomains', owner.id, { spaceId: space.id, domains: ['example.com'] });
    const keep = JSON.stringify((dataOf('space', space.id).permissions ?? []).filter((p: any) => p.user_id !== corp.id));
    const h = holdRows([{ tbl: 'space', id: space.id }], setSql('space', space.id, 'permissions', keep));
    let err: unknown;
    try {
      await h.ready();
      try {
        call('setAllowedEmailDomains', owner.id, { spaceId: space.id, domains: ['example.com', 'd38corp.com'] });
      } catch (e) {
        err = e;
      }
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    expect(String((err as Error)?.message)).toContain('d38corp.com');
    expect(dataOf('space', space.id).settings.allowed_email_domains).toEqual(['example.com']);
    expect(permIds(space.id)).not.toContain(corp.id);
  });
});

describe('C11 닫힌 팀 가입 요청 승인 — space 먼저 잠그고 최신 값으로 (WS-TEAM-JOIN-REQUEST-LOCK)', () => {
  const rq = async () => import('../../src/litpage/server/api/modules/requests.ts');
  const rcall = async (name: string, uid: string, body: Record<string, unknown>) => {
    const m = await rq();
    return db.withRequestCache(() => (m.handlers as any)[name]({ userId: uid, ip: '127.0.0.1' }, body));
  };
  const teamIds = (teamId: string) => (dataOf('team', teamId).membership ?? []).map((x: any) => x.user_id);
  /** 팀을 닫힌 팀으로 바꾸고 편집자를 팀에서 뺀 뒤, 편집자가 가입을 요청한다 */
  async function closedTeamRequest(tag: string) {
    const f = fixture(tag);
    await exec(setSql('team', f.team.id, 'settings,type', '"closed"'));
    const owners = (dataOf('team', f.team.id).membership ?? []).filter((x: any) => x.user_id === f.owner.id);
    await exec(setSql('team', f.team.id, 'membership', JSON.stringify(owners)));
    const r = await rcall('requestJoinTeam', f.editor.id, { teamId: f.team.id });
    expect(r.requested).toBe(true);
    return { ...f, requestId: r.requestId as string };
  }
  async function approveWhileHeld(rows: { tbl: string; id: string }[], sql: string, ownerId: string, requestId: string) {
    const h = holdRows(rows, sql);
    let err: unknown;
    try {
      await h.ready();
      try {
        await rcall('decideAccessRequest', ownerId, { requestId, approve: true });
      } catch (e) {
        err = e;
      }
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    return err;
  }

  it('D39 승인 중 다른 연결이 팀 멤버를 넣고 커밋 → 대기 뒤 둘 다 팀 멤버', async () => {
    const { owner, editor, team, requestId } = await closedTeamRequest('d39');
    // joinNew는 기본 팀에도 넣으므로 쓰지 않는다 — 셋째는 다른 연결의 쓰기로만 팀에 들어가야 옛 값 덮어쓰기를 잡아낸다
    const third = mk(++seq, '셋째-d39');
    member(third);
    const add = JSON.stringify([{ user_id: third.id, role: 'member', added_time: 1 }]);
    const err = await approveWhileHeld([{ tbl: 'team', id: team.id }], appendSql('team', team.id, 'membership', add), owner.id, requestId);
    expect(err).toBeUndefined();
    expect(teamIds(team.id)).toEqual(expect.arrayContaining([owner.id, third.id, editor.id]));
  });

  it('D40 승인 중 다른 관리자가 요청자를 워크스페이스에서 내보냄 → 거절·팀에 들어가지 않음', async () => {
    const { owner, editor, space, team, requestId } = await closedTeamRequest('d40');
    const keep = JSON.stringify((dataOf('space', space.id).permissions ?? []).filter((p: any) => p.user_id !== editor.id));
    const err = await approveWhileHeld([{ tbl: 'space', id: space.id }], setSql('space', space.id, 'permissions', keep), owner.id, requestId);
    expect(String((err as Error)?.message)).toContain('no longer a member');
    expect(teamIds(team.id)).not.toContain(editor.id);
  });
});

describe('C12 팀 가입 요청 — 한 요청 한 결정·상태·멤버십·알림 원자성 (WS-TEAM-JOIN-REQUEST-DECISION)', () => {
  const rcall = async (name: string, uid: string, body: Record<string, unknown>) => {
    const m = await import('../../src/litpage/server/api/modules/requests.ts');
    return db.withRequestCache(() => (m.handlers as any)[name]({ userId: uid, ip: '127.0.0.1' }, body));
  };
  const teamIds = (teamId: string) => (dataOf('team', teamId).membership ?? []).map((x: any) => x.user_id);
  const reqRow = (id: string) => db.db.prepare('SELECT status, resolved_by FROM access_requests WHERE id = ?').get(id) as { status: string; resolved_by: string | null };
  const approvals = (requesterId: string) => Number((db.db.prepare(`SELECT COUNT(*) AS n FROM records WHERE tbl = 'notification' AND data LIKE '%team_join_approved%' AND data LIKE ?`).get(`%${requesterId}%`) as { n: number | string }).n);
  /** 승인자 인박스 항목(team_join_requested)의 현재 결정 표시 */
  async function closedTeamRequest(tag: string) {
    const f = fixture(tag);
    await exec(setSql('team', f.team.id, 'settings,type', '"closed"'));
    const owners = (dataOf('team', f.team.id).membership ?? []).filter((x: any) => x.user_id === f.owner.id);
    await exec(setSql('team', f.team.id, 'membership', JSON.stringify(owners)));
    const r = await rcall('requestJoinTeam', f.editor.id, { teamId: f.team.id });
    return { ...f, requestId: r.requestId as string };
  }
  /** 다른 연결이 space를 쥔 채 sql(다른 서버의 결정 흉내)을 커밋하는 동안 결정하고, 대기(Lock)를 확인한다 */
  async function decideWhileHeld(spaceId: string, sql: string, ownerId: string, requestId: string, approve: boolean) {
    const h = holdRows([{ tbl: 'space', id: spaceId }], sql);
    let res: any;
    let err: unknown;
    try {
      await h.ready();
      try {
        res = await rcall('decideAccessRequest', ownerId, { requestId, approve });
      } catch (e) {
        err = e;
      }
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    return { res, err };
  }
  const decideSql = (requestId: string, status: string, by: string) =>
    `UPDATE access_requests SET status = '${status}', resolved_by = '${by}', resolved_time = 1 WHERE id = '${requestId}';`;

  it('D41 승인하는 사이 다른 서버가 거절함 → 이미 처리됨, 팀 가입·승인 알림 없음', async () => {
    const { owner, editor, space, team, requestId } = await closedTeamRequest('d41');
    const { res, err } = await decideWhileHeld(space.id, decideSql(requestId, 'denied', 'other-admin-d41'), owner.id, requestId, true);
    expect(err).toBeUndefined();
    expect(res).toMatchObject({ status: 'denied', already: true, requestId });
    expect(reqRow(requestId)).toEqual({ status: 'denied', resolved_by: 'other-admin-d41' });
    expect(teamIds(team.id)).not.toContain(editor.id);
    expect(approvals(editor.id)).toBe(0);
  });

  it('D42 거절하는 사이 다른 서버가 승인함 → 이미 처리됨, 승인·팀 가입 유지', async () => {
    const { owner, editor, space, team, requestId } = await closedTeamRequest('d42');
    const add = JSON.stringify([{ user_id: editor.id, role: 'member', added_time: 1 }]);
    const sql = decideSql(requestId, 'approved', 'other-admin-d42') + appendSql('team', team.id, 'membership', add);
    const { res, err } = await decideWhileHeld(space.id, sql, owner.id, requestId, false);
    expect(err).toBeUndefined();
    expect(res).toMatchObject({ status: 'approved', already: true });
    expect(reqRow(requestId).status).toBe('approved');
    expect(teamIds(team.id)).toContain(editor.id);
  });

  it('D43 같은 요청을 다른 서버가 먼저 승인하고 커밋하는 사이 두 번째 승인 → 이미 처리됨, 중복 알림 없음·첫 승인자 기록 유지', async () => {
    const { owner, editor, space, team, requestId } = await closedTeamRequest('d43');
    const add = JSON.stringify([{ user_id: editor.id, role: 'member', added_time: 1 }]);
    const sql = decideSql(requestId, 'approved', 'first-approver-d43') + appendSql('team', team.id, 'membership', add);
    const { res, err } = await decideWhileHeld(space.id, sql, owner.id, requestId, true);
    expect(err).toBeUndefined();
    expect(res).toMatchObject({ status: 'approved', already: true });
    expect(reqRow(requestId).resolved_by).toBe('first-approver-d43');
    expect(approvals(editor.id)).toBe(0); // 이 결정자는 알림을 보내지 않음(첫 승인자 쪽 몫)
    expect(teamIds(team.id).filter((id: string) => id === editor.id).length).toBe(1);
  });

  it('D44 승인 알림 저장이 실패하면 전부 되돌림(대기·팀 미가입·인박스 대기) → 다시 시도하면 한 번에 반영', async () => {
    const { owner, editor, space, team, requestId } = await closedTeamRequest('d44');
    // 편집자 사이드바(space_view)에서 이 팀 표시를 비워 「가입 전」 상태를 만든다(기본 팀 가입 때 들어간 표시 제거)
    const sv0 = svOf(editor.id, space.id);
    expect(sv0?.id).toBeTruthy();
    await exec(setSql('space_view', sv0.id, 'joined_teams', JSON.stringify((sv0.joined_teams ?? []).filter((id: string) => id !== team.id))));
    /** 이 요청의 승인자 인박스 행(id·결정 표시) */
    const inboxRows = () => ((db.db.prepare(`SELECT id, data FROM records WHERE tbl = 'notification' AND data LIKE '%team_join_requested%' AND data LIKE ?`).all(`%${requestId}%`) as { id: string; data: string }[])
      .map((r) => ({ id: r.id, status: JSON.parse(r.data).activity?.status as string | undefined })).sort((a, b) => a.id.localeCompare(b.id)));
    const joinedCount = () => ((dataOf('space_view', sv0.id).joined_teams ?? []) as string[]).filter((id) => id === team.id).length;
    // 승인 전: 실제 인박스 행이 있고 모두 대기, 사이드바 있음·이 팀 표시 없음, 팀 미가입
    const before = inboxRows();
    expect(before.length).toBeGreaterThan(0);
    expect(before.every((r) => r.status === 'pending')).toBe(true);
    expect(joinedCount()).toBe(0);
    expect(teamIds(team.id)).not.toContain(editor.id);
    const ids = before.map((r) => r.id);
    await exec(`
      CREATE OR REPLACE FUNCTION aww_dmt_fail_note() RETURNS trigger AS $f$
      BEGIN
        IF NEW.tbl = 'notification' AND NEW.data LIKE '%team_join_approved%' THEN RAISE EXCEPTION 'injected'; END IF;
        RETURN NEW;
      END $f$ LANGUAGE plpgsql;
      DROP TRIGGER IF EXISTS aww_dmt_fail_note ON records;
      CREATE TRIGGER aww_dmt_fail_note BEFORE INSERT OR UPDATE ON records FOR EACH ROW EXECUTE FUNCTION aww_dmt_fail_note();
    `);
    let err: unknown;
    try {
      try {
        await rcall('decideAccessRequest', owner.id, { requestId, approve: true });
      } catch (e) {
        err = e;
      }
    } finally {
      await exec('DROP TRIGGER IF EXISTS aww_dmt_fail_note ON records; DROP FUNCTION IF EXISTS aww_dmt_fail_note();');
    }
    expect(String((err as Error)?.message)).toContain('injected');
    expect(reqRow(requestId).status).toBe('pending');
    expect(teamIds(team.id)).not.toContain(editor.id);
    expect(approvals(editor.id)).toBe(0);
    // 롤백 뒤: 같은 인박스 행들이 그대로 대기, 사이드바에 이 팀 없음
    expect(inboxRows()).toEqual(ids.map((id) => ({ id, status: 'pending' })));
    expect(joinedCount()).toBe(0);
    const retry = await rcall('decideAccessRequest', owner.id, { requestId, approve: true });
    expect(retry.status).toBe('approved');
    expect(reqRow(requestId).status).toBe('approved');
    expect(teamIds(team.id).filter((id: string) => id === editor.id).length).toBe(1);
    expect(approvals(editor.id)).toBe(1);
    // 재시도 뒤: 같은 인박스 행들이 승인, 사이드바에 이 팀 정확히 1번
    expect(inboxRows()).toEqual(ids.map((id) => ({ id, status: 'approved' })));
    expect(joinedCount()).toBe(1);
  });
});

describe('C13 게스트 초대 요청 — 한 요청 한 결정·최신 페이지 권한·원자성 (WS-GUEST-INVITE-DECISION)', () => {
  const rcall = async (name: string, uid: string, body: Record<string, unknown>) => {
    const m = await import('../../src/litpage/server/api/modules/requests.ts');
    return db.withRequestCache(() => (m.handlers as any)[name]({ userId: uid, ip: '127.0.0.1' }, body));
  };
  const reqRow = (id: string) => db.db.prepare('SELECT status, resolved_by FROM access_requests WHERE id = ?').get(id) as { status: string; resolved_by: string | null };
  const permUsers = (blockId: string) => ((dataOf('block', blockId).permissions ?? []) as any[]).filter((p) => p.type === 'user_permission').map((p) => p.user_id as string);
  const userIdOf = (email: string) => (db.db.prepare(`SELECT id FROM records WHERE tbl = 'lit_user' AND data LIKE ?`).get(`%"email":"${email}"%`) as { id: string } | undefined)?.id;
  const notes = (type: string, userId: string) => Number((db.db.prepare(`SELECT COUNT(*) AS n FROM records WHERE tbl = 'notification' AND data LIKE ? AND data LIKE ?`).get(`%"type":"${type}"%`, `%${userId}%`) as { n: number | string }).n);
  const inbox = (noteId: string) => dataOf('notification', noteId).activity?.status as string;
  let gseq = 0;
  /** 편집자가 전체 권한을 가진 페이지 + 대기 중인 게스트 초대 요청 + 소유자 인박스 항목(합성) */
  async function guestRequest(tag: string) {
    const f = fixture(tag);
    const n = ++gseq;
    const pageId = `9a${String(n).padStart(6, '0')}-0000-4000-8000-${tag.padEnd(12, '0').slice(0, 12).replace(/[^0-9a-f]/g, 'a')}`;
    const page = { id: pageId, version: 1, type: 'page', space_id: f.space.id, parent_id: f.space.id, parent_table: 'space', alive: true, properties: { title: [['초대 페이지']] }, permissions: [{ type: 'user_permission', role: 'editor', user_id: f.editor.id, added_timestamp: 1 }] };
    await exec(`INSERT INTO records (tbl, id, version, space_id, parent_id, parent_table, alive, last_edited_time, data) VALUES ('block', '${pageId}', 1, '${f.space.id}', '${f.space.id}', 'space', 1, ${Date.now()}, '${sq(JSON.stringify(page))}');`);
    const email = `guest-${tag}-${n}@guestmail.test`;
    const requestId = `gr-${tag}-${n}`;
    await exec(`INSERT INTO access_requests (id, kind, target_id, space_id, requester_id, message, role, status, created_time, data) VALUES ('${requestId}', 'guest_invite', '${pageId}', '${f.space.id}', '${f.editor.id}', '', 'reader', 'pending', ${Date.now()}, '${sq(JSON.stringify({ emails: [email] }))}');`);
    const noteId = `note-${tag}-${n}`;
    const note = { id: noteId, version: 1, user_id: f.owner.id, space_id: f.space.id, type: 'guest_invite_requested', read: false, archived: false, created_time: 1, activity: { request_id: requestId, kind: 'guest_invite', status: 'pending' } };
    await exec(`INSERT INTO records (tbl, id, version, space_id, parent_id, parent_table, alive, last_edited_time, data) VALUES ('notification', '${noteId}', 1, '${f.space.id}', NULL, NULL, 1, ${Date.now()}, '${sq(JSON.stringify(note))}');`);
    return { ...f, pageId, email, requestId, noteId };
  }
  async function decideWhileHeld(pageId: string, sql: string, ownerId: string, requestId: string, approve: boolean) {
    const h = holdRows([{ tbl: 'block', id: pageId }], sql);
    let res: any;
    let err: unknown;
    try {
      await h.ready();
      try {
        res = await rcall('decideAccessRequest', ownerId, { requestId, approve });
      } catch (e) {
        err = e;
      }
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    return { res, err };
  }
  const decideSql = (requestId: string, status: string, by: string) =>
    `UPDATE access_requests SET status = '${status}', resolved_by = '${by}', resolved_time = 1 WHERE id = '${requestId}';`;

  it('D45 승인하는 사이 다른 서버가 거절함 → 이미 처리됨, 게스트 권한·새 사용자·초대 알림 없음', async () => {
    const { owner, pageId, email, requestId } = await guestRequest('d45');
    const { res, err } = await decideWhileHeld(pageId, decideSql(requestId, 'denied', 'other-admin-d45'), owner.id, requestId, true);
    expect(err).toBeUndefined();
    expect(res).toMatchObject({ status: 'denied', already: true, requestId });
    expect(reqRow(requestId)).toEqual({ status: 'denied', resolved_by: 'other-admin-d45' });
    expect(userIdOf(email)).toBeUndefined();
    expect(permUsers(pageId).length).toBe(1);
  });

  it('D46 거절하는 사이 다른 서버가 승인함 → 이미 처리됨, 승인 유지', async () => {
    const { owner, pageId, requestId } = await guestRequest('d46');
    const { res, err } = await decideWhileHeld(pageId, decideSql(requestId, 'approved', 'other-admin-d46'), owner.id, requestId, false);
    expect(err).toBeUndefined();
    expect(res).toMatchObject({ status: 'approved', already: true });
    expect(reqRow(requestId)).toEqual({ status: 'approved', resolved_by: 'other-admin-d46' });
  });

  it('D47 승인하는 사이 다른 연결이 다른 회원의 페이지 권한을 넣음 → 그 권한과 게스트 권한 둘 다 남음', async () => {
    const { owner, editor, pageId, email, requestId } = await guestRequest('d47');
    const third = mk(++seq, '셋째-d47');
    member(third);
    const perm = JSON.stringify([{ type: 'user_permission', role: 'reader', user_id: third.id, added_timestamp: 2 }]);
    const { res, err } = await decideWhileHeld(pageId, appendSql('block', pageId, 'permissions', perm), owner.id, requestId, true);
    expect(err).toBeUndefined();
    expect(res).toMatchObject({ status: 'approved', role: 'reader' });
    const guest = userIdOf(email)!;
    expect(guest).toBeTruthy();
    expect(permUsers(pageId)).toEqual(expect.arrayContaining([editor.id, third.id, guest]));
    expect(permUsers(pageId).filter((id) => id === guest).length).toBe(1);
    expect(notes('invite', guest)).toBe(1);
  });

  it('D48 결과 알림 저장이 실패하면 새 사용자·권한·상태·인박스 전부 되돌림 → 다시 시도하면 한 번에 반영', async () => {
    const { owner, editor, pageId, email, requestId, noteId } = await guestRequest('d48');
    expect(inbox(noteId)).toBe('pending');
    await exec(`
      CREATE OR REPLACE FUNCTION aww_dmt_fail_guest() RETURNS trigger AS $f$
      BEGIN
        IF NEW.tbl = 'notification' AND NEW.data LIKE '%"type":"access_granted"%' THEN RAISE EXCEPTION 'injected'; END IF;
        RETURN NEW;
      END $f$ LANGUAGE plpgsql;
      DROP TRIGGER IF EXISTS aww_dmt_fail_guest ON records;
      CREATE TRIGGER aww_dmt_fail_guest BEFORE INSERT OR UPDATE ON records FOR EACH ROW EXECUTE FUNCTION aww_dmt_fail_guest();
    `);
    let err: unknown;
    try {
      try {
        await rcall('decideAccessRequest', owner.id, { requestId, approve: true });
      } catch (e) {
        err = e;
      }
    } finally {
      await exec('DROP TRIGGER IF EXISTS aww_dmt_fail_guest ON records; DROP FUNCTION IF EXISTS aww_dmt_fail_guest();');
    }
    expect(String((err as Error)?.message)).toContain('injected');
    expect(reqRow(requestId).status).toBe('pending');
    expect(userIdOf(email)).toBeUndefined();
    expect(permUsers(pageId)).toEqual([editor.id]);
    expect(inbox(noteId)).toBe('pending');
    expect(notes('access_granted', editor.id)).toBe(0);
    const retry = await rcall('decideAccessRequest', owner.id, { requestId, approve: true });
    expect(retry).toMatchObject({ status: 'approved', role: 'reader' });
    const guest = userIdOf(email)!;
    expect(guest).toBeTruthy();
    expect(permUsers(pageId).filter((id) => id === guest).length).toBe(1);
    expect(reqRow(requestId).status).toBe('approved');
    expect(inbox(noteId)).toBe('approved');
    expect(notes('invite', guest)).toBe(1);
    expect(notes('access_granted', editor.id)).toBe(1);
  });
});

describe('C14 휴지통 되살리기·게스트 초대 — 정렬 단일 잠금과 잠근 뒤 재검증 (WS-RESTORE-GUEST-LOCK-ORDER)', () => {
  const adminCall = async (uid: string, body: Record<string, unknown>) => {
    const adm = await import('../../src/litpage/server/api/modules/admin.ts');
    return db.withRequestCache(() => (adm.handlers as any).adminRestorePage({ userId: uid, ip: '127.0.0.1' }, body));
  };
  const rcall = async (name: string, uid: string, body: Record<string, unknown>) => {
    const m = await import('../../src/litpage/server/api/modules/requests.ts');
    return db.withRequestCache(() => (m.handlers as any)[name]({ userId: uid, ip: '127.0.0.1' }, body));
  };
  const reqStatus = (id: string) => (db.db.prepare('SELECT status FROM access_requests WHERE id = ?').get(id) as { status: string }).status;
  const permUsers = (blockId: string) => ((dataOf('block', blockId).permissions ?? []) as any[]).filter((p) => p.type === 'user_permission').map((p) => p.user_id as string);
  let n14 = 0;
  const idFor = (tag: string, kind: string) => `${kind}${String(++n14).padStart(6, '0')}-0000-4000-8000-${tag.replace(/[^0-9a-f]/g, 'a').padEnd(12, 'a').slice(0, 12)}`;
  async function insertBlock(id: string, spaceId: string, alive: boolean, permissions: unknown[]) {
    const b = { id, version: 1, type: 'page', space_id: spaceId, parent_id: spaceId, parent_table: 'space', alive, properties: { title: [['페이지']] }, permissions };
    await exec(`INSERT INTO records (tbl, id, version, space_id, parent_id, parent_table, alive, last_edited_time, data) VALUES ('block', '${id}', 1, '${spaceId}', '${spaceId}', 'space', ${alive ? 1 : 0}, ${Date.now()}, '${sq(JSON.stringify(b))}');`);
  }
  /** 엔터프라이즈 공간 + 휴지통의 소유자 개인 페이지 */
  async function trashedPage(tag: string) {
    const f = fixture(tag);
    await exec(setSql('space', f.space.id, 'plan_type', '"enterprise"'));
    const pid = idFor(tag, 'a1');
    await insertBlock(pid, f.space.id, false, [{ type: 'user_permission', role: 'editor', user_id: f.owner.id, added_timestamp: 1 }]);
    return { ...f, pid };
  }
  /** 대기 중인 게스트 초대 요청(합성) */
  async function guestRequest(tag: string) {
    const f = fixture(tag);
    const pid = idFor(tag, 'b2');
    await insertBlock(pid, f.space.id, true, [{ type: 'user_permission', role: 'editor', user_id: f.editor.id, added_timestamp: 1 }]);
    const requestId = `gr14-${tag}-${n14}`;
    await exec(`INSERT INTO access_requests (id, kind, target_id, space_id, requester_id, message, role, status, created_time, data) VALUES ('${requestId}', 'guest_invite', '${pid}', '${f.space.id}', '${f.editor.id}', '', 'reader', 'pending', ${Date.now()}, '${sq(JSON.stringify({ emails: [`g14-${tag}-${n14}@guestmail.test`] }))}');`);
    return { ...f, pid, requestId };
  }
  async function whileBlockHeld(blockId: string, sql: string, fn: () => Promise<unknown>) {
    const h = holdRows([{ tbl: 'block', id: blockId }], sql);
    let res: any;
    let err: unknown;
    try {
      await h.ready();
      try {
        res = await fn();
      } catch (e) {
        err = e;
      }
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    return { res, err };
  }

  it('D49 되살리기는 페이지 블록을 기다리는 동안 space를 잡고 있지 않음(정렬 순서 block → space)', async () => {
    const { owner, space, pid } = await trashedPage('d49');
    const other = postgres(process.env.AWW_DATABASE_URL!, { max: 1, onnotice: () => {} });
    // 다른 연결이 블록을 쥔 채 우리 쪽 대기를 확인한 뒤, 그 순간 space가 비어 있는지(SKIP LOCKED로 잡히는지) 기록하고 커밋
    const held = other.unsafe(`
      BEGIN;
      SELECT id FROM records WHERE tbl = 'block' AND id = '${pid}' FOR UPDATE;
      CREATE TEMP TABLE probe (seen boolean, space_free boolean);
      DO $w$
      DECLARE i int := 0; w text; free int;
      BEGIN
        LOOP
          SELECT a.wait_event_type INTO w FROM pg_stat_activity a WHERE pg_backend_pid() = ANY(pg_blocking_pids(a.pid)) LIMIT 1;
          EXIT WHEN w IS NOT NULL OR i >= 200;
          PERFORM pg_sleep(0.05);
          i := i + 1;
        END LOOP;
        SELECT count(*) INTO free FROM (SELECT id FROM records WHERE tbl = 'space' AND id = '${space.id}' FOR UPDATE SKIP LOCKED) s;
        INSERT INTO probe VALUES (w IS NOT NULL, free = 1);
      END
      $w$;
      COMMIT;
      SELECT seen, space_free FROM probe;
    `).simple().execute();
    let err: unknown;
    try {
      const probe = postgres(process.env.AWW_DATABASE_URL!, { max: 1, onnotice: () => {} });
      try {
        let busy = [{}] as unknown[];
        for (let i = 0; i < 100 && busy.length; i++) {
          busy = await probe.unsafe(`SELECT id FROM records WHERE tbl = 'block' AND id = '${pid}' FOR UPDATE SKIP LOCKED`);
          if (busy.length) await new Promise((r) => setTimeout(r, 30));
        }
      } finally {
        await probe.end();
      }
      try {
        await adminCall(owner.id, { spaceId: space.id, pageId: pid, to: 'original' });
      } catch (e) {
        err = e;
      }
      const sets = (await held) as unknown as Record<string, unknown>[][];
      expect(sets[sets.length - 1][0]).toEqual({ seen: true, space_free: true });
    } finally {
      await other.end();
    }
    expect(err).toBeUndefined();
    expect(dataOf('block', pid).alive).toBe(true);
  });

  it('D50 대기 중 그 페이지를 개인 페이지로 가진 사이드바가 새로 생김 → 409·쓰기 0, 다시 시도하면 성공', async () => {
    const { owner, space, pid } = await trashedPage('d50');
    const third = mk(++seq, '셋째-d50');
    member(third);
    const svId = idFor('d50', 'c3');
    const sv = { id: svId, version: 1, space_id: space.id, parent_id: third.id, parent_table: 'user_root', alive: true, private_pages: [pid], bookmarked_pages: [], joined_teams: [], settings: {} };
    const ins = `INSERT INTO records (tbl, id, version, space_id, parent_id, parent_table, alive, last_edited_time, data) VALUES ('space_view', '${svId}', 1, '${space.id}', '${third.id}', 'user_root', 1, ${Date.now()}, '${sq(JSON.stringify(sv))}');`;
    const { err } = await whileBlockHeld(pid, ins, () => adminCall(owner.id, { spaceId: space.id, pageId: pid, to: 'private' }));
    expect((err as { status?: number })?.status).toBe(409);
    expect(dataOf('block', pid).alive).toBe(false);
    expect(dataOf('space_view', svId).private_pages).toEqual([pid]);
    await adminCall(owner.id, { spaceId: space.id, pageId: pid, to: 'private' });
    expect(dataOf('block', pid).alive).toBe(true);
    expect(dataOf('space_view', svId).private_pages).toEqual([]);
    expect(svOf(owner.id, space.id).private_pages).toContain(pid);
  });

  it('D51 게스트 초대 승인 대기 중 페이지가 다른 공간으로 옮겨짐 → 404·쓰기 0·요청 대기', async () => {
    const { owner, editor, pid, requestId } = await guestRequest('d51');
    const { err } = await whileBlockHeld(pid, setSql('block', pid, 'space_id', '"moved-elsewhere-d51"'), () => rcall('decideAccessRequest', owner.id, { requestId, approve: true }));
    expect((err as { status?: number })?.status).toBe(404);
    expect(reqStatus(requestId)).toBe('pending');
    expect(permUsers(pid)).toEqual([editor.id]);
  });

  it('D52 게스트 초대 승인 대기 중 페이지가 휴지통으로 감 → 승인은 404·쓰기 0·대기, 거절은 그대로 처리', async () => {
    const { owner, editor, pid, requestId } = await guestRequest('d52');
    const { err } = await whileBlockHeld(pid, setSql('block', pid, 'alive', 'false'), () => rcall('decideAccessRequest', owner.id, { requestId, approve: true }));
    expect((err as { status?: number })?.status).toBe(404);
    expect(reqStatus(requestId)).toBe('pending');
    expect(permUsers(pid)).toEqual([editor.id]);
    const denied = await rcall('decideAccessRequest', owner.id, { requestId, approve: false });
    expect(denied.status).toBe('denied');
    expect(reqStatus(requestId)).toBe('denied');
  });
});

describe('C15 페이지 접근·편집 요청 — 한 요청 한 결정·의도 구분·최신 권한 (WS-PAGE-REQUEST-DECISION)', () => {
  const rcall = async (uid: string, body: Record<string, unknown>) => {
    const m = await import('../../src/litpage/server/api/modules/requests.ts');
    return db.withRequestCache(() => (m.handlers as any).decideAccessRequest({ userId: uid, ip: '127.0.0.1' }, body));
  };
  const reqRow = (id: string) => db.db.prepare('SELECT status, role FROM access_requests WHERE id = ?').get(id) as { status: string; role: string | null };
  const userPerm = (blockId: string, userId: string) =>
    ((dataOf('block', blockId).permissions ?? []) as any[]).find((p) => p.type === 'user_permission' && p.user_id === userId)?.role as string | undefined;
  const granted = (requestId: string) =>
    (db.db.prepare(`SELECT count(*) AS n FROM records WHERE tbl = 'notification' AND json_extract(data, '$.activity.request_id_resolved') = ?`).get(requestId) as { n: number | string }).n;
  let n15 = 0;
  /** 소유자만 권한이 있는 개인 페이지 + 편집자(공간 회원)의 page_access 대기 요청 — 편집자는 이 페이지에 권한 없음 */
  async function pageRequest(tag: string, kind: 'page_access' | 'page_edit' = 'page_access') {
    const f = fixture(tag);
    const pid = `c15${String(++n15).padStart(5, '0')}-0000-4000-8000-${tag.replace(/[^0-9a-f]/g, 'a').padEnd(12, 'a').slice(0, 12)}`;
    const b = { id: pid, version: 1, type: 'page', space_id: f.space.id, parent_id: f.space.id, parent_table: 'space', alive: true, properties: { title: [['요청 페이지']] }, permissions: [{ type: 'user_permission', role: 'editor', user_id: f.owner.id, added_timestamp: 1 }] };
    await exec(`INSERT INTO records (tbl, id, version, space_id, parent_id, parent_table, alive, last_edited_time, data) VALUES ('block', '${pid}', 1, '${f.space.id}', '${f.space.id}', 'space', 1, ${Date.now()}, '${sq(JSON.stringify(b))}');`);
    const requestId = `pr15-${tag}-${n15}`;
    const role = kind === 'page_edit' ? 'read_and_write' : 'reader';
    await exec(`INSERT INTO access_requests (id, kind, target_id, space_id, requester_id, message, role, status, created_time, data) VALUES ('${requestId}', '${kind}', '${pid}', '${f.space.id}', '${f.editor.id}', '', '${role}', 'pending', ${Date.now()}, NULL);`);
    return { ...f, pid, requestId };
  }
  async function whileBlockHeld(blockId: string, sql: string, fn: () => Promise<unknown>) {
    const h = holdRows([{ tbl: 'block', id: blockId }], sql);
    let res: any;
    let err: unknown;
    try {
      await h.ready();
      try {
        res = await fn();
      } catch (e) {
        err = e;
      }
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    return { res, err };
  }

  it('D53 기존 화면 호출(Inbox: requestId·approve·role) — 대기 요청 승인, 권한 1줄·상태·통지 1', async () => {
    const { owner, editor, pid, requestId } = await pageRequest('d53');
    const r = await rcall(owner.id, { requestId, approve: true, role: 'read_and_write' });
    expect(r).toMatchObject({ status: 'approved', role: 'read_and_write', requestId });
    expect(userPerm(pid, editor.id)).toBe('read_and_write');
    expect(reqRow(requestId)).toEqual({ status: 'approved', role: 'read_and_write' });
    expect(Number(granted(requestId))).toBe(1);
  });

  it('D54 기존 화면 호출(역할 없이 거절) — denied, 권한 쓰기 0', async () => {
    const { owner, editor, pid, requestId } = await pageRequest('d54');
    const r = await rcall(owner.id, { requestId, approve: false });
    expect(r).toMatchObject({ status: 'denied', role: null });
    expect(userPerm(pid, editor.id)).toBeUndefined();
    expect(reqRow(requestId).status).toBe('denied');
  });

  it('D55 R1 승인이 페이지를 기다리는 동안 다른 서버가 거절을 커밋 → 승인은 already, 권한 0·상태 denied 유지', async () => {
    const { owner, editor, pid, requestId } = await pageRequest('d55');
    const deny = `UPDATE access_requests SET status = 'denied', resolved_by = '${owner.id}', resolved_time = ${Date.now()} WHERE id = '${requestId}';`;
    const { res, err } = await whileBlockHeld(pid, deny, () => rcall(owner.id, { requestId, approve: true, role: 'reader' }));
    expect(err).toBeUndefined();
    expect(res).toMatchObject({ status: 'denied', already: true });
    expect(userPerm(pid, editor.id)).toBeUndefined();
    expect(reqRow(requestId).status).toBe('denied');
  });

  it('D56 R2 늦은 승인(intent 없음·다른 역할) — 이미 승인된 요청은 already, 역할·권한·통지 그대로', async () => {
    const { owner, editor, pid, requestId } = await pageRequest('d56');
    await rcall(owner.id, { requestId, approve: true, role: 'reader' });
    const late = await rcall(owner.id, { requestId, approve: true, role: 'read_and_write' });
    expect(late).toMatchObject({ status: 'approved', role: 'reader', already: true });
    expect(userPerm(pid, editor.id)).toBe('reader');
    expect(reqRow(requestId)).toEqual({ status: 'approved', role: 'reader' });
    expect(Number(granted(requestId))).toBe(1);
  });

  it('D57 R3 승인이 기다리는 동안 다른 사람의 공유가 추가됨 → 최신 권한 목록에서 요청자 줄만 바꿔 둘 다 보존', async () => {
    const { owner, editor, space, pid, requestId } = await pageRequest('d57');
    const third = joinNew(space.id, '셋째-d57');
    const perm = JSON.stringify([{ type: 'user_permission', role: 'comment_only', user_id: third.id, added_timestamp: 2 }]);
    const { err } = await whileBlockHeld(pid, appendSql('block', pid, 'permissions', perm), () => rcall(owner.id, { requestId, approve: true, role: 'reader' }));
    expect(err).toBeUndefined();
    expect(userPerm(pid, editor.id)).toBe('reader');
    expect(userPerm(pid, third.id)).toBe('comment_only');
    expect(userPerm(pid, owner.id)).toBe('editor');
  });

  it('D58 R4 바꾸기(change_role): 본 역할이 맞으면 변경, 그사이 다른 바꾸기가 커밋됐으면 409·쓰기 0', async () => {
    const { owner, editor, pid, requestId } = await pageRequest('d58');
    await rcall(owner.id, { requestId, approve: true, role: 'reader' });
    const ok = await rcall(owner.id, { requestId, intent: 'change_role', role: 'comment_only', expectRole: 'reader' });
    expect(ok).toMatchObject({ status: 'approved', role: 'comment_only' });
    expect(userPerm(pid, editor.id)).toBe('comment_only');
    // 다른 서버가 역할을 read_and_write로 바꾸고 커밋하는 동안 기다린 바꾸기(본 역할 comment_only) → 409
    const other = `UPDATE access_requests SET role = 'read_and_write' WHERE id = '${requestId}';`;
    const { err } = await whileBlockHeld(pid, other, () => rcall(owner.id, { requestId, intent: 'change_role', role: 'reader', expectRole: 'comment_only' }));
    expect((err as { status?: number })?.status).toBe(409);
    expect(userPerm(pid, editor.id)).toBe('comment_only');
    expect(reqRow(requestId).role).toBe('read_and_write');
  });

  it('D59 바꾸기 입력 검사 — 대기 요청 409, 허용 밖 역할 400, 알 수 없는 intent 400, 같은 역할 already(모두 쓰기 0)', async () => {
    const { owner, editor, pid, requestId } = await pageRequest('d59', 'page_edit');
    let e: any;
    try { await rcall(owner.id, { requestId, intent: 'change_role', role: 'reader', expectRole: 'read_and_write' }); } catch (x) { e = x; }
    expect(e?.status).toBe(409);
    e = undefined;
    try { await rcall(owner.id, { requestId, intent: 'change_role', role: 'owner', expectRole: 'read_and_write' }); } catch (x) { e = x; }
    expect(e?.status).toBe(400);
    e = undefined;
    try { await rcall(owner.id, { requestId, intent: 'whatever', approve: true }); } catch (x) { e = x; }
    expect(e?.status).toBe(400);
    expect(reqRow(requestId).status).toBe('pending');
    expect(userPerm(pid, editor.id)).toBeUndefined();
    const ok = await rcall(owner.id, { requestId, intent: 'decide', approve: true, role: ' read_and_write ' }); // 앞뒤 공백만 정리
    expect(ok).toMatchObject({ status: 'approved', role: 'read_and_write' });
    const same = await rcall(owner.id, { requestId, intent: 'change_role', role: 'read_and_write', expectRole: 'read_and_write' });
    expect(same).toMatchObject({ already: true, role: 'read_and_write' });
    expect(Number(granted(requestId))).toBe(1);
  });

  it('D60 A2 expectRole 경계 — 빠짐·허용 밖·저장 역할 null·정상 불일치는 모두 쓰기·상태·알림 0, 정상 바꾸기는 그대로', async () => {
    const { owner, editor, pid, requestId } = await pageRequest('d60');
    await rcall(owner.id, { requestId, approve: true, role: 'reader' });
    const before = { perm: userPerm(pid, editor.id), row: reqRow(requestId), notes: Number(granted(requestId)) };
    const fail = async (body: Record<string, unknown>) => {
      try {
        await rcall(owner.id, { requestId, intent: 'change_role', ...body });
      } catch (e) {
        return (e as { status?: number }).status;
      }
      return 'no-error';
    };
    expect(await fail({ role: 'comment_only' })).toBe(400); // expectRole 빠짐
    expect(await fail({ role: 'comment_only', expectRole: '' })).toBe(400);
    expect(await fail({ role: 'comment_only', expectRole: 'owner' })).toBe(400); // 허용 밖
    expect(await fail({ role: 'comment_only', expectRole: null })).toBe(400);
    expect(await fail({ role: 'comment_only', expectRole: 'read_and_write' })).toBe(409); // 정상 불일치
    // 과거 데이터: 승인 상태인데 저장 역할이 null — 무효 expectRole은 400, 허용 역할이어도 불일치 409
    await exec(`UPDATE access_requests SET role = NULL WHERE id = '${requestId}';`);
    expect(await fail({ role: 'comment_only' })).toBe(400);
    expect(await fail({ role: 'comment_only', expectRole: 'nonsense' })).toBe(400);
    expect(await fail({ role: 'comment_only', expectRole: 'reader' })).toBe(409);
    expect(userPerm(pid, editor.id)).toBe(before.perm);
    expect(reqRow(requestId)).toEqual({ status: 'approved', role: null });
    expect(Number(granted(requestId))).toBe(before.notes);
    // 정상 바꾸기·정상 결정은 유지
    await exec(`UPDATE access_requests SET role = 'reader' WHERE id = '${requestId}';`);
    const ok = await rcall(owner.id, { requestId, intent: 'change_role', role: ' comment_only ', expectRole: ' reader ' });
    expect(ok).toMatchObject({ status: 'approved', role: 'comment_only' });
    expect(userPerm(pid, editor.id)).toBe('comment_only');
    expect(Number(granted(requestId))).toBe(before.notes + 1);
  });
});
