// 회원 워크스페이스 목록(user_root.space_views) 쓰기 직렬화(2026-11-21 WS-USER-ROOT-SPACE-VIEWS-LOCAL 1단계, Master msg_35dd9fdce7d5)
// — 로컬 전용 fixture만. seed.ts createWorkspace(A)·addMember(B)가 space·team·user_root를 전역 정렬 순서로 실제 잠그고
// 잠근 뒤 최신 값을 다시 읽어 덧붙이는지(다른 서버가 넣은 svId·권한·팀 멤버 보존), 같은 공간 중복 가입을 잠근 뒤 판정하는지,
// 다른 잠금 방향과 겹쳐도 교착 없이 기다리는지, 실패하면 전부 되돌리는지 확인한다. detachMember(C)는 범위 밖.
import { beforeAll, describe, expect, it } from 'vitest';
import postgres from 'postgres';
import { setupLocalDb } from '../setup-local-db.mjs';

process.env.AWW_DATABASE_URL = await setupLocalDb({ reset: true });

let runtime: typeof import('../../src/server/runtime');
let db: typeof import('../../src/litpage/server/db.ts');
let seed: typeof import('../../src/litpage/server/seed.ts');
type M = { id: string; email: string; name: string };
const mk = (n: number, name: string): M => ({ id: `d${n}d${n}d${n}d${n}-d${n}d${n}-4d${n}d-8d${n}d-d${n}d${n}d${n}d${n}d${n}d${n}`, email: `root-${n}@example.com`, name });
const sq = (v: string) => v.replace(/'/g, "''");

beforeAll(async () => {
  runtime = await import('../../src/server/runtime');
  db = await import('../../src/litpage/server/db.ts');
  seed = await import('../../src/litpage/server/seed.ts');
});

const row = (tbl: string, id: string) => db.db.prepare('SELECT version, data FROM records WHERE tbl = ? AND id = ?').get(tbl, id) as { version: number; data: string } | undefined;
const dataOf = (tbl: string, id: string) => JSON.parse(row(tbl, id)!.data);
const svCount = (spaceId: string, userId: string) => Number((db.db.prepare(`SELECT COUNT(*) AS c FROM records WHERE tbl = 'space_view' AND space_id = ? AND parent_id = ?`).get(spaceId, userId) as { c: number }).c);
const totalRows = () => Number((db.db.prepare('SELECT COUNT(*) AS c FROM records').get() as { c: number }).c);
const member = (m: M) => db.withRequestCache(() => runtime.ensureMember(m));

/** jsonb 배열 칸에 값을 덧붙이고 열·데이터 version을 함께 올리는 SQL(다른 서버의 쓰기 흉내) */
const appendSql = (tbl: string, id: string, field: string, json: string) =>
  `UPDATE records SET version = version + 1, data = jsonb_set(jsonb_set(data::jsonb, '{${field}}', COALESCE(data::jsonb->'${field}', '[]'::jsonb) || '${sq(json)}'::jsonb), '{version}', to_jsonb(version + 1))::text WHERE tbl = '${tbl}' AND id = '${id}';`;
const insertSvSql = (svId: string, spaceId: string, userId: string) => {
  const data = { id: svId, version: 1, space_id: spaceId, parent_id: userId, parent_table: 'user_root', alive: true, private_pages: [], bookmarked_pages: [], joined_teams: [], settings: {} };
  return `INSERT INTO records (tbl, id, version, space_id, parent_id, parent_table, alive, last_edited_time, data) VALUES ('space_view', '${svId}', 1, '${spaceId}', '${userId}', 'user_root', 1, ${Date.now()}, '${sq(JSON.stringify(data))}');`;
};

/** 다른 연결이 rows를 FOR UPDATE로 쥔 채 updateSql을 실행하고, 우리 쪽 대기를 서버에서 확인한 뒤 커밋한다 */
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

async function withFailTrigger(userId: string, fn: () => void | Promise<void>) {
  await exec(`
    CREATE OR REPLACE FUNCTION aww_urs_fail() RETURNS trigger AS $f$
    BEGIN
      IF NEW.tbl = 'user_root' AND NEW.id = '${userId}' THEN RAISE EXCEPTION 'injected'; END IF;
      RETURN NEW;
    END $f$ LANGUAGE plpgsql;
    DROP TRIGGER IF EXISTS aww_urs_fail ON records;
    CREATE TRIGGER aww_urs_fail BEFORE INSERT OR UPDATE ON records FOR EACH ROW EXECUTE FUNCTION aww_urs_fail();
  `);
  try {
    await fn();
  } finally {
    await exec('DROP TRIGGER IF EXISTS aww_urs_fail ON records; DROP FUNCTION IF EXISTS aww_urs_fail();');
  }
}

let seq = 0;
/** 회원 둘(소유자·초대 대상)과 소유자의 워크스페이스 하나 */
function fixture(tag: string) {
  const owner = mk(++seq, `소유-${tag}`);
  const invitee = mk(++seq, `초대-${tag}`);
  member(owner);
  member(invitee);
  const { space, team } = seed.createWorkspace(owner.id, `공간-${tag}`);
  return { owner, invitee, space, team };
}

describe('A createWorkspace — user_root 잠금 뒤 최신 값에 덧붙임', () => {
  it('U1 기본: 새 svId 하나만 덧붙이고 user_root version +1, 기존 항목 보존', async () => {
    const m = mk(++seq, '기본');
    member(m);
    await exec(appendSql('user_root', m.id, 'space_views', '["sv-keep-u1"]'));
    const before = row('user_root', m.id)!.version;
    const { spaceView } = db.withRequestCache(() => seed.createWorkspace(m.id, '하나'));
    expect(dataOf('user_root', m.id).space_views).toEqual(['sv-keep-u1', spaceView.id]);
    expect(row('user_root', m.id)!.version).toBe(before + 1);
    expect(dataOf('user_root', m.id).version).toBe(before + 1);
  });

  it('U2 다른 연결이 user_root를 쥔 채 svId를 넣고 커밋 → 대기 뒤 둘 다 남음', async () => {
    const m = mk(++seq, '동시');
    member(m);
    const h = holdRows([{ tbl: 'user_root', id: m.id }], appendSql('user_root', m.id, 'space_views', '["sv-other-u2"]'));
    let svId = '';
    try {
      await h.ready();
      svId = db.withRequestCache(() => seed.createWorkspace(m.id, '동시')).spaceView.id;
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    expect(dataOf('user_root', m.id).space_views).toEqual(['sv-other-u2', svId]);
    expect(row('user_root', m.id)!.version).toBe(3);
  });

  it('U3 같은 요청 캐시에 옛 user_root가 남아 있어도 → 잠근 뒤 다시 읽어 다른 서버 값 보존', async () => {
    const m = mk(++seq, '캐시');
    member(m);
    let svId = '';
    await db.withRequestCache(async () => {
      expect(db.getRecord<any>('user_root', m.id)!.space_views).toEqual([]); // 캐시에 옛 값
      await exec(appendSql('user_root', m.id, 'space_views', '["sv-other-u3"]'));
      expect(db.getRecord<any>('user_root', m.id)!.space_views).toEqual([]); // 같은 요청은 여전히 옛 값
      svId = seed.createWorkspace(m.id, '캐시').spaceView.id;
    });
    expect(dataOf('user_root', m.id).space_views).toEqual(['sv-other-u3', svId]);
  });
});

describe('B addMember — space → team → user_root 잠금 뒤 판정·기록', () => {
  it('U4 다른 연결이 같은 회원을 먼저 가입시켜 커밋 → 잠금 대기 뒤 중복 space_view 없음', async () => {
    const { invitee, space } = fixture('u4');
    const perm = JSON.stringify([{ type: 'user_permission', role: 'editor', user_id: invitee.id, added_timestamp: 1 }]);
    const h = holdRows([{ tbl: 'space', id: space.id }],
      insertSvSql('sv-other-u4', space.id, invitee.id)
      + appendSql('user_root', invitee.id, 'space_views', '["sv-other-u4"]')
      + appendSql('space', space.id, 'permissions', perm));
    try {
      await h.ready();
      db.withRequestCache(() => seed.addMember(space.id, invitee.id, 'editor'));
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    expect(svCount(space.id, invitee.id)).toBe(1);
    expect(dataOf('user_root', invitee.id).space_views).toEqual(['sv-other-u4']);
    const perms = dataOf('space', space.id).permissions.filter((p: any) => p.user_id === invitee.id);
    expect(perms).toHaveLength(1);
  });

  it('U5 다른 연결이 space·team을 쥔 채 다른 회원 권한·팀 멤버를 넣고 커밋 → 둘 다 보존', async () => {
    const { invitee, space, team } = fixture('u5');
    const third = mk(++seq, '셋째');
    member(third);
    const perm = JSON.stringify([{ type: 'user_permission', role: 'editor', user_id: third.id, added_timestamp: 1 }]);
    const mem = JSON.stringify([{ user_id: third.id, role: 'member', added_time: 1 }]);
    const h = holdRows([{ tbl: 'space', id: space.id }, { tbl: 'team', id: team.id }],
      appendSql('space', space.id, 'permissions', perm) + appendSql('team', team.id, 'membership', mem));
    try {
      await h.ready();
      db.withRequestCache(() => seed.addMember(space.id, invitee.id, 'editor'));
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    const ids = dataOf('space', space.id).permissions.map((p: any) => p.user_id);
    expect(ids).toEqual(expect.arrayContaining([third.id, invitee.id]));
    const members = dataOf('team', team.id).membership.map((x: any) => x.user_id);
    expect(members).toEqual(expect.arrayContaining([third.id, invitee.id]));
    expect(svCount(space.id, invitee.id)).toBe(1);
  });

  it('U6 다른 연결이 초대 대상 user_root만 쥔 채 svId를 넣고 커밋 → 대기 뒤 둘 다 남음', async () => {
    const { invitee, space } = fixture('u6');
    const h = holdRows([{ tbl: 'user_root', id: invitee.id }], appendSql('user_root', invitee.id, 'space_views', '["sv-other-u6"]'));
    try {
      await h.ready();
      db.withRequestCache(() => seed.addMember(space.id, invitee.id, 'editor'));
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    const svs = dataOf('user_root', invitee.id).space_views as string[];
    expect(svs[0]).toBe('sv-other-u6');
    expect(svs).toHaveLength(2);
    expect(svCount(space.id, invitee.id)).toBe(1);
  });
});

describe('잠금 방향·실패', () => {
  it('U7 강의 확정 방향 [space·space_view·user_settings]과 ensureMember 방향 [lit_user·user_root·user_settings]을 쥔 연결 뒤에서 교착 없이 대기', async () => {
    const { owner, invitee, space } = fixture('u7');
    const ownerSv = dataOf('user_root', owner.id).space_views.at(-1);
    const h1 = holdRows([{ tbl: 'space', id: space.id }, { tbl: 'space_view', id: ownerSv }, { tbl: 'user_settings', id: invitee.id }]);
    try {
      await h1.ready();
      db.withRequestCache(() => seed.addMember(space.id, invitee.id, 'editor'));
      expect(await h1.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h1.end();
    }
    expect(svCount(space.id, invitee.id)).toBe(1);

    const h2 = holdRows([{ tbl: 'lit_user', id: owner.id }, { tbl: 'user_root', id: owner.id }, { tbl: 'user_settings', id: owner.id }]);
    let svId = '';
    try {
      await h2.ready();
      svId = db.withRequestCache(() => seed.createWorkspace(owner.id, '두번째')).spaceView.id;
      expect(await h2.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h2.end();
    }
    expect(dataOf('user_root', owner.id).space_views).toContain(svId);
  });

  it('U8 user_root 쓰기 실패 주입 → 공간·팀·문서·가입이 모두 되돌려짐, 트리거 제거 뒤 정상', async () => {
    const { invitee, space, team } = fixture('u8');
    const spaceVer = row('space', space.id)!.version;
    const teamVer = row('team', team.id)!.version;
    const rootBefore = dataOf('user_root', invitee.id);
    const total = totalRows();
    await withFailTrigger(invitee.id, () => {
      db.withRequestCache(() => {
        expect(() => seed.createWorkspace(invitee.id, '실패')).toThrow(/injected/);
        expect(() => seed.addMember(space.id, invitee.id, 'editor')).toThrow(/injected/);
      });
    });
    expect(totalRows()).toBe(total);
    expect(row('space', space.id)!.version).toBe(spaceVer);
    expect(row('team', team.id)!.version).toBe(teamVer);
    expect(svCount(space.id, invitee.id)).toBe(0);
    expect(dataOf('user_root', invitee.id)).toEqual(rootBefore);

    db.withRequestCache(() => seed.addMember(space.id, invitee.id, 'editor'));
    expect(svCount(space.id, invitee.id)).toBe(1);
    expect(dataOf('team', team.id).membership.map((x: any) => x.user_id)).toContain(invitee.id);
  });
});

/** 다른 연결이 sql을 커밋하지 않은 채 열어 둔다(우리 쪽 FOR UPDATE는 보이지 않는 새 행을 0행으로 잡는다). commit()으로 커밋. */
async function openUncommitted(sql: string) {
  const other = postgres(process.env.AWW_DATABASE_URL!, { max: 1, onnotice: () => {} });
  let release!: () => void;
  const gate = new Promise<void>((r) => { release = r; });
  let inserted!: () => void;
  const ready = new Promise<void>((r) => { inserted = r; });
  const done = other.begin(async (t) => {
    await t.unsafe(sql);
    inserted();
    await gate;
  });
  try {
    // BEGIN·INSERT가 실패하면 done이 먼저 거부되므로 그 오류를 그대로 호출자에게 넘긴다(멈춤·시간 초과 대신)
    await Promise.race([ready, done.then(() => { throw new Error('openUncommitted: transaction ended before setup finished'); })]);
  } catch (e) {
    release();
    await done.catch(() => {});
    await closeAux(other, { error: e });
  }
  return {
    async commit() {
      release();
      let primary: { error: unknown } | undefined;
      try {
        await done;
      } catch (e) {
        primary = { error: e };
      }
      await closeAux(other, primary); // 커밋이 실패해도 보조 연결은 항상 닫는다
    },
  };
}

/** 보조 연결을 제한 시간 안에 닫는다(postgres end({ timeout }): 시간이 지나면 남은 연결을 강제로 끊음). 원래 오류와 닫기 오류를 둘 다 잃지 않는다. */
async function closeAux(other: ReturnType<typeof postgres>, primary?: { error: unknown }): Promise<void> {
  try {
    await other.end({ timeout: 5 });
  } catch (cleanup) {
    if (primary) throw new AggregateError([primary.error, cleanup], 'openUncommitted: primary failure and cleanup failure');
    throw cleanup;
  }
  if (primary) throw primary.error;
}
const delSql = (tbl: string, id: string) => `DELETE FROM records WHERE tbl = '${tbl}' AND id = '${id}';`;
const rootInsertSql = (id: string) => `INSERT INTO records (tbl, id, version, space_id, parent_id, parent_table, alive, last_edited_time, data) VALUES ('user_root', '${id}', 1, NULL, NULL, NULL, 1, ${Date.now()}, '${sq(JSON.stringify({ id, version: 1, space_views: ['sv-late'] }))}');`;

describe('P3 필요한 행이 없으면(0행 잠금) 쓰기 전에 거부', () => {
  it('U9 createWorkspace: user_root가 끝까지 없음 → 거부, 공간·팀·문서·space_view 0쓰기', async () => {
    const m = mk(++seq, '루트없음');
    member(m);
    await exec(delSql('user_root', m.id));
    const total = totalRows();
    expect(() => db.withRequestCache(() => seed.createWorkspace(m.id, '거부'))).toThrow(/user_root record missing/);
    expect(totalRows()).toBe(total);
    expect(row('user_root', m.id)).toBeUndefined();
  });

  it('U10 createWorkspace: user_root가 다른 연결에서 생성 중(미커밋) → 거부·0쓰기, 커밋 뒤 다시 부르면 그 행에 덧붙임', async () => {
    const m = mk(++seq, '루트생성중');
    member(m);
    await exec(delSql('user_root', m.id));
    const total = totalRows();
    const o = await openUncommitted(rootInsertSql(m.id));
    try {
      expect(() => db.withRequestCache(() => seed.createWorkspace(m.id, '거부'))).toThrow(/user_root record missing/);
    } finally {
      await o.commit();
    }
    expect(totalRows()).toBe(total + 1); // 다른 연결이 넣은 user_root 한 줄뿐
    const svId = db.withRequestCache(() => seed.createWorkspace(m.id, '재시도')).spaceView.id;
    expect(dataOf('user_root', m.id).space_views).toEqual(['sv-late', svId]);
  });

  it('U11 addMember: 초대 대상 user_root 없음·기본 팀 없음·공간 없음 → 각각 거부, 권한·팀·space_view 0쓰기', async () => {
    const a = fixture('u11a');
    await exec(delSql('user_root', a.invitee.id));
    const sv = row('space', a.space.id)!.version;
    const tv = row('team', a.team.id)!.version;
    const total = totalRows();
    expect(() => db.withRequestCache(() => seed.addMember(a.space.id, a.invitee.id, 'editor'))).toThrow(/user_root record missing/);
    expect([row('space', a.space.id)!.version, row('team', a.team.id)!.version, totalRows()]).toEqual([sv, tv, total]);
    expect(dataOf('space', a.space.id).permissions.some((p: any) => p.user_id === a.invitee.id)).toBe(false);

    const b = fixture('u11b');
    await exec(delSql('team', b.team.id));
    const bsv = row('space', b.space.id)!.version;
    const btotal = totalRows();
    const rootB = dataOf('user_root', b.invitee.id);
    expect(() => db.withRequestCache(() => seed.addMember(b.space.id, b.invitee.id, 'editor'))).toThrow(/team record missing/);
    expect([row('space', b.space.id)!.version, totalRows()]).toEqual([bsv, btotal]);
    expect(dataOf('user_root', b.invitee.id)).toEqual(rootB);
    expect(svCount(b.space.id, b.invitee.id)).toBe(0);

    const total2 = totalRows();
    expect(() => db.withRequestCache(() => seed.addMember('no-such-space', b.invitee.id, 'editor'))).toThrow(/space record missing/);
    expect(totalRows()).toBe(total2);
  });

  it('U12 addMember: 초대 대상 user_root가 생성 중(미커밋) → 거부·0쓰기, 커밋 뒤 재시도는 정상 가입', async () => {
    const { invitee, space, team } = fixture('u12');
    await exec(delSql('user_root', invitee.id));
    const sv = row('space', space.id)!.version;
    const tv = row('team', team.id)!.version;
    const total = totalRows();
    const o = await openUncommitted(rootInsertSql(invitee.id));
    try {
      expect(() => db.withRequestCache(() => seed.addMember(space.id, invitee.id, 'editor'))).toThrow(/user_root record missing/);
    } finally {
      await o.commit();
    }
    expect([row('space', space.id)!.version, row('team', team.id)!.version, totalRows()]).toEqual([sv, tv, total + 1]);
    expect(svCount(space.id, invitee.id)).toBe(0);
    db.withRequestCache(() => seed.addMember(space.id, invitee.id, 'editor'));
    expect(svCount(space.id, invitee.id)).toBe(1);
    expect((dataOf('user_root', invitee.id).space_views as string[])[0]).toBe('sv-late');
    expect(dataOf('team', team.id).membership.map((x: any) => x.user_id)).toContain(invitee.id);
  });
});
