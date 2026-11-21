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

  it('space 분기는 예전 그대로: 기한 지난 워크스페이스 동의를 끔', async () => {
    const m = await member('공간');
    const sid = spaces.get(m.id)!;
    db.db.exec(`UPDATE records SET version = version + 1, data = jsonb_set(jsonb_set(data::jsonb, '{settings,support_access}', 'true'), '{settings,support_access_granted_time}', '${OLD}')::text WHERE tbl = 'space' AND id = '${sid}';`);
    watch();
    expect(run()).toBe(1);
    const sp = JSON.parse((db.db.prepare("SELECT data FROM records WHERE tbl = 'space' AND id = ?").get(sid) as { data: string }).data);
    expect(sp.settings.support_access).toBe(false);
    expect(sp.settings.support_access_granted_time).toBeNull();
  });
});
