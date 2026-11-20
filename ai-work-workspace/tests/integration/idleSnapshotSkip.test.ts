// 유휴 버전 저장(pages.ts idleSnapshotTick) — 2026-11-20 WS-IDLE-SNAPSHOT-SKIP A1(Master msg_0ad5cdfb02d4).
// DB 다리(pg/bridge.ts)만 모의하고 가짜 타이머로 실제 15초 타이머를 돌린다 — 실제 DB·네트워크 0.
// (1) 타이머가 첫 질의를 부른 요청의 캐시를 물려받지 않고 주기마다 최신 값을 읽는지
// (2) 같은 쪽을 「내용 같음」으로 확인한 뒤 그 공간에 새 변경이 없으면 다음 주기에 다시 비교하지 않는지
// (3) 새 변경(편집·권한·삭제·이동은 모두 레코드 쓰기 = 변경 번호 증가)·확인 실패·기억 상한에서 잘못 건너뛰지 않는지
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
interface World { pages: Map<string, any>; snap: Map<string, string>; last: Map<string, number>; lsn: number; inflight?: number; failSnapFor?: string | null; spaceOfActivity?: string | null }
let world: World;
function install() {
  h.onQuery = (text, params) => {
    if (/FROM activity WHERE created_time > (?:\?|\$\d+)/.test(text)) {
      return [...world.last.entries()].map(([page_id, last]) => ({ page_id, last, space_id: world.spaceOfActivity === undefined ? S : world.spaceOfActivity }));
    }
    if (/MAX\(lsn\) FROM changes WHERE space_id = (?:\?|\$\d+)/.test(text)) return [{ m: world.lsn, inflight: world.inflight ?? 0 }];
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
    db.withRequestCache(() => {
      expect(db.getRecord<any>('block', 'p1')?.properties.title[0][0]).toBe('처음'); // 바깥(물려받을) 캐시에 옛 값
      world.pages.set('p1', pageRec('p1', '바뀐 제목', { version: 2 }));
      world.lsn = 101;
      pages.runIdleSnapshotTick();
    });
    expect(world.snap.get('p1')).toContain('바뀐 제목');
  });
});

describe('「내용 같음」 확인 뒤 다시 비교하지 않기', () => {
  it('같은 공간에 새 변경이 없으면 다음 주기에는 그 쪽의 버전·작성자·레코드를 읽지 않는다', async () => {
    await startInsideRequest();
    for (const id of ['p1', 'p2']) {
      world.pages.set(id, pageRec(id, id));
      world.last.set(id, NOW - 5 * 60_000);
      snapEqual(id);
    }
    await tick();
    expect(inserts(0)).toBe(0); // 내용 같음 → 새 버전 없음
    const i = h.calls.length;
    await tick();
    for (const id of ['p1', 'p2']) {
      expect(snapReads(i, id), id).toBe(0);
      expect(recordReads(i, id), id).toBe(0);
    }
    expect(callsSince(i).filter((c) => /SELECT DISTINCT user_id FROM activity/.test(c.text))).toHaveLength(0);
    // 주기당 공간 하나에 변경 번호 1번만 읽는다
    expect(callsSince(i).filter((c) => /MAX\(lsn\) FROM changes/.test(c.text))).toHaveLength(1);
  });

  it('변경 번호를 내용 비교보다 먼저 읽는다(비교 중에 들어온 변경은 다음 주기에 다시 본다)', async () => {
    await startInsideRequest();
    world.pages.set('p1', pageRec('p1', 'a'));
    world.last.set('p1', NOW - 5 * 60_000);
    snapEqual('p1');
    const i = h.calls.length;
    await tick();
    const order = callsSince(i).map((c) => c.text);
    const lsnAt = order.findIndex((t) => /MAX\(lsn\) FROM changes/.test(t));
    const snapAt = order.findIndex((t) => /FROM snapshots WHERE page_id/.test(t));
    expect(lsnAt).toBeGreaterThan(-1);
    expect(lsnAt).toBeLessThan(snapAt);
  });

  for (const [label, change] of [
    ['내용 편집', (p: any) => ({ ...p, properties: { title: [['편집됨']] }, version: 2 })],
    ['권한 변경', (p: any) => ({ ...p, permissions: [{ type: 'user_permission', user_id: 'other', role: 'reader' }], version: 2 })],
    ['다른 곳으로 이동', (p: any) => ({ ...p, parent_id: 'page-x', parent_table: 'block', version: 2 })],
  ] as const) {
    it(`새 변경(${label})이 있으면 다시 비교하고 새 버전을 남긴다`, async () => {
      await startInsideRequest();
      world.pages.set('p1', pageRec('p1', '원래'));
      world.last.set('p1', NOW - 5 * 60_000);
      snapEqual('p1');
      await tick();
      expect(inserts(0)).toBe(0);
      world.pages.set('p1', change(world.pages.get('p1')));
      world.lsn = 101; // 레코드 쓰기는 모두 변경 기록을 남긴다(putRecord)
      world.last.set('p1', NOW + 15_000 - 2 * 60_000); // 같은 거래의 활동
      const i = h.calls.length;
      await tick();
      expect(snapReads(i, 'p1')).toBeGreaterThan(0);
      expect(inserts(i, 'p1')).toBe(1);
    });
  }

  it('삭제(휴지통)된 쪽은 버전을 남기지 않고, 되살리는 변경이 오면 다시 본다', async () => {
    await startInsideRequest();
    world.pages.set('p1', pageRec('p1', '원래', { alive: false }));
    world.last.set('p1', NOW - 5 * 60_000);
    snapEqual('p1');
    await tick();
    expect(inserts(0)).toBe(0);
    world.pages.set('p1', pageRec('p1', '되살림', { version: 3 }));
    world.lsn = 102;
    const i = h.calls.length;
    await tick();
    expect(inserts(i, 'p1')).toBe(1);
  });

  it('늦은 커밋 반례 대비: 같은 질의에서 진행 중 쓰기 거래가 있으면 그 주기의 판정은 기억하지 않고, 없어진 뒤에야 기억한다', async () => {
    await startInsideRequest();
    world.pages.set('p1', pageRec('p1', 'a'));
    world.last.set('p1', NOW - 5 * 60_000);
    snapEqual('p1');
    world.inflight = 2;
    await tick();
    let i = h.calls.length;
    await tick();
    expect(snapReads(i, 'p1')).toBeGreaterThan(0); // 진행 중 거래가 있던 주기의 판정은 믿지 않음
    world.inflight = 0;
    await tick(); // 이번엔 기억
    i = h.calls.length;
    await tick();
    expect(snapReads(i, 'p1')).toBe(0);
    // 번호와 진행 중 거래 수를 한 문장(같은 스냅숏)에서 읽는다
    const q = h.calls.find((c) => /MAX\(lsn\) FROM changes/.test(c.text))!.text;
    expect(q).toMatch(/pg_snapshot_xip\(pg_current_snapshot\(\)\)/);
  });

  it('다른 공간의 변경은 이 공간의 쪽을 다시 비교하게 하지 않는다(공간별 번호)', async () => {
    await startInsideRequest();
    world.pages.set('p1', pageRec('p1', 'a'));
    world.last.set('p1', NOW - 5 * 60_000);
    snapEqual('p1');
    await tick();
    const i = h.calls.length;
    await tick();
    expect(snapReads(i, 'p1')).toBe(0);
    const lsnParams = callsSince(i).filter((c) => /MAX\(lsn\) FROM changes/.test(c.text)).map((c) => c.params[0]);
    expect(lsnParams).toEqual([S]);
  });

  it('활동에 공간이 없으면(예전 기록) 건너뛰지 않고 예전처럼 매번 비교한다', async () => {
    await startInsideRequest();
    world.spaceOfActivity = null;
    world.pages.set('p1', pageRec('p1', 'a'));
    world.last.set('p1', NOW - 5 * 60_000);
    snapEqual('p1');
    await tick();
    const i = h.calls.length;
    await tick();
    expect(snapReads(i, 'p1')).toBeGreaterThan(0);
  });

  it('비교 도중 실패한 쪽은 기억하지 않아 다음 주기에 다시 시도한다', async () => {
    await startInsideRequest();
    world.pages.set('p1', pageRec('p1', 'a'));
    world.last.set('p1', NOW - 5 * 60_000);
    snapEqual('p1');
    world.failSnapFor = 'p1';
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    await tick();
    expect(err).toHaveBeenCalled();
    world.failSnapFor = null;
    const i = h.calls.length;
    await tick();
    expect(snapReads(i, 'p1')).toBeGreaterThan(0);
  });

  it('기억은 상한을 넘지 않는다(넘으면 오래된 것부터 잊고, 잊은 쪽은 다시 비교할 뿐)', async () => {
    const db = await startInsideRequest();
    const pages = await import(SERVER + 'api/modules/pages.ts');
    const cap = pages.IDLE_CHECKED_MAX as number;
    expect(cap).toBeGreaterThan(1000);
    const n = cap + 50;
    for (let k = 0; k < n; k++) {
      const id = `p${k}`;
      world.pages.set(id, pageRec(id, id));
      world.last.set(id, NOW - 5 * 60_000);
      snapEqual(id);
    }
    await tick();
    expect(pages.idleCheckedSize()).toBe(cap);
    void db;
  }, 120_000);
});
