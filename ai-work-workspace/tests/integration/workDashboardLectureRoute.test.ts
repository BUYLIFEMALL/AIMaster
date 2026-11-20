// 업무 현황판 강의 달력 — 공개 HTTP 진입점(/api/rpc/[name] POST)부터 실제 runtime까지. 2026-11-21 WS-LECTURE-DASHBOARD-LOCAL A2(Mac P2-2).
// 상태 조회 workInboxDashboardLectureStatus는 읽기 전용 진입(readOnlyRpcs) — 인증·권한·계정 확인은 다른 명령과 같고, 회원 준비(ensureMember)·
// AI 키·모델 예열·정시 작업·afterRpc를 하지 않으며 DB 0쓰기. 이메일 불일치·준비 미완료·권한 오류·남의 현황판도 0쓰기.
// 달력을 붙이는 workInboxDashboardLecture는 평소 명령 경로 그대로(명시 쓰기). 로컬 Postgres 전용 fixture만, 실키·실네트워크 0.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { setupLocalDb } from '../setup-local-db.mjs';

process.env.AWW_DATABASE_URL = await setupLocalDb({ reset: true });

const h = vi.hoisted(() => ({
  session: null as null | { id: string; email: string },
  pre: { aiKeys: 0, warm: 0, jobs: 0, after: 0, afterRpc: 0, admin: 0, fetch: 0 },
}));
vi.mock('next/server', async (orig) => ({ ...(await orig<typeof import('next/server')>()), after: () => { h.pre.after++; } }));
vi.mock('@/lib/access', () => ({
  checkProgramAccessApi: async () => (h.session ? { allowed: true, user: h.session } : { allowed: false, status: 401, error: '로그인이 필요합니다.' }),
}));
vi.mock('@/server/member', () => ({ memberFromUser: (u: { id: string; email: string }) => ({ id: u.id, email: u.email, name: '현황판시험' }) }));
vi.mock('@/server/memberJobs', () => ({ trackMemberJobs: async (fn: () => Promise<unknown>) => { h.pre.jobs++; return { result: await fn(), scheduled: false }; } }));
vi.mock('@/server/memberScheduling', () => ({ afterRpc: async () => { h.pre.afterRpc++; } }));
vi.mock('@/server/memberAiKeys', () => ({ loadMemberAiKeys: async () => { h.pre.aiKeys++; return {}; } }));
vi.mock('@/litpage/server/ai/models.ts', async (orig) => ({ ...(await orig<typeof import('../../src/litpage/server/ai/models.ts')>()), warmModelLists: async () => { h.pre.warm++; } }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => { h.pre.admin++; throw new Error('실제 Supabase 접근 금지(시험)'); } }));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { signOut: async () => ({}) } }) }));

let POST: typeof import('../../src/app/api/rpc/[name]/route.ts').POST;
let NextRequestCtor: typeof import('next/server').NextRequest;
let runtime: typeof import('../../src/server/runtime');
let db: typeof import('../../src/litpage/server/db.ts');

const kim = { id: 'b1b1b1b1-b1b1-4b1b-8b1b-b1b1b1b1b1b1', email: 'wd-route-kim@example.com', name: '킴' };
const lee = { id: 'b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2', email: 'wd-route-lee@example.com', name: '리' };
const fresh = { id: 'b3b3b3b3-b3b3-4b3b-8b3b-b3b3b3b3b3b3', email: 'wd-route-fresh@example.com', name: '새' };
const dash = new Map<string, string>();
const realFetch = globalThis.fetch;

beforeAll(async () => {
  ({ POST } = await import('../../src/app/api/rpc/[name]/route.ts'));
  ({ NextRequest: NextRequestCtor } = await import('next/server'));
  runtime = await import('../../src/server/runtime');
  db = await import('../../src/litpage/server/db.ts');
  for (const m of [kim, lee]) {
    await runtime.runRpc('loadAccountData', {}, m);
    await runtime.runRpc('createWorkspace', { name: `${m.name} 현황판 진입점` }, m);
    const space = Object.keys(((await runtime.runRpc('loadAccountData', {}, m)).body as any).recordMap.space)[0];
    const r = await runtime.runRpc('workInboxDashboard', {}, m);
    dash.set(m.id, (r.body as any).pageId);
    // 강의 일정 표: 템플릿 표를 이 공간의 강의 표로 적는다(서버 식별 규칙과 같은 조건)
    const t = await runtime.runRpc('getTemplate', { templateId: 'project-tracker', spaceId: space }, m);
    const st = db.withRequestCache(() => db.getRecord<any>('user_settings', m.id));
    db.withRequestCache(() => db.putRecord('user_settings', { ...st, version: (st.version ?? 0) + 1, settings: { ...st.settings, aww_lecture_schedule_db: { [space]: (t.body as any).pageId } } }));
  }
  globalThis.fetch = (async () => { h.pre.fetch++; throw new Error('외부 호출 금지(시험)'); }) as typeof fetch;
});
afterAll(() => { globalThis.fetch = realFetch; });
beforeEach(() => {
  h.pre = { aiKeys: 0, warm: 0, jobs: 0, after: 0, afterRpc: 0, admin: 0, fetch: 0 };
  h.session = { id: kim.id, email: kim.email };
});

async function call(name: string, payload: unknown, headers: Record<string, string> = {}) {
  const res = await POST(new NextRequestCtor(`http://localhost/api/rpc/${name}`, { method: 'POST', headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin', ...headers }, body: JSON.stringify(payload) }), { params: Promise.resolve({ name }) });
  return { status: res.status, body: await res.json() as any };
}
function snapshot(): Record<string, string> {
  const tables = db.db.prepare("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE' ORDER BY 1").all() as { t: string }[];
  const out: Record<string, string> = {};
  for (const { t } of tables) {
    const r = db.db.prepare(`SELECT count(*)::int AS n, md5(coalesce(string_agg(x::text, '|' ORDER BY x::text), '')) AS h FROM "${t}" x`).get() as { n: number; h: string };
    out[t] = `${r.n}:${r.h}`;
  }
  return out;
}
async function zeroWrites<T>(fn: () => Promise<T>): Promise<T> {
  const before = snapshot();
  const r = await fn();
  expect(snapshot()).toEqual(before);
  return r;
}
const quiet = () => expect(h.pre).toEqual({ aiKeys: 0, warm: 0, jobs: 0, after: 0, afterRpc: 0, admin: 0, fetch: 0 });

describe('공개 진입점 → workInboxDashboardLectureStatus(읽기 전용)', () => {
  it('정상: 200·상태, AI 키·모델 예열·정시 작업·afterRpc·외부 호출 0, DB 0쓰기', async () => {
    const r = await zeroWrites(() => call('workInboxDashboardLectureStatus', { pageId: dash.get(kim.id) }));
    expect(r).toEqual({ status: 200, body: { lecture: true, attached: false, canEdit: true } });
    quiet();
  });

  it('이메일(세션)이 회원 기록과 달라도 회원 기록·설정을 맞추거나 만들지 않는다 — 0쓰기', async () => {
    h.session = { id: kim.id, email: 'changed-email@example.com' };
    const r = await zeroWrites(() => call('workInboxDashboardLectureStatus', { pageId: dash.get(kim.id) }));
    expect(r.status).toBe(200);
    expect(db.withRequestCache(() => db.getRecord<any>('lit_user', kim.id)).email).toBe(kim.email);
    quiet();
  });

  it('화면이 기대한 계정(헤더)과 다르면 409 — 명령 전에 멈추고 0쓰기', async () => {
    const r = await zeroWrites(() => call('workInboxDashboardLectureStatus', { pageId: dash.get(kim.id) }, { 'x-aww-expected-account': lee.id }));
    expect(r.status).toBe(409);
    quiet();
  });

  it('준비되지 않은 회원(회원 기록 없음): 403, 회원·설정·공간을 만들지 않음 — 0쓰기', async () => {
    h.session = { id: fresh.id, email: fresh.email };
    const r = await zeroWrites(() => call('workInboxDashboardLectureStatus', { pageId: dash.get(kim.id) }));
    expect(r.status).toBe(403);
    expect(db.withRequestCache(() => db.getRecord<any>('lit_user', fresh.id))).toBeUndefined();
    expect(db.withRequestCache(() => db.getRecord<any>('user_settings', fresh.id))).toBeUndefined();
    quiet();
  });

  it('로그인 없음 401 / 남의 현황판 id 404 — 0쓰기', async () => {
    h.session = null;
    expect((await zeroWrites(() => call('workInboxDashboardLectureStatus', { pageId: dash.get(kim.id) }))).status).toBe(401);
    h.session = { id: lee.id, email: lee.email };
    expect((await zeroWrites(() => call('workInboxDashboardLectureStatus', { pageId: dash.get(kim.id) }))).status).toBe(404);
    quiet();
  });
});

describe('공개 진입점 → workInboxDashboardLecture(명시 쓰기, 평소 경로)', () => {
  /** 현황판 아래 강의 달력 연결 보기 수(살아 있는 것) */
  const lectureLinks = (m: { id: string }) => {
    const settings = db.withRequestCache(() => db.getRecord<any>('user_settings', m.id)).settings;
    const lecture = db.withRequestCache(() => db.getRecord<any>('block', Object.values(settings.aww_lecture_schedule_db)[0] as string));
    const walk = (id: string): any[] => (db.withRequestCache(() => db.getRecord<any>('block', id))?.content ?? []).flatMap((c: string) => {
      const b = db.withRequestCache(() => db.getRecord<any>('block', c));
      if (!b || b.alive === false) return [];
      return ['column_list', 'column'].includes(b.type) ? walk(b.id) : [b];
    });
    return walk(dash.get(m.id)!).filter((b) => b.type === 'collection_view' && b.collection_id === lecture.collection_id).length;
  };

  it('P3: 아직 안 붙은 현황판에 예전 화면의 action:"status"(또는 모르는 action)가 쓰기 명령으로 오면 400 — 달력을 붙이지 않는다', async () => {
    h.session = { id: lee.id, email: lee.email };
    expect(lectureLinks(lee)).toBe(0);
    for (const action of ['status', 'drop', '']) {
      const r = await call('workInboxDashboardLecture', { pageId: dash.get(lee.id), action });
      expect(r.status).toBe(400);
    }
    expect(lectureLinks(lee)).toBe(0);
    const s = await zeroWrites(() => call('workInboxDashboardLectureStatus', { pageId: dash.get(lee.id) }));
    expect(s.body).toEqual({ lecture: true, attached: false, canEdit: true });
    // action:"add"는 받는다(명시 붙이기) → 재호출은 멱등
    const add = await call('workInboxDashboardLecture', { pageId: dash.get(lee.id), action: 'add' });
    expect(add.status).toBe(200);
    expect(add.body.added).toBe(true);
    expect((await call('workInboxDashboardLecture', { pageId: dash.get(lee.id) })).body.added).toBe(false);
    expect(lectureLinks(lee)).toBe(1);
  });

  it('붙이면 200·added, 두 번째는 added false — 쓰기 명령은 평소처럼 회원 준비·후처리 경로를 탄다', async () => {
    const r = await call('workInboxDashboardLecture', { pageId: dash.get(kim.id) });
    expect(r.status).toBe(200);
    expect(r.body.added).toBe(true);
    expect(h.pre.jobs).toBe(1);
    const again = await call('workInboxDashboardLecture', { pageId: dash.get(kim.id) });
    expect(again.body.added).toBe(false);
    const s = await zeroWrites(() => call('workInboxDashboardLectureStatus', { pageId: dash.get(kim.id) }));
    expect(s.body).toEqual({ lecture: true, attached: true, canEdit: true });
  });

  it('남의 현황판에 붙이기는 404', async () => {
    h.session = { id: lee.id, email: lee.email };
    expect((await call('workInboxDashboardLecture', { pageId: dash.get(kim.id) })).status).toBe(404);
  });
});
