// 회원 지원 접근 자동 해제(expireSupportAccess의 user_settings 분기) 경합 보완(2026-11-21 WS-SUPPORT-ACCESS-EXPIRY-LOCAL, Master msg_637c7d11aab4) — 로컬 전용 fixture만.
// 줄마다 한 거래에서 user_settings 줄을 실제로 잡고 잠근 뒤 최신 값을 다시 읽어, 여전히 켜져 있고 기한(28일)이 지났을 때만 두 키를 끄는지,
// 그사이 다른 연결이 저장한 키·재동의·이미 해제·삭제를 덮어쓰지 않는지, 알림·감사가 실제 커밋 뒤에만 나가는지,
// 한 줄 실패가 그 줄만 되돌리고 다시 돌리면 남은 줄만 처리하는지, space 분기는 예전 그대로인지 확인한다.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import postgres from 'postgres';
import { setupLocalDb } from '../setup-local-db.mjs';

process.env.AWW_DATABASE_URL = await setupLocalDb({ reset: true });

let runtime: typeof import('../../src/server/runtime');
let db: typeof import('../../src/litpage/server/db.ts');
let retention: typeof import('../../src/litpage/server/retention.ts');
let rt: typeof import('../../src/litpage/server/realtime.ts');
type M = { id: string; email: string; name: string };
const mk = (n: number, name: string): M => ({ id: `f${n}f${n}f${n}f${n}-f${n}f${n}-4f${n}f-8f${n}f-f${n}f${n}f${n}f${n}f${n}f${n}`, email: `sae-${n}@example.com`, name });
const spaces = new Map<string, string>();
const DAY = 86_400_000;
const NOW = Date.now();
const OLD = NOW - 29 * DAY;
const FRESH = NOW - 1 * DAY;

beforeAll(async () => {
  runtime = await import('../../src/server/runtime');
  db = await import('../../src/litpage/server/db.ts');
  retention = await import('../../src/litpage/server/retention.ts');
  rt = await import('../../src/litpage/server/realtime.ts');
});
let notified: string[] = [];
let spy: ReturnType<typeof vi.spyOn> | null = null;
const watch = () => {
  notified = [];
  spy = vi.spyOn(rt.realtime, 'notifyUser').mockImplementation(((id: string) => void notified.push(id)) as any);
};
afterEach(() => { spy?.mockRestore(); spy = null; });

let seq = 0;
async function member(name: string) {
  const m = mk(++seq, name);
  await runtime.runRpc('loadAccountData', {}, m);
  await runtime.runRpc('createWorkspace', { name: `${name} 팀` }, m);
  spaces.set(m.id, Object.keys(((await runtime.runRpc('loadAccountData', {}, m)).body as any).recordMap.space)[0]);
  return m;
}
const raw = (m: M) => db.db.prepare("SELECT version, data FROM records WHERE tbl = 'user_settings' AND id = ?").get(m.id) as { version: number; data: string } | undefined;
const settingsOf = (m: M) => JSON.parse(raw(m)!.data).settings ?? {};
const grantSql = (m: M, since: number) =>
  `UPDATE records SET version = version + 1, data = jsonb_set(jsonb_set(jsonb_set(data::jsonb, '{settings,support_access}', 'true'), '{settings,support_access_granted_time}', '${since}'), '{version}', to_jsonb(version + 1))::text WHERE tbl = 'user_settings' AND id = '${m.id}';`;
const grant = (m: M, since: number) => db.db.exec(grantSql(m, since));
// 도우미는 version 열과 데이터 안 version을 함께 올린다(앱 쓰기와 같은 모양)
const setKey = (m: M, key: string, json: string) => `UPDATE records SET version = version + 1, data = jsonb_set(jsonb_set(data::jsonb, '{settings,${key}}', '${json}'), '{version}', to_jsonb(version + 1))::text WHERE tbl = 'user_settings' AND id = '${m.id}';`;
const audits = (m: M) => Number((db.db.prepare("SELECT COUNT(*) AS c FROM audit_log WHERE event = 'revoked_support_access' AND target_id = ?").get(m.id) as { c: number }).c);
const run = () => retention.expireSupportAccess(NOW);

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

/** 잠긴 줄에서 다른 연결이 updateSql을 커밋하는 동안 해제 작업을 돌린다(대기 신호까지 확인) */
async function runWhileHeld(m: M, updateSql: string) {
  const h = holdRows([{ tbl: 'user_settings', id: m.id }], updateSql);
  let n = -1;
  try {
    await h.ready();
    n = run();
    expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
  } finally {
    await h.end();
  }
  return n;
}

describe('회원 지원 접근 자동 해제(user_settings)', () => {
  it('기한 지난 줄: 두 키만 끄고 다른 키·버전 +1 보존, 감사·알림은 1번', async () => {
    const m = await member('기본');
    db.db.exec(setKey(m, 'aww_probe', '"keep"'));
    grant(m, OLD);
    const v0 = raw(m)!.version;
    watch();
    expect(run()).toBe(1);
    const s = settingsOf(m);
    expect(s.support_access).toBe(false);
    expect(s.support_access_granted_time).toBeNull();
    expect(s.aww_probe).toBe('keep');
    expect(raw(m)!.version).toBe(v0 + 1);
    expect(audits(m)).toBe(1);
    expect(notified).toEqual([m.id]);
  });

  it('다른 연결이 줄을 쥔 채 다른 키를 저장 → 대기 뒤 그 키를 남기고 끔', async () => {
    const m = await member('경합');
    grant(m, OLD);
    const v0 = raw(m)!.version;
    watch();
    expect(await runWhileHeld(m, setKey(m, 'aww_ai_models', '"{\\"anthropic\\":\\"claude-x\\"}"'))).toBe(1);
    const s = settingsOf(m);
    expect(s.aww_ai_models).toBe('{"anthropic":"claude-x"}');
    expect(s.support_access).toBe(false);
    expect(raw(m)!.version).toBe(v0 + 2);
    expect(audits(m)).toBe(1);
    expect(notified).toEqual([m.id]);
  });

  it('그사이 다시 동의(새 시각) → 끄지 않음·감사·알림 0', async () => {
    const m = await member('재동의');
    grant(m, OLD);
    watch();
    expect(await runWhileHeld(m, grantSql(m, FRESH))).toBe(0);
    const s = settingsOf(m);
    expect(s.support_access).toBe(true);
    expect(s.support_access_granted_time).toBe(FRESH);
    expect(audits(m)).toBe(0);
    expect(notified).toEqual([]);
  });

  it('그사이 회원이 이미 끔 → 건너뜀·감사 중복 0·버전 그대로', async () => {
    const m = await member('이미해제');
    grant(m, OLD);
    watch();
    expect(await runWhileHeld(m, setKey(m, 'support_access', 'false'))).toBe(0);
    const v1 = raw(m)!.version;
    expect(settingsOf(m).support_access).toBe(false);
    expect(settingsOf(m).support_access_granted_time).toBe(OLD);
    expect(raw(m)!.version).toBe(v1);
    expect(audits(m)).toBe(0);
    expect(notified).toEqual([]);
  });

  it('그사이 줄이 삭제됨 → 건너뜀·다시 만들지 않음', async () => {
    const m = await member('삭제');
    grant(m, OLD);
    watch();
    expect(await runWhileHeld(m, `DELETE FROM records WHERE tbl = 'user_settings' AND id = '${m.id}';`)).toBe(0);
    expect(raw(m)).toBeUndefined();
    expect(audits(m)).toBe(0);
    expect(notified).toEqual([]);
  });

  it('기한 전·동의 시각 없음 → 변화 0', async () => {
    const a = await member('기한전');
    const b = await member('시각없음');
    grant(a, FRESH);
    db.db.exec(setKey(b, 'support_access', 'true'));
    const va = raw(a)!.version;
    const vb = raw(b)!.version;
    watch();
    expect(run()).toBe(0);
    expect(settingsOf(a).support_access).toBe(true);
    expect(settingsOf(b).support_access).toBe(true);
    expect(raw(a)!.version).toBe(va);
    expect(raw(b)!.version).toBe(vb);
    expect(notified).toEqual([]);
  });

  it('둘째 줄 쓰기 실패 → 첫 줄만 커밋·둘째 줄 되돌림(알림·감사 0) → 다시 돌리면 둘째 줄만, 그 뒤 재실행은 0', async () => {
    const [x, y] = [await member('실패1'), await member('실패2')];
    const [first, second] = [x, y].sort((p, q) => (p.id < q.id ? -1 : 1));
    grant(first, OLD);
    grant(second, OLD);
    const v2 = raw(second)!.version;
    const other = postgres(process.env.AWW_DATABASE_URL!, { max: 1, onnotice: () => {} });
    try {
      await other.unsafe(`
        CREATE OR REPLACE FUNCTION aww_sae_fail() RETURNS trigger AS $f$
        BEGIN
          IF NEW.tbl = 'user_settings' AND NEW.id = '${second.id}' THEN RAISE EXCEPTION 'injected'; END IF;
          RETURN NEW;
        END $f$ LANGUAGE plpgsql;
        DROP TRIGGER IF EXISTS aww_sae_fail ON records;
        CREATE TRIGGER aww_sae_fail BEFORE INSERT OR UPDATE ON records FOR EACH ROW EXECUTE FUNCTION aww_sae_fail();
      `).simple();
      watch();
      expect(() => run()).toThrow(/injected/);
      expect(settingsOf(first).support_access).toBe(false);
      expect(audits(first)).toBe(1);
      expect(settingsOf(second).support_access).toBe(true);
      expect(raw(second)!.version).toBe(v2);
      expect(audits(second)).toBe(0);
      expect(notified).toEqual([first.id]);
    } finally {
      await other.unsafe('DROP TRIGGER IF EXISTS aww_sae_fail ON records; DROP FUNCTION IF EXISTS aww_sae_fail();').simple();
      await other.end();
    }
    spy?.mockRestore();
    watch();
    expect(run()).toBe(1);
    expect(settingsOf(second).support_access).toBe(false);
    expect(audits(first)).toBe(1);
    expect(audits(second)).toBe(1);
    expect(notified).toEqual([second.id]);
    spy?.mockRestore();
    watch();
    expect(run()).toBe(0);
    expect(audits(second)).toBe(1);
    expect(notified).toEqual([]);
  });

});

// 2026-11-21 WS-SUPPORT-ACCESS-EXPIRY-SPACE: 워크스페이스 동의(space 분기)도 줄마다 잠그고 최신 값으로 재확인하는지
describe('워크스페이스 지원 접근 자동 해제(space)', () => {
  let sent: string[] = [];
  let bspy: ReturnType<typeof vi.spyOn> | null = null;
  const watchSpace = () => {
    sent = [];
    bspy = vi.spyOn(rt.realtime, 'broadcastChanges').mockImplementation(((changes: { table: string; record: { id: string } }[]) =>
      void changes.forEach((c) => c.table === 'space' && sent.push(c.record.id))) as any);
  };
  afterEach(() => { bspy?.mockRestore(); bspy = null; });
  const spaceRaw = (sid: string) => db.db.prepare("SELECT version, data FROM records WHERE tbl = 'space' AND id = ?").get(sid) as { version: number; data: string } | undefined;
  const spaceSettings = (sid: string) => JSON.parse(spaceRaw(sid)!.data).settings ?? {};
  const setSpaceKey = (sid: string, key: string, json: string) =>
    `UPDATE records SET version = version + 1, data = jsonb_set(jsonb_set(data::jsonb, '{settings,${key}}', '${json}'), '{version}', to_jsonb(version + 1))::text WHERE tbl = 'space' AND id = '${sid}';`;
  const grantSpaceSql = (sid: string, since: unknown) => setSpaceKey(sid, 'support_access', 'true') + setSpaceKey(sid, 'support_access_granted_time', JSON.stringify(since));
  const spaceAudits = (sid: string) => Number((db.db.prepare("SELECT COUNT(*) AS c FROM audit_log WHERE event = 'workspace_data_access_consent_revoked' AND target_id = ?").get(sid) as { c: number }).c);
  const newSpace = async (name: string) => spaces.get((await member(name)).id)!;
  async function runWhileSpaceHeld(sid: string, updateSql: string) {
    const h = holdRows([{ tbl: 'space', id: sid }], updateSql);
    let n = -1;
    try {
      await h.ready();
      n = run();
      expect(await h.signal()).toEqual({ seen: true, wait_type: 'Lock' });
    } finally {
      await h.end();
    }
    return n;
  }

  it('기한 지난 동의: 두 키만 끄고 다른 설정·버전 +1 보존, 방송·감사 1번, 다시 돌리면 0', async () => {
    const sid = await newSpace('공간기본');
    db.db.exec(setSpaceKey(sid, 'aww_probe', '"keep"') + grantSpaceSql(sid, OLD));
    const v0 = spaceRaw(sid)!.version;
    watchSpace();
    expect(run()).toBe(1);
    const s = spaceSettings(sid);
    expect(s.support_access).toBe(false);
    expect(s.support_access_granted_time).toBeNull();
    expect(s.aww_probe).toBe('keep');
    expect(spaceRaw(sid)!.version).toBe(v0 + 1);
    expect(spaceAudits(sid)).toBe(1);
    expect(sent).toEqual([sid]);
    bspy?.mockRestore();
    watchSpace();
    expect(run()).toBe(0);
    expect(spaceAudits(sid)).toBe(1);
    expect(sent).toEqual([]);
  });

  it('다른 연결이 줄을 쥔 채 다른 설정을 저장 → 대기 뒤 그 설정을 남기고 끔', async () => {
    const sid = await newSpace('공간경합');
    db.db.exec(grantSpaceSql(sid, OLD));
    const v0 = spaceRaw(sid)!.version;
    watchSpace();
    expect(await runWhileSpaceHeld(sid, setSpaceKey(sid, 'member_requests', '[{"id":"r1","emails":["x@example.com"]}]'))).toBe(1);
    const s = spaceSettings(sid);
    expect(s.member_requests).toEqual([{ id: 'r1', emails: ['x@example.com'] }]);
    expect(s.support_access).toBe(false);
    expect(s.support_access_granted_time).toBeNull();
    expect(spaceRaw(sid)!.version).toBe(v0 + 2);
    expect(spaceAudits(sid)).toBe(1);
    expect(sent).toEqual([sid]);
  });

  it('그사이 다시 동의(새 시각) → 끄지 않음·방송·감사 0', async () => {
    const sid = await newSpace('공간재동의');
    db.db.exec(grantSpaceSql(sid, OLD));
    watchSpace();
    expect(await runWhileSpaceHeld(sid, setSpaceKey(sid, 'support_access_granted_time', String(FRESH)))).toBe(0);
    expect(spaceSettings(sid).support_access).toBe(true);
    expect(spaceSettings(sid).support_access_granted_time).toBe(FRESH);
    expect(spaceAudits(sid)).toBe(0);
    expect(sent).toEqual([]);
  });

  it('그사이 동의를 끔 → 건너뜀·버전 그대로·방송·감사 0', async () => {
    const sid = await newSpace('공간해제');
    db.db.exec(grantSpaceSql(sid, OLD));
    watchSpace();
    expect(await runWhileSpaceHeld(sid, setSpaceKey(sid, 'support_access', 'false'))).toBe(0);
    const v1 = spaceRaw(sid)!.version;
    expect(spaceSettings(sid).support_access).toBe(false);
    expect(spaceSettings(sid).support_access_granted_time).toBe(OLD);
    expect(run()).toBe(0);
    expect(spaceRaw(sid)!.version).toBe(v1);
    expect(spaceAudits(sid)).toBe(0);
    expect(sent).toEqual([]);
  });

  it('그사이 줄이 삭제됨 → 건너뜀·다시 만들지 않음', async () => {
    const sid = await newSpace('공간삭제');
    db.db.exec(grantSpaceSql(sid, OLD));
    watchSpace();
    expect(await runWhileSpaceHeld(sid, `DELETE FROM records WHERE tbl = 'space' AND id = '${sid}';`)).toBe(0);
    expect(spaceRaw(sid)).toBeUndefined();
    expect(spaceAudits(sid)).toBe(0);
    expect(sent).toEqual([]);
  });

  it('이미 꺼짐·기한 전·시각 없음·잘못된 시각 → 변화 0', async () => {
    const [off, fresh, none, bad] = [await newSpace('공간꺼짐'), await newSpace('공간기한전'), await newSpace('공간시각없음'), await newSpace('공간잘못된시각')];
    db.db.exec(setSpaceKey(off, 'support_access', 'false') + setSpaceKey(off, 'support_access_granted_time', String(OLD)));
    db.db.exec(grantSpaceSql(fresh, FRESH));
    db.db.exec(setSpaceKey(none, 'support_access', 'true'));
    db.db.exec(grantSpaceSql(bad, 'not-a-time'));
    const ids = [off, fresh, none, bad];
    const v = ids.map((sid) => spaceRaw(sid)!.version);
    watchSpace();
    expect(run()).toBe(0);
    expect(ids.map((sid) => spaceRaw(sid)!.version)).toEqual(v);
    expect(spaceSettings(fresh).support_access).toBe(true);
    expect(spaceSettings(none).support_access).toBe(true);
    expect(spaceSettings(bad).support_access).toBe(true);
    expect(ids.map(spaceAudits)).toEqual([0, 0, 0, 0]);
    expect(sent).toEqual([]);
    // 다음 시험에 섞이지 않게 끈다
    db.db.exec(ids.map((sid) => setSpaceKey(sid, 'support_access', 'false')).join(''));
  });

  it('잠금 대기 중 삭제 표시(deleted_time) → 건너뜀·삭제 표시와 동의 값 그대로·방송·감사 0, 다음 회차도 후보에서 빠짐', async () => {
    const sid = await newSpace('공간삭제표시');
    db.db.exec(grantSpaceSql(sid, OLD));
    const softDelete = `UPDATE records SET version = version + 1, data = jsonb_set(jsonb_set(jsonb_set(data::jsonb, '{deleted_time}', '${NOW}'), '{permissions}', '[]'), '{version}', to_jsonb(version + 1))::text WHERE tbl = 'space' AND id = '${sid}';`;
    watchSpace();
    expect(await runWhileSpaceHeld(sid, softDelete)).toBe(0);
    const after = JSON.parse(spaceRaw(sid)!.data);
    const v1 = spaceRaw(sid)!.version;
    expect(after.deleted_time).toBe(NOW);
    expect(after.permissions).toEqual([]);
    expect(after.settings.support_access).toBe(true);
    expect(after.settings.support_access_granted_time).toBe(OLD);
    expect(spaceAudits(sid)).toBe(0);
    expect(sent).toEqual([]);
    expect(run()).toBe(0);
    expect(spaceRaw(sid)!.version).toBe(v1);
    expect(spaceAudits(sid)).toBe(0);
    expect(sent).toEqual([]);
  });

  it('잘못된 동의 시각(0·"0"·""·"Infinity"·"-Infinity"·true·객체·배열·음수) → 만료하지 않고 값 그대로 보존', async () => {
    const bad: unknown[] = [0, '0', '', 'Infinity', '-Infinity', true, { t: OLD }, [OLD], -OLD];
    const sids: string[] = [];
    for (const [i, v] of bad.entries()) {
      const sid = await newSpace(`공간시각오류${i}`);
      db.db.exec(grantSpaceSql(sid, v));
      sids.push(sid);
    }
    const before = sids.map((sid) => spaceRaw(sid)!);
    watchSpace();
    expect(run()).toBe(0);
    sids.forEach((sid, i) => {
      expect(spaceRaw(sid)!.version).toBe(before[i].version);
      expect(spaceSettings(sid).support_access).toBe(true);
      expect(spaceSettings(sid).support_access_granted_time).toEqual(bad[i]);
    });
    expect(sids.map(spaceAudits)).toEqual(sids.map(() => 0));
    expect(sent).toEqual([]);
    db.db.exec(sids.map((sid) => setSpaceKey(sid, 'support_access', 'false')).join(''));
  });

  it('가운데 줄 쓰기 실패 → 그 줄만 되돌림(방송·감사 0)·앞뒤 줄은 커밋·예외는 끝난 뒤 위로 → 다시 돌리면 그 줄만', async () => {
    const made = [await newSpace('공간실패1'), await newSpace('공간실패2'), await newSpace('공간실패3')].sort();
    const [first, middle, last] = made;
    db.db.exec(made.map((sid) => grantSpaceSql(sid, OLD)).join(''));
    const vm = spaceRaw(middle)!.version;
    const other = postgres(process.env.AWW_DATABASE_URL!, { max: 1, onnotice: () => {} });
    try {
      await other.unsafe(`
        CREATE OR REPLACE FUNCTION aww_sae_space_fail() RETURNS trigger AS $f$
        BEGIN
          IF NEW.tbl = 'space' AND NEW.id = '${middle}' THEN RAISE EXCEPTION 'injected-space'; END IF;
          RETURN NEW;
        END $f$ LANGUAGE plpgsql;
        DROP TRIGGER IF EXISTS aww_sae_space_fail ON records;
        CREATE TRIGGER aww_sae_space_fail BEFORE INSERT OR UPDATE ON records FOR EACH ROW EXECUTE FUNCTION aww_sae_space_fail();
      `).simple();
      watchSpace();
      expect(() => run()).toThrow(/injected-space/);
      expect(spaceSettings(first).support_access).toBe(false);
      expect(spaceSettings(last).support_access).toBe(false);
      expect(spaceSettings(middle).support_access).toBe(true);
      expect(spaceSettings(middle).support_access_granted_time).toBe(OLD);
      expect(spaceRaw(middle)!.version).toBe(vm);
      expect([first, middle, last].map(spaceAudits)).toEqual([1, 0, 1]);
      expect(sent).toEqual([first, last]);
    } finally {
      await other.unsafe('DROP TRIGGER IF EXISTS aww_sae_space_fail ON records; DROP FUNCTION IF EXISTS aww_sae_space_fail();').simple();
      await other.end();
    }
    bspy?.mockRestore();
    watchSpace();
    expect(run()).toBe(1);
    expect(spaceSettings(middle).support_access).toBe(false);
    expect([first, middle, last].map(spaceAudits)).toEqual([1, 1, 1]);
    expect(sent).toEqual([middle]);
  });
});
