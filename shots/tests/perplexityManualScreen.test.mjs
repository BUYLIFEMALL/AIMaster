import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const React = require("react");
const { renderToString } = require("react-dom/server");
const owner = "member-a";
const other = "member-b";
const marker = "PRIVATE_CANDIDATE_FIXTURE";
const newsblurMarker = "PRIVATE_NEWSBLUR_FIXTURE";
const password = "PRIVATE_PASSWORD_FIXTURE";
const cookie = "PRIVATE_COOKIE_FIXTURE";
const topicValue = "설정 왕복 키워드";
const expectedHeader = "x-expected-member";
const draftKey = `shots.perplexityDraft.${owner}`;
const snapshotUrl = "/api/candidates/snapshot";
const pageFile = "src/app/(dashboard)/candidates/page.tsx";
const routeFile = "src/app/api/candidates/snapshot/route.ts";
const candidate = {
  id: "candidate-a",
  source_type: "perplexity",
  source_input: "입력 자료",
  title: marker,
  hook: "시작 문장",
  content: "후보 본문",
  keywords: ["후보 키워드"],
  created_at: "2026-11-26T00:00:00Z",
};

function deferred() {
  let resolve;
  const promise = new Promise((finish) => { resolve = finish; });
  return { promise, resolve };
}

function fixture() {
  const reads = [];
  const snapshotCalls = [];
  const actions = [];
  const state = {
    owner,
    serverMember: owner,
    allowed: true,
    rows: [candidate],
    connected: true,
    getBrowserUser: async () => owner,
    onAuth: undefined,
    snapshotOverride: undefined,
    manualResult: async () => ({ success: true, count: 1 }),
  };
  const userResult = (id) => ({ data: { user: id ? { id } : null } });
  const db = {
    auth: { getUser: async () => userResult(state.serverMember) },
    from(table) {
      const tableData = {
        shorts_candidates: state.rows,
        shorts_videos: [{ id: "video-a", candidate_id: candidate.id }],
        newsblur_accounts: state.connected ? { username: newsblurMarker, password } : null,
      };
      assert.ok(Object.hasOwn(tableData, table), `unexpected table ${table}`);
      const result = { data: tableData[table], error: null };
      return {
        select(columns) { reads.push([table, columns]); return this; },
        eq(column, id) { assert.deepEqual([column, id], ["user_id", state.serverMember]); return this; },
        order(column, options) {
          assert.deepEqual([column, options], ["created_at", { ascending: false }]);
          return Promise.resolve(result);
        },
        maybeSingle: async () => result,
        then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); },
      };
    },
  };
  const mockAction = (method) => async (_, form) => {
    actions.push([method, Object.fromEntries(form)]);
    return method === "perplexity" ? state.manualResult() : { success: true, count: 1 };
  };
  const deps = {
    "next/link": ({ children, ...props }) => React.createElement("a", props, children),
    "next/server": { NextResponse: Response },
    "@/lib/auth": { requireUser: async () => ({ id: state.owner }) },
    "@/lib/access": {
      checkProgramAccessApi: async () => state.allowed
        ? { allowed: true, user: { id: state.accessMember ?? state.serverMember } }
        : { allowed: false, status: 403, error: "이용 권한 없음" },
    },
    "@/lib/supabase/server": { createClient: async () => db },
    "@/lib/supabase/client": {
      createClient: () => ({
        auth: {
          getUser: async () => userResult(await state.getBrowserUser()),
          onAuthStateChange(callback) {
            state.onAuth = callback;
            return { data: { subscription: { unsubscribe() { state.onAuth = undefined; } } } };
          },
        },
      }),
    },
    "@/lib/apiKeys": {
      getRegisteredProviders: async (_, id) => {
        assert.equal(id, state.serverMember);
        reads.push(["providers"]);
        return new Set(["openai"]);
      },
    },
    "@/lib/ai/collector": {
      newsblurLogin: async (name, secret) => {
        assert.deepEqual([name, secret], [newsblurMarker, password]);
        reads.push(["newsblur-login"]);
        return cookie;
      },
      fetchNewsblurFeeds: async (session) => {
        assert.equal(session, cookie);
        return [{ id: "feed-1", title: "시험 구독 피드", link: "" }];
      },
    },
    "@/lib/actions/candidates": {
      collectFromHttpAction: mockAction("http"),
      collectFromRssAction: mockAction("rss"),
      collectFromPerplexityAction: mockAction("perplexity"),
      deleteCandidateAction: async () => {},
    },
    "@/lib/actions/newsblurAccount": { saveNewsblurAccountAction: async () => ({}), deleteNewsblurAccountAction: async () => {} },
    "@/lib/actions/scripts": { generateScriptAction: async () => {} },
  };

  const modules = new Map();
  function load(file) {
    if (modules.has(file)) return modules.get(file);
    const source = readFileSync(new URL("../" + file, import.meta.url), "utf8");
    const code = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    }).outputText;
    const entry = { exports: {} };
    new Function("require", "module", "exports", "fetch", code)((id) => {
      if (Object.hasOwn(deps, id)) return deps[id];
      const localPath = id.startsWith("@/") ? "src/" + id.slice(2)
        : id.startsWith(".") ? path.posix.join(path.posix.dirname(file), id) : null;
      if (!localPath) return require(id);
      return load(existsSync(new URL("../" + localPath + ".ts", import.meta.url)) ? localPath + ".ts" : localPath + ".tsx");
    }, entry, entry.exports, async (url, options) => {
      assert.equal(url, snapshotUrl);
      snapshotCalls.push(options);
      return state.snapshotOverride ? state.snapshotOverride(options) : snapshot(options.headers);
    });
    modules.set(file, entry.exports);
    return entry.exports;
  }

  function snapshot(headers) {
    return load(routeFile).GET(new Request("https://shots.example.invalid" + snapshotUrl, { headers }));
  }

  return {
    state, reads, snapshotCalls, actions,
    page: load(pageFile).default,
    snapshot,
    draft: load("src/lib/perplexityCollectDraft.ts"),
  };
}

test("초기 서버 JSX와 HTML은 회원 자료를 조회하거나 직렬화하지 않는다", async () => {
  const app = fixture();
  const initialPage = await app.page();
  assert.doesNotMatch(JSON.stringify(initialPage), /PRIVATE_|missingProviders|sourceCounts/);
  assert.doesNotMatch(renderToString(initialPage), /PRIVATE_|필수 API 키 등록 필요|수집된 쇼츠 주제 라이브러리/);
  assert.deepEqual(app.reads, []);
  assert.deepEqual(app.snapshotCalls, []);
});

test("snapshot 인증·기대 회원·이용권 확인 전 회원 자료가 조회되지 않는다", async () => {
  for (const [override, header, status] of [
    [{ serverMember: null }, owner, 401],
    [{}, null, 409],
    [{}, other, 409],
    [{ allowed: false }, owner, 403],
    [{ accessMember: other }, owner, 409],
  ]) {
    const app = fixture();
    Object.assign(app.state, override);
    const response = await app.snapshot(header === null ? {} : { [expectedHeader]: header });
    assert.equal(response.status, status);
    assert.equal(response.headers.get("Cache-Control"), "private, no-store");
    assert.deepEqual(app.reads, []);
    assert.doesNotMatch(await response.text(), /PRIVATE_/);
  }
});

test("snapshot은 회원의 표시용 후보·연결만 반환하고 자격 정보는 제외한다", async () => {
  const app = fixture();
  const response = await app.snapshot({ [expectedHeader]: owner });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  const payload = await response.json();
  assert.deepEqual(payload.candidates, [candidate]);
  assert.deepEqual(payload.videos, [{ id: "video-a", candidate_id: candidate.id }]);
  assert.deepEqual(payload.missingProviders, ["perplexity"]);
  assert.equal(payload.newsblur.username, newsblurMarker);
  assert.equal(payload.newsblur.feeds[0].id, "feed-1");
  assert.doesNotMatch(JSON.stringify(payload), /PRIVATE_PASSWORD|PRIVATE_COOKIE|api_key/);
  assert.deepEqual(app.reads.map(([table]) => table), ["shorts_candidates", "shorts_videos", "newsblur_accounts", "providers", "newsblur-login"]);
});

function existingJsdom() {
  const workspaceJsdom = new URL("../../ai-work-workspace/node_modules/jsdom/lib/api.js", import.meta.url);
  for (const location of ["jsdom", process.env.AIMASTER_JSDOM_PATH, workspaceJsdom].filter(Boolean)) {
    try { return require(typeof location === "string" ? location : fileURLToPath(location)).JSDOM; }
    catch { /* An existing installation is sufficient. */ }
  }
  return null;
}

const JSDOM = existingJsdom();
test("수동 수집 화면의 인증·복귀·회귀", { skip: !JSDOM && "jsdom 없음" }, async (t) => {
  const dom = new JSDOM('<div id="app"></div>', { url: "https://shots.example.invalid/candidates" });
  for (const [key, value] of Object.entries({
    window: dom.window, document: dom.window.document, FormData: dom.window.FormData, IS_REACT_ACT_ENVIRONMENT: true,
  })) {
    const saved = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
    t.after(() => saved ? Object.defineProperty(globalThis, key, saved) : Reflect.deleteProperty(globalThis, key));
  }
  t.after(() => dom.window.close());
  const { act } = React;
  const { createRoot } = require("react-dom/client");
  const host = document.getElementById("app");
  const storage = window.sessionStorage;
  host.addEventListener("click", (event) => { if (event.target.closest("a")) event.preventDefault(); });
  let root;
  async function open(app) {
    const page = await app.page();
    root = createRoot(host);
    await act(async () => { root.render(page); });
  }
  async function close() {
    if (root) await act(async () => { root.unmount(); root = undefined; });
  }
  t.afterEach(async () => { await close(); storage.clear(); });
  const topic = () => host.querySelector("#perplexity-topic");
  async function click(label) {
    const button = [...host.querySelectorAll("button")].find((item) => item.textContent.includes(label));
    assert.ok(button, label);
    await act(async () => { button.click(); });
  }
  const choosePerplexity = () => click("Perplexity (트렌드 검색)");
  async function enterTopic() {
    await act(async () => {
      Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set.call(topic(), topicValue);
      topic().dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
  }
  const submit = (input) => act(async () => { input.closest("form").requestSubmit(); });

  await t.test("초기 세션 신호와 늦은 인증 결과로 이전 회원 조회를 시작하지 않는다", async () => {
    const app = fixture();
    const user = deferred();
    app.state.getBrowserUser = () => user.promise;
    await open(app);
    await act(async () => { app.state.onAuth("INITIAL_SESSION", { user: { id: owner } }); });
    assert.deepEqual(app.snapshotCalls, []);
    assert.doesNotMatch(host.textContent, /PRIVATE_/);
    await act(async () => { app.state.onAuth("SIGNED_IN", { user: { id: other } }); });
    await act(async () => user.resolve(owner));
    assert.deepEqual(app.snapshotCalls, []);
    assert.doesNotMatch(host.textContent, /PRIVATE_/);
    assert.match(host.textContent, /계정이 바뀌었습니다/);
  });

  await t.test("같은 탭과 계정에서 설정 왕복 시 주제를 한 번 복원하고 토큰 갱신 중 유지한다", async () => {
    const app = fixture();
    await open(app);
    assert.match(host.textContent, new RegExp(marker));
    assert.equal(app.snapshotCalls[0].cache, "no-store");
    assert.deepEqual(app.snapshotCalls[0].headers, { [expectedHeader]: owner });
    await choosePerplexity();
    await enterTopic();
    await act(async () => { app.state.onAuth("TOKEN_REFRESHED", { user: { id: owner } }); });
    assert.equal(topic().value, topicValue);
    assert.equal(app.snapshotCalls.length, 1);
    await act(async () => { host.querySelector('a[href="/settings"]').click(); });
    assert.ok(storage.getItem(draftKey));
    await close();
    await open(app);
    assert.equal(topic().value, topicValue);
    assert.equal(storage.getItem(draftKey), null);
    assert.deepEqual(app.actions, []);
    await close();
    await open(app);
    assert.equal(topic(), null);
  });

  await t.test("실패 안내의 설정 이동도 입력을 보관하고 정상 수동 요청에만 기대 회원을 보낸다", async () => {
    const app = fixture();
    app.state.manualResult = async () => ({ error: "Perplexity 오류 안내" });
    await open(app);
    await choosePerplexity();
    await enterTopic();
    await submit(topic());
    assert.deepEqual(app.actions, [["perplexity", { topic: topicValue, [expectedHeader]: owner }]]);
    assert.equal(topic().value, topicValue);
    const link = [...host.querySelectorAll('a[href="/settings"]')].find((item) => item.textContent.includes("확인하기"));
    await act(async () => { link.click(); });
    await close();
    await open(app);
    assert.equal(topic().value, topicValue);
    assert.equal(app.actions.length, 1);
  });

  await t.test("빠른 로그아웃과 다른 회원 전환 시 늦은 목록 본문을 버린다", async () => {
    const app = fixture();
    const delayed = deferred();
    app.state.snapshotOverride = () => ({ status: 200, ok: true, json: () => delayed.promise });
    app.draft.savePerplexityDraft(owner, topicValue);
    await open(app);
    assert.equal(app.snapshotCalls.length, 1);
    await act(async () => {
      app.state.onAuth("SIGNED_OUT", null);
      app.state.onAuth("SIGNED_IN", { user: { id: other } });
    });
    assert.equal(app.snapshotCalls[0].signal.aborted, true);
    assert.doesNotMatch(host.textContent, /PRIVATE_/);
    app.state.owner = other;
    app.state.serverMember = other;
    app.state.getBrowserUser = async () => other;
    app.state.snapshotOverride = undefined;
    app.state.rows = [{ ...candidate, id: "candidate-b", title: "새 회원 후보" }];
    const nextPage = await app.page();
    await act(async () => { root.render(nextPage); });
    assert.match(host.textContent, /새 회원 후보/);
    await act(async () => delayed.resolve({ candidates: [candidate] }));
    assert.doesNotMatch(host.textContent, new RegExp(marker));
    assert.match(host.textContent, /새 회원 후보/);
    assert.equal(topic(), null);
    assert.equal(storage.getItem(draftKey), null);
  });

  await t.test("로그아웃 후 같은 계정으로 복귀해도 이전 수집 응답과 입력을 되살리지 않는다", async () => {
    const app = fixture();
    const delayed = deferred();
    app.state.manualResult = () => delayed.promise;
    await open(app);
    await choosePerplexity();
    await enterTopic();
    await submit(topic());
    assert.equal(app.actions.length, 1);
    await act(async () => {
      app.state.onAuth("SIGNED_OUT", null);
      app.state.onAuth("SIGNED_IN", { user: { id: owner } });
    });
    await act(async () => delayed.resolve({ error: "이전 응답 마커" }));
    assert.doesNotMatch(host.textContent, /이전 응답 마커/);
    assert.equal(topic(), null);
    assert.equal(app.snapshotCalls.length, 2);
    assert.equal(app.actions.length, 1);
  });

  await t.test("서버 계정 불일치는 브라우저 이벤트 전에도 목록과 폼을 가린다", async () => {
    const app = fixture();
    app.state.manualResult = async () => ({ error: "불일치", code: "member_mismatch" });
    await open(app);
    await choosePerplexity();
    await enterTopic();
    await submit(topic());
    assert.doesNotMatch(host.textContent, /PRIVATE_/);
    assert.match(host.textContent, /계정이 바뀌었습니다/);
    assert.equal(topic(), null);
    assert.equal(app.actions.length, 1);
  });

  await t.test("다시 조회한 서버 세션이 409를 반환하면 이전 자료와 초안을 폐기한다", async () => {
    const app = fixture();
    await open(app);
    assert.match(host.textContent, new RegExp(marker));
    app.draft.savePerplexityDraft(owner, topicValue);
    app.state.serverMember = other;
    const refreshed = await app.page();
    await act(async () => { root.render(refreshed); });
    assert.equal(app.snapshotCalls.length, 2);
    assert.doesNotMatch(host.textContent, /PRIVATE_/);
    assert.match(host.textContent, /계정이 바뀌었습니다/);
    assert.equal(storage.getItem(draftKey), null);
    assert.equal(app.reads.filter(([table]) => table === "shorts_candidates").length, 1);
  });

  await t.test("서버 페이지 갱신 뒤 목록을 다시 읽고 HTTP·RSS 폼의 입력 규칙을 유지한다", async () => {
    const app = fixture();
    await open(app);
    const url = host.querySelector('input[name="url"]');
    url.value = "https://example.invalid/post";
    await submit(url);
    assert.deepEqual(app.actions[0], ["http", { url: "https://example.invalid/post" }]);
    await click("RSS (NewsBlur");
    await submit(host.querySelector('input[name="feedId"]'));
    assert.deepEqual(app.actions[1], ["rss", { feedId: "feed-1", feedTitle: "시험 구독 피드" }]);
    await choosePerplexity();
    await enterTopic();
    app.state.rows = [];
    const refreshed = await app.page();
    await act(async () => { root.render(refreshed); });
    assert.equal(app.snapshotCalls.length, 2);
    assert.doesNotMatch(host.textContent, new RegExp(marker));
    assert.equal(topic().value, topicValue);
  });

  await t.test("만료·다른 회원 초안은 버리고 설정 저장소 실패에도 화면이 유지된다", async () => {
    const app = fixture();
    storage.setItem(draftKey, JSON.stringify({ topic: topicValue, savedAt: Date.now() - 31 * 60 * 1000 }));
    storage.setItem(`shots.perplexityDraft.${other}`, JSON.stringify({ topic: topicValue, savedAt: Date.now() }));
    await open(app);
    assert.equal(topic(), null);
    assert.equal(storage.length, 0);
    const denied = Object.getOwnPropertyDescriptor(window, "sessionStorage");
    Object.defineProperty(window, "sessionStorage", { configurable: true, get() { throw new Error("blocked"); } });
    try {
      await choosePerplexity();
      await enterTopic();
      await act(async () => { host.querySelector('a[href="/settings"]').click(); });
      assert.equal(topic().value, topicValue);
    } finally {
      Object.defineProperty(window, "sessionStorage", denied);
    }
  });
});
