// 유휴 버전 저장(pages.ts idleSnapshotTick) — 2026-11-20 WS-IDLE-SNAPSHOT-SKIP A1(Master msg_0ad5cdfb02d4).
// DB 다리(pg/bridge.ts)만 모의하고 가짜 타이머로 실제 15초 타이머를 돌린다 — 실제 DB·네트워크 0.
// (1) 타이머가 첫 질의를 부른 요청의 캐시를 물려받지 않고 주기마다 최신 값을 읽는지
// (2) 주기 사이에 「변경 없으면 건너뛰기」를 두지 않는다 — 매 주기 비교(2026-11-20 A3, Master msg_cde5e1b27420: 변경 번호로 건너뛰는
//     방식은 번호·커밋·거래 번호 순서가 뒤집히는 반례가 있어 뺐다). 실제 PG 반례는 idleSnapshotLateCommit.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  calls: [] as { text: string; params: unknown[] }[],
  onQuery: null as null | ((text: string, params: unknown[]) => Record<string, unknown>[] | undefined),
}));
vi.mock('../../src/litpage/server/pg/bridge.ts', () => {
  class PgError extends Error {
    code: string | null;
    constructor(message: string, code: string | null) {
      super(message);
      this.code = code;
    }
  }
  return {
    PgError,
    execSync: (text: string) => { h.calls.push({ text, params: [] }); },
    querySync: (text: string, params: unknown[] = []) => {
      h.calls.push({ text, params });
      const rows = h.onQuery?.(text, params) ?? [];
      return { rows, count: rows.length };
    },
    closeBridge: () => {},
  };
});

const SERVER = new URL('../../src/litpage/server/', import.meta.url).href;
const RUNTIME = new URL('../../src/server/runtime.ts', import.meta.url).href;
async function loadEverything() {
  await import(SERVER + 'api/modules.generated.ts');
  await import(RUNTIME);
  return import(SERVER + 'db.ts');
}

const NOW = Date.parse('2026-11-20T00:00:00Z');
const S = 'space-1';
const U = 'user-1';
const pageRec = (id: string, title: string, extra: Record<string, unknown> = {}) => ({
  id, type: 'page', alive: true, version: 1, space_id: S, parent_table: 'space', parent_id: S, content: [],
  properties: { title: [[title]] }, created_by_id: U, last_edited_by_id: U, ...extra,
});

/** 가짜 DB 상태: 쪽들의 레코드·최신 버전·활동 시각, 공간의 마지막 변경 번호 */
interface World { pages: Map<string, any>; snap: Map<string, string>; last: Map<string, number>; lsn: number; failSnapFor?: string | null; spaceOfActivity?: string | null }
let world: World;
function install() {
  h.onQuery = (text, params) => {
    if (/FROM activity WHERE created_time > (?:\?|\$\d+)/.test(text)) {
      return [...world.last.entries()].map(([page_id, last]) => ({ page_id, last, space_id: world.spaceOfActivity === undefined ? S : world.spaceOfActivity }));
    }
    if (/FROM snapshots WHERE page_id = (?:\?|\$\d+)/.test(text)) {
      const id = String(params[0]);
      if (world.failSnapFor === id) throw new Error('일부러 실패');
      const data = world.snap.get(id);
      return data ? [{ id: `snap-${id}`, created_time: NOW - 10 * 60_000, data }] : [];
    }
    if (/SELECT DISTINCT user_id FROM activity/.test(text)) return [{ user_id: U }];
    if (/SELECT data FROM records WHERE tbl = (?:\?|\$\d+) AND id = (?:\?|\$\d+)/.test(text)) {
      const rec = params[0] === 'block' ? world.pages.get(String(params[1])) : undefined;
      return rec ? [{ data: JSON.stringify(rec) }] : [];
    }
    if (/INSERT INTO snapshots/.test(text)) {
      // 실제처럼 새 버전이 최신이 된다
      const [, pageId, , , , data] = params as string[];
      world.snap.set(String(pageId), String(data));
      return [];
    }
    return [];
  };
}
/** 쪽의 지금 내용을 최신 버전으로 맞춰 둔다(= 「내용 같음」 상태) */
const snapEqual = (id: string) => world.snap.set(id, JSON.stringify({ blocks: [world.pages.get(id)] }));
const tick = () => vi.advanceTimersByTimeAsync(15_000);
// 2026-11-20 WS-IDLE-SNAPSHOT-STAGE1: 대기 목록 — 새로 등록된 쪽은 등록된 주기가 아니라 그 다음 주기에 판정된다.
// 그래서 각 시험은 「등록 주기(판정 없음)」를 먼저 돌리고, 판정을 기대하는 주기에서는 그 쪽이 실제로 판정됐는지 확인한다
// (부정 단언이 등록만 한 주기에서 우연히 통과하지 않게).
const lastStats = async () => (await import(SERVER + 'api/modules/pages.ts')).idleSnapshotTickStats();
/** 등록 주기: 판정 없이 대기에만 넣는다 */
async function registerTick(...ids: string[]) {
  await tick();
  const s = await lastStats();
  expect(s?.evaluated).toEqual([]);
  const order = (await import(SERVER + 'api/modules/pages.ts')).idleSnapshotQueueOrder();
  for (const id of ids) expect(order, id).toContain(id);
}
/** 평가 주기: 그 쪽들이 이 주기에 실제로 판정됐는지 확인하고 결과를 돌려준다 */
async function evalTick(...ids: string[]) {
  await tick();
  const got = Object.fromEntries((await lastStats())?.evaluated ?? []);
  for (const id of ids) expect(got[id], id).toBeDefined();
  return got;
}
const callsSince = (i: number) => h.calls.slice(i);
const snapReads = (from: number, id: string) => callsSince(from).filter((c) => /FROM snapshots WHERE page_id/.test(c.text) && c.params[0] === id).length;
const recordReads = (from: number, id: string) => callsSince(from).filter((c) => /SELECT data FROM records WHERE tbl = (?:\?|\$\d+) AND id = (?:\?|\$\d+)/.test(c.text) && c.params[1] === id).length;
const inserts = (from: number, id?: string) => callsSince(from).filter((c) => /INSERT INTO snapshots/.test(c.text) && (id === undefined || c.params[1] === id)).length;

beforeEach(() => {
  vi.resetModules();
  h.calls = [];
  h.onQuery = null;
  vi.useFakeTimers({ now: NOW });
  world = { pages: new Map(), snap: new Map(), last: new Map(), lsn: 100 };
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** 첫 질의를 「요청 안」(withRequestCache)에서 일으켜 시작 작업(15초 타이머 등록)이 그 맥락에서 돌게 한다 — 운영의 첫 요청과 같은 모양 */
async function startInsideRequest() {
  const db = await loadEverything();
  install();
  db.withRequestCache(() => { db.db.prepare('SELECT 1 AS first_request_query').get(); });
  return db;
}

describe('타이머의 요청 캐시', () => {
  // 가짜 타이머는 비동기 맥락(AsyncLocalStorage)을 넘겨주지 않으므로 이 두 시험만 진짜 타이머(수 ms)로 원리를 확인한다
  for (const [label, inside, expected] of [['첫 질의가 요청 안', true, 1], ['첫 질의가 요청 밖', false, 2]] as const) {
    it(`원리: ${label}에서 나오면 시작 작업이 건 타이머는 ${inside ? '그 요청의 캐시를 물려받는다(두 번째 읽기가 DB에 가지 않음)' : '캐시가 없다(매번 DB)'}`, async () => {
      vi.useRealTimers();
      const db = await loadEverything();
      install();
      world.pages.set('px', pageRec('px', 'x'));
      const fired: Promise<void>[] = [];
      db.atStartup(() => {
        for (const ms of [5, 30]) fired.push(new Promise((res) => setTimeout(() => { db.getRecord('block', 'px'); res(); }, ms)));
      }, 'test timers');
      if (inside) db.withRequestCache(() => { db.db.prepare('SELECT 1 AS first_request_query').get(); });
      else db.db.prepare('SELECT 1 AS first_query_outside').get();
      await Promise.all(fired);
      expect(recordReads(0, 'px')).toBe(expected);
    });
  }

  it('고친 뒤: 한 주기는 물려받은 캐시가 아니라 새 캐시로 돌아 바뀐 레코드를 읽고 새 버전을 남긴다', async () => {
    const db = await startInsideRequest();
    const pages = await import(SERVER + 'api/modules/pages.ts');
    world.pages.set('p1', pageRec('p1', '처음'));
    world.last.set('p1', NOW - 5 * 60_000);
    snapEqual('p1');
    // 준비: 등록 주기(판정 없음) — p1을 대기에 넣는다
    const reg = pages.runIdleSnapshotTick();
    expect(reg.evaluated).toEqual([]);
    expect(pages.idleSnapshotQueueOrder()).toEqual(['p1']);
    db.withRequestCache(() => {
      expect(db.getRecord<any>('block', 'p1')?.properties.title[0][0]).toBe('처음'); // 바깥(물려받을) 캐시에 옛 값
      world.pages.set('p1', pageRec('p1', '바뀐 제목', { version: 2 }));
      world.lsn = 101;
      const s = pages.runIdleSnapshotTick(); // 옛 캐시를 심은 상태에서 p1을 실제로 판정하는 주기
      expect(s.evaluated).toEqual([['p1', 'written']]);
    });
    expect(world.snap.get('p1')).toContain('바뀐 제목');
  });
});

describe('주기 사이 건너뛰기 없음', () => {
  it('「내용 같음」인 쪽도 다음 주기에 다시 비교하고, 변경 번호를 읽지 않는다', async () => {
    await startInsideRequest();
    for (const id of ['p1', 'p2']) {
      world.pages.set(id, pageRec(id, id));
      world.last.set(id, NOW - 5 * 60_000);
      snapEqual(id);
    }
    await registerTick('p1', 'p2');
    expect(await evalTick('p1', 'p2')).toEqual({ p1: 'same', p2: 'same' });
    expect(inserts(0)).toBe(0);
    await registerTick('p1', 'p2'); // 완료된 두 쪽이 다시 대기에 들어가는 주기
    const i = h.calls.length;
    expect(await evalTick('p1', 'p2')).toEqual({ p1: 'same', p2: 'same' });
    for (const id of ['p1', 'p2']) expect(snapReads(i, id), id).toBeGreaterThan(0);
    expect(h.calls.filter((c) => /FROM changes/.test(c.text))).toHaveLength(0);
  });

  it('변경 번호가 그대로여도(번호만으로는 「변경 없음」) 바뀐 내용을 다음 주기에 새 버전으로 남긴다', async () => {
    await startInsideRequest();
    world.pages.set('p1', pageRec('p1', '원래'));
    world.last.set('p1', NOW - 5 * 60_000);
    snapEqual('p1');
    await registerTick('p1');
    expect(await evalTick('p1')).toEqual({ p1: 'same' });
    expect(inserts(0)).toBe(0);
    world.pages.set('p1', pageRec('p1', '늦게 보인 변경', { version: 2 })); // world.lsn은 그대로
    await registerTick('p1');
    const i = h.calls.length;
    expect(await evalTick('p1')).toEqual({ p1: 'written' });
    expect(inserts(i, 'p1')).toBe(1);
    expect(world.snap.get('p1')).toContain('늦게 보인 변경');
  });

  it('비교 도중 실패해도 다음 주기에 다시 시도한다', async () => {
    await startInsideRequest();
    world.pages.set('p1', pageRec('p1', 'a'));
    world.last.set('p1', NOW - 5 * 60_000);
    snapEqual('p1');
    world.failSnapFor = 'p1';
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    await registerTick('p1');
    expect(err).not.toHaveBeenCalled();
    expect(await evalTick('p1')).toEqual({ p1: 'failed' }); // 오류 주입이 실제 판정에서 일어남
    expect(err).toHaveBeenCalled();
    world.failSnapFor = null;
    const i = h.calls.length;
    expect(await evalTick('p1')).toEqual({ p1: 'same' }); // 실패한 쪽은 대기에 남아 다음 주기에 다시 판정
    expect(snapReads(i, 'p1')).toBeGreaterThan(0);
  });
});
