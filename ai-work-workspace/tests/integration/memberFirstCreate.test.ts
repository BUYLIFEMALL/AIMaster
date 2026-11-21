// 첫 접속 회원 생성 직렬화(ensureMember, 2026-11-21 WS-ENSURE-MEMBER-FIRST-CREATE, Master task_feb8b5f7a88d) — 로컬 전용 fixture만.
// 첫 생성이 한 거래에서 회원 id 기준 advisory 잠금(pg_advisory_xact_lock)으로 줄 서고, lit_user·user_root·user_settings를 잡아
// 최신 상태(요청 캐시의 「없음」을 버림)로 다시 확인한 뒤 없는 행만 만드는지, 기존 행·설정을 덮어쓰지 않는지,
// 새 user_settings가 최종 기본값으로 한 번(version 1)만 쓰이는지, 실패하면 전부 되돌려 다시 만들 수 있는지,
// 기존 회원 이메일 경로가 그대로인지, 환경설정 저장·강의 방향 잠금·초대 경로와 겹쳐도 중복·덮어쓰기·교착이 없는지 확인한다.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import postgres from 'postgres';
import { setupLocalDb } from '../setup-local-db.mjs';

process.env.AWW_DATABASE_URL = await setupLocalDb({ reset: true });

let runtime: typeof import('../../src/server/runtime');
let db: typeof import('../../src/litpage/server/db.ts');
let ai: typeof import('../../src/server/aiModelPrefs.ts');
let collab: typeof import('../../src/server/collab');
type M = { id: string; email: string; name: string };
const mk = (n: number, name: string): M => ({ id: `c${n}c${n}c${n}c${n}-c${n}c${n}-4c${n}c-8c${n}c-c${n}c${n}c${n}c${n}c${n}c${n}`, email: `First-${n}@Example.com`, name });
const LOCK_KEY = (id: string) => `aww-member-create:${id}`;
const TABLES = ['lit_user', 'user_root', 'user_settings'] as const;
const sq = (v: string) => v.replace(/'/g, "''");

beforeAll(async () => {
  runtime = await import('../../src/server/runtime');
  db = await import('../../src/litpage/server/db.ts');
  ai = await import('../../src/server/aiModelPrefs.ts');
  collab = await import('../../src/server/collab');
});
afterAll(() => collab.setInviteeLookup(null));

const row = (tbl: string, id: string) => db.db.prepare('SELECT version, data FROM records WHERE tbl = ? AND id = ?').get(tbl, id) as { version: number; data: string } | undefined;
const dataOf = (tbl: string, id: string) => JSON.parse(row(tbl, id)!.data);
const changesOf = (tbl: string, id: string) => Number((db.db.prepare('SELECT COUNT(*) AS c FROM changes WHERE tbl = ? AND id = ?').get(tbl, id) as { c: number }).c);
const ensure = (m: M) => db.withRequestCache(() => runtime.ensureMember(m));

/** 다른 서버가 만든 것처럼 직접 넣는 SQL(changes 기록 없음) */
function insertSql(tbl: string, id: string, data: Record<string, unknown>) {
  return `INSERT INTO records (tbl, id, version, space_id, parent_id, parent_table, alive, last_edited_time, data) VALUES ('${tbl}', '${id}', ${Number(data.version ?? 1)}, NULL, NULL, NULL, 1, ${Date.now()}, '${sq(JSON.stringify(data))}');`;
}
function otherMember(m: M, extra: { probe: string; sv: string }) {
  const user = { id: m.id, version: 1, email: m.email.toLowerCase(), name: '다른서버', given_name: '다른서버', created_time: 1, onboarding_completed: true };
  const root = { id: m.id, version: 1, space_views: [extra.sv] };
  const settings = { id: m.id, version: 1, settings: { locale: 'en-US', time_zone: 'UTC', aww_probe: extra.probe } };
  return { user, root, settings, sql: insertSql('lit_user', m.id, user) + insertSql('user_root', m.id, root) + insertSql('user_settings', m.id, settings) };
}

/** 다른 연결이 이 회원의 생성 잠금을 쥔 채 sql을 실행하고, 우리 쪽이 그 잠금을 기다리는 것을 서버에서 확인한 뒤 커밋한다 */
function holdAdvisory(id: string, sql: string) {
  const other = postgres(process.env.AWW_DATABASE_URL!, { max: 1, onnotice: () => {} });
  const held = other.unsafe(`
    BEGIN;
    SELECT pg_advisory_xact_lock(hashtext('${sq(LOCK_KEY(id))}'));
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
      return sets[sets.length - 1][0] as { seen: boolean; wait_type: string };
    },
    async ready() {
      const probe = postgres(process.env.AWW_DATABASE_URL!, { max: 1, onnotice: () => {} });
      try {
        let free = true;
        for (let i = 0; i < 100 && free; i++) {
          free = ((await probe.unsafe(`SELECT pg_try_advisory_xact_lock(hashtext('${sq(LOCK_KEY(id))}')) AS ok`)) as unknown as { ok: boolean }[])[0].ok;
          if (free) await new Promise((r) => setTimeout(r, 30));
        }
        expect(free).toBe(false);
      } finally {
        await probe.end();
      }
    },
    end: () => other.end(),
  };
}

/** 다른 연결이 rows를 FOR UPDATE로 쥔 채 updateSql을 실행하고, 우리 쪽 대기를 확인한 뒤 커밋한다 */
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

describe('E0 거래 범위 advisory 잠금이 번역기·브리지·fixture를 통과', () => {
  it('브리지 tx 안에서 잡히고(pg_locks), 커밋 뒤에는 다른 연결이 바로 잡는다', async () => {
    const key = 'aww-member-create:e0-probe';
    const other = postgres(process.env.AWW_DATABASE_URL!, { max: 1, onnotice: () => {} });
    try {
      let inside: boolean | undefined;
      db.tx(() => {
        db.db.prepare('SELECT pg_advisory_xact_lock(hashtext(?))').get(key);
        const r = db.db.prepare('SELECT count(*)::int AS n FROM pg_locks WHERE locktype = ? AND pid = pg_backend_pid()').get('advisory') as { n: number };
        inside = r.n >= 1;
      });
      expect(inside).toBe(true);
      const after = (await other.unsafe(`SELECT pg_try_advisory_xact_lock(hashtext('${key}')) AS ok`)) as unknown as { ok: boolean }[];
      expect(after[0].ok).toBe(true);
    } finally {
      await other.end();
    }
  });
});

let seq = 0;
describe('첫 접속 회원 생성(ensureMember)', () => {
  it('E1 새 회원: 세 행을 한 번만, 새 설정은 최종 기본값으로 version 1, 다시 불러도 쓰기 0', () => {
    const m = mk(++seq, '처음');
    ensure(m);
    for (const t of TABLES) {
      expect(row(t, m.id)!.version).toBe(1);
      expect(changesOf(t, m.id)).toBe(1);
    }
    expect(dataOf('user_settings', m.id).settings).toEqual({ locale: 'ko-KR', time_zone: 'Asia/Seoul', start_day_of_week: 0, preferred_theme: 'system' });
    expect(dataOf('user_settings', m.id).version).toBe(1);
    expect(dataOf('user_root', m.id).space_views).toEqual([]);
    const u = dataOf('lit_user', m.id);
    expect([u.email, u.name, u.given_name, u.onboarding_completed]).toEqual([m.email.toLowerCase(), '처음', '처음', false]);
    ensure(m);
    for (const t of TABLES) expect(changesOf(t, m.id)).toBe(1);
  });

  it('E2 다른 연결이 생성 잠금을 쥔 채 회원·설정·space_views를 먼저 커밋 → 대기 뒤 중복·덮어쓰기 없음', async () => {
    const m = mk(++seq, '동시');
    const o = otherMember(m, { probe: 'other-first', sv: 'sv-other-e2' });
    const h = holdAdvisory(m.id, o.sql);
    try {
      await h.ready();
      ensure(m);
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    expect(dataOf('lit_user', m.id)).toEqual(o.user);
    expect(dataOf('user_root', m.id)).toEqual(o.root);
    expect(dataOf('user_settings', m.id)).toEqual(o.settings);
    for (const t of TABLES) {
      expect(row(t, m.id)!.version).toBe(1);
      expect(changesOf(t, m.id)).toBe(0);
    }
  });

  it('E3 요청 캐시에 「없음」이 남은 뒤 다른 서버가 만들면 → 잠근 뒤 다시 확인해 만들지 않음', async () => {
    const m = mk(++seq, '캐시');
    const o = otherMember(m, { probe: 'after-null', sv: 'sv-other-e3' });
    await db.withRequestCache(async () => {
      expect(db.getRecord('lit_user', m.id)).toBeUndefined(); // 「없음」이 캐시에 남는다
      await exec(o.sql);
      expect(db.getRecord('lit_user', m.id)).toBeUndefined(); // 같은 요청에서는 여전히 캐시된 「없음」
      runtime.ensureMember(m);
    });
    expect(dataOf('lit_user', m.id)).toEqual(o.user);
    expect(dataOf('user_root', m.id)).toEqual(o.root);
    expect(dataOf('user_settings', m.id)).toEqual(o.settings);
    for (const t of TABLES) expect(changesOf(t, m.id)).toBe(0);
  });

  it('E4 일부 행만 있으면 → 있는 행·설정은 그대로, 빠진 행만 만든다', async () => {
    const a = mk(++seq, '일부설정');
    const keepSettings = { id: a.id, version: 3, settings: { locale: 'en-US', aww_probe: 'keep' } };
    const keepRoot = { id: a.id, version: 2, space_views: ['sv-keep'] };
    await exec(insertSql('user_settings', a.id, keepSettings) + insertSql('user_root', a.id, keepRoot));
    ensure(a);
    expect(dataOf('user_settings', a.id)).toEqual(keepSettings);
    expect(row('user_settings', a.id)!.version).toBe(3);
    expect(dataOf('user_root', a.id)).toEqual(keepRoot);
    expect(row('lit_user', a.id)!.version).toBe(1);
    expect(changesOf('user_settings', a.id)).toBe(0);
    expect(changesOf('user_root', a.id)).toBe(0);
    expect(changesOf('lit_user', a.id)).toBe(1);

    const b = mk(++seq, '일부루트');
    await exec(insertSql('user_root', b.id, { id: b.id, version: 1, space_views: ['sv-b'] }));
    ensure(b);
    expect(dataOf('user_root', b.id).space_views).toEqual(['sv-b']);
    expect(dataOf('user_settings', b.id).settings).toEqual({ locale: 'ko-KR', time_zone: 'Asia/Seoul', start_day_of_week: 0, preferred_theme: 'system' });
    expect(row('user_settings', b.id)!.version).toBe(1);
  });

  it('E5 설정 쓰기 실패 주입 → 세 행 모두 되돌림(캐시 잔여 없음) → 다시 부르면 정상 생성', async () => {
    const m = mk(++seq, '실패');
    await exec(`
      CREATE OR REPLACE FUNCTION aww_mfc_fail() RETURNS trigger AS $f$
      BEGIN
        IF NEW.tbl = 'user_settings' AND NEW.id = '${m.id}' THEN RAISE EXCEPTION 'injected'; END IF;
        RETURN NEW;
      END $f$ LANGUAGE plpgsql;
      DROP TRIGGER IF EXISTS aww_mfc_fail ON records;
      CREATE TRIGGER aww_mfc_fail BEFORE INSERT OR UPDATE ON records FOR EACH ROW EXECUTE FUNCTION aww_mfc_fail();
    `);
    try {
      db.withRequestCache(() => {
        expect(() => runtime.ensureMember(m)).toThrow(/injected/);
        expect(db.getRecord('lit_user', m.id)).toBeUndefined();
        expect(db.getRecord('user_root', m.id)).toBeUndefined();
      });
      for (const t of TABLES) {
        expect(row(t, m.id)).toBeUndefined();
        expect(changesOf(t, m.id)).toBe(0);
      }
    } finally {
      await exec('DROP TRIGGER IF EXISTS aww_mfc_fail ON records; DROP FUNCTION IF EXISTS aww_mfc_fail();');
    }
    ensure(m);
    for (const t of TABLES) expect(row(t, m.id)!.version).toBe(1);
    expect(dataOf('user_settings', m.id).settings.locale).toBe('ko-KR');
  });

  it('E6 기존 회원: 같은 이메일이면 쓰기 0, 다른 이메일이면 lit_user만 바뀜(설정·루트 그대로)', () => {
    const m = mk(++seq, '기존');
    ensure(m);
    ensure({ ...m, email: m.email.toUpperCase() });
    for (const t of TABLES) expect(changesOf(t, m.id)).toBe(1);
    ensure({ ...m, email: `moved-${seq}@example.com` });
    expect(dataOf('lit_user', m.id).email).toBe(`moved-${seq}@example.com`);
    expect(row('lit_user', m.id)!.version).toBe(2);
    expect(changesOf('lit_user', m.id)).toBe(2);
    expect(changesOf('user_settings', m.id)).toBe(1);
    expect(changesOf('user_root', m.id)).toBe(1);
  });

  it('E7 캐시된 「없음」 요청이 늦게 와도, 그사이 다른 서버의 생성·환경설정 저장 키를 보존', async () => {
    const m = mk(++seq, '설정보존');
    await db.withRequestCache(async () => {
      expect(db.getRecord('lit_user', m.id)).toBeUndefined();
      await db.withoutRequestCache(async () => {
        db.withRequestCache(() => runtime.ensureMember(m)); // 다른 서버의 첫 요청
        db.withRequestCache(() => ai.aiModelPrefHandlers.awwSaveAiModelPrefs({ userId: m.id } as any, { models: { anthropic: 'claude-x' } }));
      });
      runtime.ensureMember(m); // 늦게 온 요청
    });
    const s = dataOf('user_settings', m.id);
    expect(s.settings.aww_ai_models).toBe(JSON.stringify({ anthropic: 'claude-x' }));
    expect(s.settings.locale).toBe('ko-KR');
    expect(row('user_settings', m.id)!.version).toBe(2);
    expect(changesOf('lit_user', m.id)).toBe(1);
  });

  it('E8 강의 확정 방향 잠금(space → space_view → user_settings)을 쥔 연결 뒤에서도 교착 없이 대기 후 빠진 행만 생성', async () => {
    const m = mk(++seq, '잠금순서');
    const spaceId = ((await runtime.runRpc('createWorkspace', { name: '순서 팀' }, m)).body as any).spaceId as string;
    const sv = dataOf('user_root', m.id).space_views[0] as string;
    expect(sv).toBeTruthy();
    db.db.prepare("DELETE FROM records WHERE tbl = 'lit_user' AND id = ?").run(m.id);
    const setKey = `UPDATE records SET version = version + 1, data = jsonb_set(jsonb_set(data::jsonb, '{settings,aww_lecture_schedule_db}', '{"s": "lecture-z"}'), '{version}', to_jsonb(version + 1))::text WHERE tbl = 'user_settings' AND id = '${m.id}';`;
    const h = holdRows([{ tbl: 'space', id: spaceId }, { tbl: 'space_view', id: sv }, { tbl: 'user_settings', id: m.id }], setKey);
    try {
      await h.ready();
      ensure(m);
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    expect(dataOf('user_settings', m.id).settings.aww_lecture_schedule_db).toEqual({ s: 'lecture-z' });
    expect(dataOf('user_root', m.id).space_views).toContain(sv);
    expect(row('lit_user', m.id)!.version).toBe(1);
  });

  it('E9 초대 경로: 초대받는 사람이 다른 서버에서 동시에 첫 접속 → 대기 뒤 한 번만, 그쪽 설정·space_views 보존', async () => {
    const owner = mk(++seq, '초대한사람');
    const guest = mk(++seq, '초대받는사람');
    collab.setInviteeLookup({
      async find(emails, ids) {
        return [owner, guest].filter((p) => emails.map((e) => e.toLowerCase()).includes(p.email.toLowerCase()) || ids.includes(p.id)).map((p) => ({ id: p.id, email: p.email.toLowerCase(), name: p.name }));
      },
      async allowed() {
        return true;
      },
    });
    const spaceId = ((await runtime.runRpc('createWorkspace', { name: '초대 팀' }, owner)).body as any).spaceId as string;
    const o = otherMember(guest, { probe: 'guest-own', sv: 'sv-guest-own' });
    const h = holdAdvisory(guest.id, o.sql);
    let r: { status: number } | undefined;
    try {
      await h.ready();
      r = await runtime.runRpc('inviteMembers', { spaceId, emails: [guest.email], role: 'editor' }, owner);
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    expect(r!.status).toBe(200);
    expect(dataOf('lit_user', guest.id).name).toBe('다른서버');
    expect(dataOf('user_settings', guest.id)).toEqual(o.settings);
    expect(dataOf('user_root', guest.id).space_views).toContain('sv-guest-own');
    expect(changesOf('lit_user', guest.id)).toBe(0);
    expect(changesOf('user_settings', guest.id)).toBe(0);
  });
});

describe('lit_user만 있고 짝 행이 빠진 회원(Master 검토 지적, 전용 fixture)', () => {
  const DEFAULT_SETTINGS = { locale: 'ko-KR', time_zone: 'Asia/Seoul', start_day_of_week: 0, preferred_theme: 'system' };
  const cases = [
    { label: 'R1 user_root만 빠짐', root: false, settings: true },
    { label: 'R2 user_settings만 빠짐', root: true, settings: false },
    { label: 'R3 user_root·user_settings 둘 다 빠짐', root: false, settings: false },
  ];
  for (const c of cases) {
    it(`${c.label} → 기존 lit_user·있는 짝 행은 그대로, 빠진 행만 version 1로 한 번 생성`, async () => {
      const m = mk(++seq, '반쪽');
      const user = { id: m.id, version: 4, email: m.email.toLowerCase(), name: '기존이름', given_name: '기존', created_time: 7, onboarding_completed: true, aww_probe: 'keep-user' };
      const root = { id: m.id, version: 2, space_views: ['sv-keep-r'] };
      const settings = { id: m.id, version: 5, settings: { locale: 'en-US', time_zone: 'UTC', aww_probe: 'keep-settings' } };
      await exec(insertSql('lit_user', m.id, user) + (c.root ? insertSql('user_root', m.id, root) : '') + (c.settings ? insertSql('user_settings', m.id, settings) : ''));
      ensure(m);
      expect(dataOf('lit_user', m.id)).toEqual(user);
      expect(row('lit_user', m.id)!.version).toBe(4);
      expect(changesOf('lit_user', m.id)).toBe(0);
      if (c.root) {
        expect(dataOf('user_root', m.id)).toEqual(root);
        expect(row('user_root', m.id)!.version).toBe(2);
        expect(changesOf('user_root', m.id)).toBe(0);
      } else {
        expect(dataOf('user_root', m.id)).toEqual({ id: m.id, version: 1, space_views: [] });
        expect(changesOf('user_root', m.id)).toBe(1);
      }
      if (c.settings) {
        expect(dataOf('user_settings', m.id)).toEqual(settings);
        expect(row('user_settings', m.id)!.version).toBe(5);
        expect(changesOf('user_settings', m.id)).toBe(0);
      } else {
        expect(dataOf('user_settings', m.id)).toEqual({ id: m.id, version: 1, settings: DEFAULT_SETTINGS });
        expect(changesOf('user_settings', m.id)).toBe(1);
      }
      ensure(m); // 다시 불러도 쓰기 0
      expect(changesOf('lit_user', m.id)).toBe(0);
      expect(changesOf('user_root', m.id)).toBe(c.root ? 0 : 1);
      expect(changesOf('user_settings', m.id)).toBe(c.settings ? 0 : 1);
    });
  }

  it('R4 캐시된 「없음」 뒤 다른 서버가 lit_user만 만들면 → 잠근 뒤 lit_user는 보존하고 빠진 두 행만 생성', async () => {
    const m = mk(++seq, '캐시반쪽');
    const user = { id: m.id, version: 1, email: m.email.toLowerCase(), name: '다른서버', given_name: '다른서버', created_time: 1, onboarding_completed: true };
    await db.withRequestCache(async () => {
      expect(db.getRecord('lit_user', m.id)).toBeUndefined();
      await exec(insertSql('lit_user', m.id, user));
      runtime.ensureMember(m);
    });
    expect(dataOf('lit_user', m.id)).toEqual(user);
    expect(changesOf('lit_user', m.id)).toBe(0);
    expect(dataOf('user_root', m.id).space_views).toEqual([]);
    expect(dataOf('user_settings', m.id).settings).toEqual(DEFAULT_SETTINGS);
    expect(changesOf('user_root', m.id)).toBe(1);
    expect(changesOf('user_settings', m.id)).toBe(1);
  });

  it('R5 짝 행이 빠진 기존 회원의 이메일이 바뀌었으면 → 빠진 행을 채우고 lit_user는 이메일만 한 번 바뀜', async () => {
    const m = mk(++seq, '반쪽이메일');
    const user = { id: m.id, version: 3, email: 'old@example.com', name: '기존이름', given_name: '기존', created_time: 7, onboarding_completed: true };
    await exec(insertSql('lit_user', m.id, user));
    ensure(m);
    expect(dataOf('lit_user', m.id)).toEqual({ ...user, email: m.email.toLowerCase(), version: 4 });
    expect(changesOf('lit_user', m.id)).toBe(1);
    expect(changesOf('user_root', m.id)).toBe(1);
    expect(changesOf('user_settings', m.id)).toBe(1);
  });

  it('R6 잠금 전에 읽은 lit_user를 다른 연결이 대기 중에 고치면 → 그 변경은 보존, 빠진 짝 행 생성, 이메일만 한 번 바뀜', async () => {
    const m = mk(++seq, '대기중변경');
    const user = { id: m.id, version: 3, email: 'old@example.com', name: '기존이름', given_name: '기존', created_time: 7, onboarding_completed: false };
    await exec(insertSql('lit_user', m.id, user));
    // 다른 연결: lit_user를 FOR UPDATE로 쥔 채 이메일이 아닌 칸(name·onboarding_completed)을 바꾸고 version을 4로 올림
    const concurrent = `UPDATE records SET version = 4, data = jsonb_set(jsonb_set(jsonb_set(data::jsonb, '{name}', '"동시변경"'), '{onboarding_completed}', 'true'), '{version}', '4')::text WHERE tbl = 'lit_user' AND id = '${m.id}';`;
    const h = holdRows([{ tbl: 'lit_user', id: m.id }], concurrent);
    try {
      await h.ready();
      ensure(m); // 잠금 전에 version 3을 읽고, createMemberOnce에서 lit_user 행 잠금을 기다린다
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    expect(dataOf('lit_user', m.id)).toEqual({ ...user, name: '동시변경', onboarding_completed: true, email: m.email.toLowerCase(), version: 5 });
    expect(row('lit_user', m.id)!.version).toBe(5);
    expect(changesOf('lit_user', m.id)).toBe(1); // 이메일 맞추기 한 번(다른 연결의 직접 UPDATE는 changes 기록 없음)
    expect(dataOf('user_root', m.id)).toEqual({ id: m.id, version: 1, space_views: [] });
    expect(dataOf('user_settings', m.id)).toEqual({ id: m.id, version: 1, settings: DEFAULT_SETTINGS });
    expect(changesOf('user_root', m.id)).toBe(1);
    expect(changesOf('user_settings', m.id)).toBe(1);
    ensure(m); // 다시 불러도 쓰기 0
    expect(changesOf('lit_user', m.id)).toBe(1);
    expect(changesOf('user_root', m.id)).toBe(1);
    expect(changesOf('user_settings', m.id)).toBe(1);
  });
});
