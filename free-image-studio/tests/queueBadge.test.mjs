// 좌측 메뉴 「작업 대기열」 숫자(FIS-QUEUE-BADGE). Mac 보류 msg_22697a6a1483·Master msg_186581c812c5 보완 합성 회귀 — 가짜 엔진·가짜 화면 상태, 실제 엔진·DB 없음.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { forgetJobsFeed, queueBadgeText, readJobs, runListRefresh, startQueueCount, useQueueCount } from "../src/components/studio/useQueueCount.ts";

const read = (rel) => readFileSync(new URL(`../src/${rel}`, import.meta.url), "utf8");
const tick = () => new Promise((r) => setImmediate(r));

/** 가짜 엔진 — listJobs는 손으로 끝내는 약속, 호출 수를 센다 */
function fakeEngine({ scope = "s1", paired = true, subs } = {}) {
  const calls = { list: 0, subs: 0 };
  const pending = [];
  const e = {
    scope,
    paired,
    subsList: subs ?? [{ requestId: "r1", trackId: "t", link: "l", title: "그림", task: { prompt: "p" }, state: "accepted", jobId: "j1", at: 1 }],
    isPaired() { return this.paired; },
    scopeId() { return this.scope; },
    listJobs() { calls.list++; return new Promise((resolve, reject) => pending.push({ resolve, reject })); },
    submissions() { calls.subs++; return this.subsList; },
    inCurrentScope() { return true; },
    canResend() { return false; },
  };
  return { e, calls, pending };
}
const QUEUED = [{ id: "j1", kind: "art", status: "queued", clientRequestId: "r1" }];
const DONE = [{ id: "j1", kind: "art", status: "done", clientRequestId: "r1" }];

/** 가짜 화면 상태·타이머 — 보임/숨김을 바꾸고 visibilitychange를 쏜다 */
function fakeEnv(visible = true, now = () => 0) {
  const listeners = new Set();
  const timers = new Map();
  let id = 0;
  const doc = {
    visibilityState: visible ? "visible" : "hidden",
    addEventListener: (_t, fn) => listeners.add(fn),
    removeEventListener: (_t, fn) => listeners.delete(fn),
  };
  return {
    doc,
    timers: { setInterval: (fn) => (timers.set(++id, fn), id), clearInterval: (i) => timers.delete(i) },
    now,
    show(v) { doc.visibilityState = v ? "visible" : "hidden"; listeners.forEach((f) => f()); },
    fireTimers() { timers.forEach((f) => f()); },
    get listenerCount() { return listeners.size; },
    get timerCount() { return timers.size; },
  };
}

test("숫자 글자 — 0·음수·NaN은 숨김, 1~99는 그대로, 100 이상은 99+", () => {
  assert.equal(queueBadgeText(0), "");
  assert.equal(queueBadgeText(-3), "");
  assert.equal(queueBadgeText(Number.NaN), "");
  assert.equal(queueBadgeText(6), "6");
  assert.equal(queueBadgeText(99), "99");
  assert.equal(queueBadgeText(100), "99+");
});

test("기본 — 보이면 처음 한 번 읽고 대기·진행 수를 알린다(대기열 화면과 같은 계산)", async () => {
  const { e, calls, pending } = fakeEngine();
  const env = fakeEnv(true);
  const got = [];
  const stop = startQueueCount(e, (n) => got.push(n), env);
  assert.equal(calls.list, 1);
  pending[0].resolve(QUEUED);
  await tick();
  assert.deepEqual(got, [1]);
  stop();
  forgetJobsFeed(e);
});

test("숨긴 채 시작 — 처음·주기 호출 0, 다시 보이면 바로 한 번 읽음", async () => {
  const { e, calls, pending } = fakeEngine();
  const env = fakeEnv(false);
  const got = [];
  const stop = startQueueCount(e, (n) => got.push(n), env);
  env.fireTimers();
  env.fireTimers();
  await tick();
  assert.equal(calls.list, 0, "숨김 상태 엔진 목록 호출 0");
  assert.equal(calls.subs, 0, "숨김 상태 접수 기록 읽기 0");
  env.show(true);
  assert.equal(calls.list, 1, "다시 보일 때 갱신");
  pending[0].resolve(DONE);
  await tick();
  assert.deepEqual(got, [0]);
  stop();
  forgetJobsFeed(e);
});

test("해제 뒤 늦은 응답(성공·실패) — 숫자를 알리지 않고 접수 기록도 더 읽지 않음, 타이머·듣기 정리", async () => {
  for (const settle of ["resolve", "reject"]) {
    const { e, calls, pending } = fakeEngine();
    const env = fakeEnv(true);
    const got = [];
    const stop = startQueueCount(e, (n) => got.push(n), env);
    assert.equal(calls.list, 1);
    stop();
    assert.equal(env.timerCount, 0);
    assert.equal(env.listenerCount, 0);
    if (settle === "resolve") pending[0].resolve(QUEUED);
    else pending[0].reject(new Error("엔진 꺼짐"));
    await tick();
    assert.deepEqual(got, [], settle);
    assert.equal(calls.subs, 0, `${settle} 뒤 접수 기록 읽기 0`);
    env.show(true);
    env.fireTimers();
    assert.equal(calls.list, 1, `${settle} 해제 뒤 새 호출 0`);
    forgetJobsFeed(e);
  }
});

test("회원 전환 — 앞 회원 읽기가 끝나지 않아도 새 회원 첫 읽기가 바로 나가고, 앞 회원의 늦은 응답은 버림", async () => {
  const a = fakeEngine();
  const b = fakeEngine({ scope: "s2", subs: [] });
  const env = fakeEnv(true);
  const got = [];
  const stopA = startQueueCount(a.e, (n) => got.push(["a", n]), env);
  stopA(); // 회원이 바뀜(훅은 엔진이 다르면 그 즉시 0을 보여 줌)
  const stopB = startQueueCount(b.e, (n) => got.push(["b", n]), env);
  assert.equal(b.calls.list, 1, "앞 흐름의 진행 표시가 새 흐름을 막지 않음");
  b.pending[0].resolve([]);
  a.pending[0].resolve(QUEUED); // 늦게 도착한 앞 회원 응답
  await tick();
  assert.deepEqual(got, [["b", 0]]);
  stopB();
  forgetJobsFeed(a.e);
  forgetJobsFeed(b.e);
});

test("동시 시작 두 순서 — 메뉴와 대기열 화면 처음 갱신(fresh)이 같은 실행에서 시작하면 어느 쪽이 먼저든 네트워크 1회", async () => {
  for (const order of ["메뉴 먼저", "화면 먼저"]) {
    const { e, calls, pending } = fakeEngine();
    const env = fakeEnv(true);
    const got = [];
    let screen;
    let stop;
    if (order === "메뉴 먼저") {
      stop = startQueueCount(e, (n) => got.push(n), env);
      screen = readJobs(e, { fresh: true });
    } else {
      screen = readJobs(e, { fresh: true });
      stop = startQueueCount(e, (n) => got.push(n), env);
    }
    assert.equal(calls.list, 1, `${order}: 호출 1회`);
    pending[0].resolve(QUEUED);
    assert.deepEqual((await screen).jobs, QUEUED);
    await tick();
    assert.deepEqual(got, [1], order);
    stop();
    forgetJobsFeed(e);
  }
});

test("주기 합류·명시 갱신 신선도 — 3초 주기(합류)는 진행 중 읽기에 붙고, 앞 실행에서 시작된 읽기에는 명시 갱신이 붙지 않음", async () => {
  const { e, calls, pending } = fakeEngine();
  const env = fakeEnv(true);
  const got = [];
  const stop = startQueueCount(e, (n) => got.push(n), env); // 메뉴 읽기 시작
  await tick(); // 실행이 바뀜(아직 응답 전)
  const poll = readJobs(e, {}); // 대기열 화면 3초 주기
  assert.equal(calls.list, 1, "주기 갱신은 진행 중 읽기에 합류");
  const explicit = readJobs(e, { fresh: true }); // 버튼 처리 뒤 명시 갱신
  assert.equal(calls.list, 2, "명시 갱신은 예전에 시작된 읽기를 쓰지 않고 새로 읽음");
  const menuJoin = readJobs(e, { maxAgeMs: 4500 });
  assert.equal(calls.list, 2, "그 뒤 메뉴는 새 읽기에 합류");
  // 새 읽기가 먼저 끝나고 오래된 읽기가 늦게 끝나도 공유 칸은 새 결과를 유지
  pending[1].resolve(DONE);
  assert.deepEqual((await explicit).jobs, DONE);
  assert.deepEqual((await menuJoin).jobs, DONE);
  pending[0].resolve(QUEUED);
  assert.deepEqual((await poll).jobs, QUEUED);
  const cached = await readJobs(e, { maxAgeMs: 60_000 });
  assert.deepEqual(cached.jobs, DONE, "늦게 끝난 오래된 읽기가 새 결과를 덮지 못함");
  assert.equal(calls.list, 2);
  await tick();
  stop();
  forgetJobsFeed(e);
});

test("메뉴 숫자 기간 재사용 — 대기열 화면이 방금 읽은 결과가 기간 안이면 두 메뉴 흐름 모두 추가 호출 0", async () => {
  let t = 1000;
  const now = () => t;
  const { e, calls, pending } = fakeEngine();
  const fresh = readJobs(e, { fresh: true }, now);
  pending[0].resolve(QUEUED);
  await fresh;
  await tick();
  const env = fakeEnv(true, now);
  const got = [];
  const stop1 = startQueueCount(e, (n) => got.push(n), env);
  const stop2 = startQueueCount(e, (n) => got.push(n), env);
  await tick();
  assert.equal(calls.list, 1, "기간 안 결과 재사용");
  assert.deepEqual(got, [1, 1]);
  t += 10_000;
  env.fireTimers();
  assert.equal(calls.list, 2, "기간이 지나면 두 흐름이 읽기 1회를 함께 기다림");
  pending[1].resolve(DONE);
  await tick();
  assert.deepEqual(got.slice(2), [0, 0]);
  stop1();
  stop2();
  forgetJobsFeed(e);
});

test("늦은 이전 연결 응답 — 읽는 사이 같은 엔진의 scopeId가 바뀌면 성공·실패 모두 접수 기록 읽기·숫자 0, 공유 칸에도 안 남김", async () => {
  for (const settle of ["resolve", "reject"]) {
    const { e, calls, pending } = fakeEngine();
    const env = fakeEnv(true);
    const got = [];
    const stop = startQueueCount(e, (n) => got.push(n), env);
    const screen = readJobs(e, { fresh: true }); // 같은 실행 — 합류
    assert.equal(calls.list, 1);
    e.scope = "s2"; // 응답 전에 연결이 바뀜
    if (settle === "resolve") pending[0].resolve(QUEUED);
    else pending[0].reject(new Error("엔진 꺼짐"));
    if (settle === "resolve") assert.equal((await screen).scope, "s1", "화면은 돌려받은 scope로 이전 연결 결과임을 안다");
    else await assert.rejects(screen);
    await tick();
    assert.deepEqual(got, [], `${settle}: 숫자 0`);
    assert.equal(calls.subs, 0, `${settle}: 이전 연결 목록으로 접수 기록 읽기 0`);
    readJobs(e, { maxAgeMs: 60_000 });
    assert.equal(calls.list, 2, `${settle}: 새 연결은 새로 읽음(이전 연결 결과 안 남김)`);
    stop();
    forgetJobsFeed(e);
  }
});

test("연결 전 — 엔진 목록을 부르지 않고 접수 기록만으로 셈(대기열 화면과 같음)", async () => {
  const { e, calls } = fakeEngine({ paired: false, subs: [{ requestId: "r2", trackId: "t", link: "l", title: "그림", task: { prompt: "p" }, state: "pending", at: 1 }] });
  const env = fakeEnv(true);
  const got = [];
  const stop = startQueueCount(e, (n) => got.push(n), env);
  await tick();
  assert.equal(calls.list, 0);
  assert.deepEqual(got, [1], "보내는 중 1개");
  stop();
  forgetJobsFeed(e);
});

test("연결 — 메뉴·레이아웃·대기열 화면 연결과 훅의 엔진 전환 즉시 0", () => {
  const hook = read("components/studio/useQueueCount.ts");
  assert.match(hook, /return engine && seen\.engine === engine && seen\.scope === engine\.scopeId\(\) \? seen\.count : 0;/, "엔진·연결이 바뀌면 그 즉시 0");
  assert.ok(!/@\//.test(hook), "node 시험이 읽을 수 있게 별칭 경로 없음");
  const sb = read("components/Sidebar.tsx");
  assert.match(sb, /const queued = useQueueCount\(useEngine\(memberId\)\);/);
  assert.match(sb, /\{m\.href === "\/queue" && badge && \(/);
  assert.match(sb, /aria-label=\{`대기·진행 \$\{queued\}개`\}/);
  const layout = read("app/(dashboard)/layout.tsx");
  assert.match(layout, /<Sidebar email=\{user\.email \|\| ""\} memberId=\{user\.id\} \/>/);
  const jobs = read("components/studio/JobsScreen.tsx");
  assert.match(jobs, /const got = await readJobs\(engine, \{ fresh \}\);\s*if \(got\.scope !== engine\.scopeId\(\)\) return;[^\n]*\s*setJobs\(got\.jobs\);/, "목록 갱신은 공유 읽기 경로, 이전 연결 결과는 버림");
  assert.match(jobs, /useEffect\(\(\) => \{\n {4}void refresh\(\);\n {4}const t = window\.setInterval\(\(\) => \{\n {6}if \(document\.visibilityState === "visible"\) void refresh\(false\);/, "처음은 명시 갱신, 3초 주기는 합류");
  assert.equal((jobs.match(/engine\.listJobs\(\)/g) ?? []).length, 1, "직접 호출은 기록 지우기 확인 한 곳뿐");
  assert.match(jobs, /\(await engine\.listJobs\(\)\)\.some\(\(j\) => j\.id === sub\.jobId\)/, "기록 지우기 확인 경로는 그대로");
  assert.match(jobs, /jobModelBadge\(r\.phase, r\.result\?\.model, variantOf\.get\(r\.requestId\)\)/, "모델 배지 그대로");
});

// ── Master msg_60a04a6b6554 두 경계 ──

/** 대기열 화면 refresh가 넘기는 것과 같은 모양의 한 번 갱신 — readJobs로 읽고, 연결이 바뀐 결과는 버리고, 화면 목록에 적용 */
const screenOnce = (e, applied) => async (fresh) => {
  try {
    const got = await readJobs(e, { fresh });
    if (got.scope !== e.scopeId()) return;
    applied.push(got.jobs);
  } catch {
    applied.push("오류");
  }
};

test("① 주기 갱신 도중 명시 갱신(취소·처리 뒤) — 버리지 않고 끝난 뒤 현재 상태를 새로 읽음, 앞 응답이 새 목록을 덮지 않음, 도는 중 주기 갱신은 버림", async () => {
  const { e, calls, pending } = fakeEngine();
  const applied = [];
  const periodic = runListRefresh(e, false, screenOnce(e, applied)); // 3초 주기
  assert.equal(calls.list, 1);
  await tick();
  const explicit = runListRefresh(e, true, screenOnce(e, applied)); // 취소 처리 끝 → 명시 갱신
  runListRefresh(e, false, screenOnce(e, applied)); // 그 사이 또 온 주기 갱신
  assert.equal(calls.list, 1, "도는 중에는 겹쳐 읽지 않음");
  pending[0].resolve(QUEUED); // 취소 전 상태를 담은 앞 응답
  await tick();
  assert.equal(calls.list, 2, "앞 갱신이 끝나자 현재 상태를 새로 읽음(명시 갱신 보장)");
  pending[1].resolve(DONE);
  await explicit;
  await periodic;
  assert.deepEqual(applied, [QUEUED, DONE], "차례대로 적용 — 마지막은 새 목록");
  assert.equal(calls.list, 2, "도는 중 주기 갱신은 추가 호출 없음");
  // 끝난 뒤의 갱신은 다시 바로 돈다
  void runListRefresh(e, true, screenOnce(e, applied));
  assert.equal(calls.list, 3);
  pending[2].resolve([]);
  await tick();
  forgetJobsFeed(e);
});

test("① 명시 갱신이 여러 번 겹쳐도 다시 읽기는 한 번, 앞 읽기가 실패해도 다시 읽기는 함", async () => {
  const { e, calls, pending } = fakeEngine();
  const applied = [];
  const first = runListRefresh(e, true, screenOnce(e, applied));
  await tick();
  runListRefresh(e, true, screenOnce(e, applied));
  runListRefresh(e, true, screenOnce(e, applied));
  pending[0].reject(new Error("엔진 바쁨"));
  await tick();
  assert.equal(calls.list, 2, "겹친 명시 갱신 두 번 → 다시 읽기 1회");
  pending[1].resolve(DONE);
  await first;
  assert.deepEqual(applied, ["오류", DONE]);
  forgetJobsFeed(e);
});

// ── 실제 React 훅 합성: 아무것도 그리지 않는 컴포넌트를 react-dom/client로 그린다(가짜 DOM·가짜 타이머) ──
async function reactHarness() {
  const listeners = new Set();
  const intervals = new Map();
  let id = 0;
  const node = () => ({ nodeType: 1, nodeName: "DIV", tagName: "DIV", namespaceURI: "http://www.w3.org/1999/xhtml", style: {}, childNodes: [], addEventListener() {}, removeEventListener() {}, appendChild() {}, removeChild() {}, setAttribute() {} });
  const doc = {
    visibilityState: "visible",
    createElement: node,
    documentElement: node(),
    addEventListener: (t, fn) => t === "visibilitychange" && listeners.add(fn),
    removeEventListener: (t, fn) => listeners.delete(fn),
  };
  globalThis.window = globalThis;
  globalThis.document = doc;
  globalThis.HTMLIFrameElement ??= class {};
  globalThis.HTMLElement ??= class {};
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  globalThis.setInterval = (fn, ms) => (intervals.set(++id, { fn, ms }), id);
  globalThis.clearInterval = (i) => intervals.delete(i);
  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  const container = node();
  container.ownerDocument = doc;
  const root = createRoot(container);
  const seen = [];
  function Badge({ engine }) {
    seen.push(useQueueCount(engine));
    return null;
  }
  const act = (fn) => React.act(async () => { await fn(); });
  return {
    seen,
    doc,
    render: (engine) => act(() => root.render(React.createElement(Badge, { engine }))),
    fire: (ms) => act(() => [...intervals.values()].filter((t) => t.ms === ms).forEach((t) => t.fn())),
    show: (v) => act(() => { doc.visibilityState = v ? "visible" : "hidden"; listeners.forEach((f) => f()); }),
    settle: (fn) => act(async () => { fn(); await tick(); }),
    unmount: () => act(() => root.unmount()),
    get intervalCount() { return intervals.size; },
  };
}

test("② 실제 훅 — 같은 엔진의 연결이 바뀌면 새 조회 완료를 기다리지 않고 이전 연결 숫자 0, 새 조회 뒤 새 숫자 / 회원 전환 즉시 0 / 숨김 0 / 해제 뒤 늦은 응답 무시", async () => {
  const h = await reactHarness();
  const a = fakeEngine();
  await h.render(a.e);
  assert.equal(a.calls.list, 1, "단일 조회");
  await h.settle(() => a.pending[0].resolve(QUEUED));
  assert.equal(h.seen.at(-1), 1, "s1 연결: 1개");

  // 연결 변경(같은 엔진 객체) — 다시 그리기만 해도 0
  a.e.scope = "s2";
  await h.render(a.e);
  assert.equal(h.seen.at(-1), 0, "그리는 순간 연결이 다르면 0");
  // 연결 확인 주기(저장소 읽기만)로도 바로 지우고 새로 셈 — 새 조회 응답 전
  await h.fire(1000);
  assert.equal(h.seen.at(-1), 0, "새 조회 완료 전 0");
  assert.equal(a.calls.list, 2, "새 연결로 새 조회 시작");
  await h.settle(() => a.pending[1].resolve(DONE));
  assert.equal(h.seen.at(-1), 0);
  a.e.subsList = [...a.e.subsList, { requestId: "r9", trackId: "t", link: "l", title: "그림", task: { prompt: "p" }, state: "pending", at: 2 }];
  await h.fire(5000);
  assert.equal(h.seen.at(-1), 1, "새 연결의 새 숫자");

  // 연결이 바뀐 뒤 늦게 온 이전 연결 응답은 숫자를 되살리지 못함
  a.e.scope = "s3";
  await h.fire(1000); // 지우고 s3 조회 시작(4.5초 안 결과는 s2 것이라 쓰지 않음)
  const before = h.seen.at(-1);
  assert.equal(before, 0);
  a.e.scope = "s4"; // s3 응답 전에 또 바뀜
  await h.settle(() => a.pending.at(-1).resolve(QUEUED)); // 늦은 s3 응답
  assert.equal(h.seen.at(-1), 0, "늦은 이전 연결 응답 무시");

  // 회원 전환 — 엔진 객체가 바뀌면 그 즉시 0, 새 회원 첫 조회는 앞 회원 읽기에 막히지 않음
  const b = fakeEngine({ scope: "m2" });
  await h.render(b.e);
  assert.equal(h.seen.at(-1), 0);
  assert.equal(b.calls.list, 1);
  await h.settle(() => b.pending[0].resolve(QUEUED));
  assert.equal(h.seen.at(-1), 1);

  // 숨김 — 주기·연결 확인 모두 호출 0, 다시 보일 때 갱신
  await h.show(false);
  const listBefore = b.calls.list;
  const subsBefore = b.calls.subs;
  await h.fire(5000);
  await h.fire(1000);
  assert.equal(b.calls.list, listBefore, "숨김 중 엔진 호출 0");
  assert.equal(b.calls.subs, subsBefore, "숨김 중 접수 기록 읽기 0");
  await h.show(true);
  assert.ok(b.calls.subs > subsBefore, "다시 보일 때 다시 셈");
  assert.ok(b.calls.list <= listBefore + 1, "엔진 호출은 많아야 1회(4.5초 안 결과는 재사용)");

  // 해제 — 타이머 정리, 늦은 응답 무시
  // 해제 — 응답 전 조회 하나를 진행 중으로 두고 해제, 타이머 정리, 늦은 응답 무시
  forgetJobsFeed(b.e);
  await h.fire(5000);
  const listAtUnmount = b.calls.list;
  const subsAtUnmount = b.calls.subs;
  const n = h.seen.length;
  await h.unmount();
  assert.equal(h.intervalCount, 0, "해제 뒤 타이머 0");
  await h.settle(() => b.pending.at(-1).resolve(QUEUED));
  assert.equal(h.seen.length, n, "해제 뒤 다시 그리기 0");
  assert.equal(b.calls.subs, subsAtUnmount, "해제 뒤 접수 기록 읽기 0");
  assert.equal(b.calls.list, listAtUnmount, "해제 뒤 새 조회 0");
  forgetJobsFeed(a.e);
  forgetJobsFeed(b.e);
});

test("② 보완(Master msg_3dd096058729) 실제 훅 — 숨김 중 연결 변경 뒤 다시 보이는 한 계기 = 목록 조회 1회(첫 읽기 실패여도), 다음 정상 주기 회복, fresh 합류·재연결 회귀", async () => {
  const h = await reactHarness();
  const { e, calls, pending } = fakeEngine();
  await h.render(e);
  await h.settle(() => pending[0].resolve(QUEUED));
  assert.equal(h.seen.at(-1), 1, "s1: 1개");
  assert.equal(calls.list, 1);

  // 숨김 → 연결 변경 → 다시 보임(한 계기)
  await h.show(false);
  e.scope = "s2";
  await h.show(true);
  assert.equal(h.seen.at(-1), 0, "보이는 순간 이전 연결 숫자 0");
  assert.equal(calls.list, 2, "한 계기에 목록 조회 1회");
  await h.settle(() => pending[1].reject(new Error("엔진 바쁨"))); // 첫 읽기 실패
  await h.settle(() => {});
  assert.equal(calls.list, 2, "실패 뒤에도 같은 계기로 다시 부르지 않음");

  // 다음 정상 주기 — 새 연결로 다시 셈
  await h.fire(5000);
  assert.equal(calls.list, 3, "다음 주기 1회");
  await h.settle(() => pending[2].resolve(DONE));
  assert.equal(h.seen.at(-1), 0, "s2 완료 → 0개");
  e.subsList = [...e.subsList, { requestId: "r5", trackId: "t", link: "l", title: "그림", task: { prompt: "p" }, state: "pending", at: 3 }];
  forgetJobsFeed(e);
  await h.fire(5000);
  assert.equal(calls.list, 4);
  await h.settle(() => pending[3].resolve(DONE));
  assert.equal(h.seen.at(-1), 1, "다음 정상 주기에 새 숫자");

  // fresh 회귀 — 메뉴 주기와 대기열 화면 명시 갱신이 같은 실행에서 시작하면 조회 1회
  forgetJobsFeed(e);
  const tickP = h.fire(5000);
  const screen = readJobs(e, { fresh: true });
  await tickP;
  assert.equal(calls.list, 5, "같은 실행의 fresh는 합류");
  await h.settle(() => pending[4].resolve(DONE));
  assert.deepEqual((await screen).jobs, DONE);

  // 재연결 회귀 — 보이는 중 연결 변경: 연결 확인 한 번에 0 + 조회 1회
  e.scope = "s3";
  await h.fire(1000);
  assert.equal(h.seen.at(-1), 0);
  assert.equal(calls.list, 6, "재연결 조회 1회");
  await h.fire(1000);
  assert.equal(calls.list, 6, "이미 비운 뒤 연결 확인은 조회를 더 부르지 않음");
  await h.settle(() => pending[5].resolve(DONE));
  assert.equal(h.seen.at(-1), 1, "s3 숫자");
  await h.unmount();
  forgetJobsFeed(e);
});
