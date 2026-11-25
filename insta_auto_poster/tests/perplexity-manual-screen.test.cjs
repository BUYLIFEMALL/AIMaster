/* eslint-disable @typescript-eslint/no-require-imports -- The isolated TypeScript fixture uses a CommonJS loader. */
const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const app = path.resolve(__dirname, "..");
function findJsdom() {
  for (const pkg of ["jsdom", process.env.AIMASTER_JSDOM_PATH, path.resolve(app, "../ai-work-workspace/node_modules/jsdom")].filter(Boolean)) {
    try { return require(pkg).JSDOM; } catch { /* Use an existing installation. */ }
  }
}
const JSDOM = findJsdom();

test("INSTA manual Perplexity screen", { skip: !JSDOM && "jsdom unavailable" }, async (t) => {
  const dom = new JSDOM('<div id="app"></div>', { url: "https://insta.example.invalid/candidates" });
  for (const [key, value] of Object.entries({ window: dom.window, document: dom.window.document, FormData: dom.window.FormData, IS_REACT_ACT_ENVIRONMENT: true })) {
    const prior = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
    t.after(() => prior ? Object.defineProperty(globalThis, key, prior) : delete globalThis[key]);
  }
  t.after(() => dom.window.close());
  const React = require("react");
  const { createRoot, hydrateRoot } = require("react-dom/client");
  const { renderToString } = require("react-dom/server");
  const { act } = React;
  const host = document.getElementById("app");
  document.addEventListener("click", (event) => {
    if (event.target.closest("a")) event.preventDefault();
  });

  const owner = "member-a";
  const candidate = {
    id: "candidate-a", title: "이전 회원 후보 제목", caption: "이전 회원 캡션",
    hashtags: ["태그"], keywords: ["비공개"], source_type: "perplexity", source_input: "이전 회원 출처",
    created_at: "2026-11-26T00:00:00Z",
  };
  const topicValue = "전기차 보조금";
  const setting = { mode: "search_model", model: "openai/gpt-5.4-mini" };
  const modelChecks = [];
  const calls = [];
  let onAuth;
  let pendingUser;
  let outcome;
  const auth = {
    getUser: () => pendingUser ?? Promise.resolve({ data: { user: { id: owner } } }),
    onAuthStateChange(listener) {
      onAuth = listener;
      return { data: { subscription: { unsubscribe() { onAuth = undefined; } } } };
    },
  };
  const db = {
    from(table) {
      assert.ok(["insta_candidates", "newsblur_accounts"].includes(table));
      return {
        select() { return this; },
        eq(column, value) { assert.deepEqual([column, value], ["user_id", owner]); return this; },
        order: async () => ({ data: [candidate] }),
        maybeSingle: async () => ({ data: { username: "fixture-newsblur-member" } }),
        single: async () => ({ data: { username: "fixture-newsblur-member", password: "fixture-password" } }),
      };
    },
  };
  const noop = async () => assert.fail("이 시험에서는 다른 수집/삭제를 실행하지 않습니다.");
  const stubs = {
    "next/link": (props) => React.createElement("a", props),
    "@/lib/auth": { requireUser: async () => ({ id: owner }) },
    "@/lib/supabase/server": { createClient: async () => db },
    "@/lib/supabase/client": { createClient: () => ({ auth }) },
    "@/lib/apiKeys": {
      getRegisteredProviders: async () => new Set(["openai"]),
      get PROVIDER_LABELS() { return load("src/lib/apiKeyLabels.ts").PROVIDER_LABELS; },
    },
    "@/lib/ai/collector": { newsblurLogin: async () => "fixture-cookie", fetchNewsblurFeeds: async () => [{ id: "fixture-feed", title: "fixture-newsblur-feed" }] },
    "@/lib/actions/newsblurAccount": { saveNewsblurAccountAction: noop, deleteNewsblurAccountAction: noop },
    "@/components/posts/DeleteButton": { DeleteButton: () => React.createElement("button", { type: "submit" }, "삭제") },
    "@/lib/actions/candidates": {
      collectFromHttpAction: noop, collectFromRssAction: noop, deleteCandidateAction: noop,
      collectFromPerplexityAction: async (_, form) => { calls.push(Object.fromEntries(form)); return outcome; },
    },
  };
  const cache = new Map();
  function load(file) {
    if (cache.has(file)) return cache.get(file);
    const code = ts.transpileModule(fs.readFileSync(path.join(app, file), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    }).outputText;
    const entry = { exports: {} };
    new Function("require", "module", "exports", "fetch", code)((id) => {
      if (id in stubs) return stubs[id];
      const base = id.startsWith("@/") ? "src/" + id.slice(2)
        : id.startsWith(".") ? path.posix.join(path.posix.dirname(file), id) : null;
      if (base) return load(fs.existsSync(path.join(app, base + ".ts")) ? base + ".ts" : base + ".tsx");
      return require(id);
    }, entry, entry.exports, async (url, options) => {
      modelChecks.push({ url, options });
      return Response.json({ models: [setting.model] });
    });
    cache.set(file, entry.exports);
    return entry.exports;
  }
  const { default: CandidatesPage } = load("src/app/(dashboard)/candidates/page.tsx");
  const { PerplexityPreference } = load("src/components/settings/PerplexityPreference.tsx");
  const { draftKey } = load("src/lib/perplexityCollectDraft.ts");
  const { perplexitySettingKey } = load("src/lib/perplexitySetting.ts");
  const deferred = () => {
    let resolve;
    const promise = new Promise((finish) => { resolve = finish; });
    return { promise, resolve };
  };
  let root;
  const open = async (page) => {
    root = createRoot(host);
    const layout = page ?? await CandidatesPage();
    await act(async () => { root.render(layout); });
  };
  const close = async () => {
    if (root) await act(async () => { root.unmount(); root = undefined; });
  };
  t.afterEach(close);
  function assertHidden() {
    assert.doesNotMatch(host.textContent, /이전 회원|레이더 수집|fixture-newsblur|등록되지/);
    assert.equal(host.querySelector("form, button, input, select, a"), null);
  }
  const hydrate = async () => {
    const page = await CandidatesPage();
    host.innerHTML = renderToString(page);
    assertHidden();
    const errors = [];
    await act(async () => { root = hydrateRoot(host, page, { onRecoverableError: (error) => errors.push(error) }); });
    assert.deepEqual(errors, []);
  };
  const button = (label) => [...host.querySelectorAll("button")].find((item) => item.textContent === label);
  const click = (label) => act(async () => { button(label).click(); });
  const topic = () => host.querySelector("#perplexity-topic");
  const edit = () => act(async () => {
    Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set.call(topic(), topicValue);
    topic().dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  });
  const settings = (label) => act(async () => {
    const link = [...host.querySelectorAll('a[href="/settings#perplexity-settings"]')].find((item) => item.textContent === label);
    assert.ok(link);
    link.click();
  });
  const switchMember = () => act(async () => { onAuth("SIGNED_IN", { user: { id: "member-b" } }); });
  const choosePerplexity = () => click("Perplexity (트렌드 검색)");
  const searchButton = "현재 트렌딩 앵글로 게시글 주제 생성";

  try {
    await t.test("SSR and hydration hide private counts and cards, then keep the actual candidate write link", async () => {
      const user = deferred();
      pendingUser = user.promise;
      await hydrate();
      assertHidden();
      assert.match(host.textContent, /계정을 확인하는 중/);
      await act(async () => { user.resolve({ data: { user: { id: owner } } }); });
      assert.match(host.textContent, /이전 회원 후보 제목.*이전 회원 캡션.*이전 회원 출처/);
      assert.match(host.textContent, /1건Perplexity 레이더 수집/);
      const write = new URL(host.querySelector('a[href^="/posts/new?"]').href);
      assert.equal(write.pathname, "/posts/new");
      assert.deepEqual(Object.fromEntries(write.searchParams), { topic: candidate.title, candidateId: candidate.id });
      await click("RSS (NewsBlur 구독 피드)");
      assert.match(host.textContent, /fixture-newsblur-member|fixture-newsblur-feed/);
      await switchMember();
      assertHidden();
      assert.match(host.textContent, /로그인한 계정이 바뀌었습니다/);
      await close();
    });
    await t.test("a newer account event wins and clears the old member's draft", async () => {
      const user = deferred();
      pendingUser = user.promise;
      window.sessionStorage.setItem(draftKey(owner), "{}");
      await hydrate();
      await switchMember();
      await act(async () => { user.resolve({ data: { user: { id: owner } } }); });
      assertHidden();
      assert.equal(window.sessionStorage.getItem(draftKey(owner)), null);
      await close();
      pendingUser = undefined;
    });
    await t.test("both settings links restore the method and topic once, with user-initiated retry", async () => {
      window.localStorage.setItem(perplexitySettingKey(owner), JSON.stringify(setting));
      await open();
      await choosePerplexity();
      await edit();
      await settings("설정에서 변경");
      await close();
      await open();
      assert.equal(topic().closest("[hidden]"), null);
      assert.equal(topic().value, topicValue);
      assert.equal(window.sessionStorage.getItem(draftKey(owner)), null);
      assert.equal(calls.length, 0);
      outcome = { error: "상위 등급이 필요합니다.", code: "tier" };
      await click(searchButton);
      assert.deepEqual(calls[0], { topic: topicValue, "x-expected-member": owner, perplexitySetting: JSON.stringify(setting) });
      await settings("설정에서 Perplexity 확인하기");
      await close();
      await open();
      assert.equal(topic().closest("[hidden]"), null);
      assert.equal(topic().value, topicValue);
      assert.equal(calls.length, 1);
      await close();
      await open();
      await choosePerplexity();
      assert.equal(topic().value, "");
      await close();
    });
    await t.test("double submits send once and losing the account discards a delayed response", async () => {
      await open();
      await choosePerplexity();
      await edit();
      const remote = deferred();
      outcome = remote.promise;
      await act(async () => {
        const submit = button(searchButton);
        submit.click();
        submit.click();
      });
      assert.equal(calls.length, 2);
      await switchMember();
      await act(async () => { remote.resolve({ success: true, count: 123 }); });
      assertHidden();
      assert.doesNotMatch(host.textContent, /123건/);
      await close();
    });
    await t.test("a server member mismatch hides the previous candidates before the browser auth event", async () => {
      await open();
      await choosePerplexity();
      await edit();
      outcome = { error: "계정을 확인해 주세요.", code: "member_mismatch" };
      await click(searchButton);
      assertHidden();
      assert.match(host.textContent, /로그인한 계정이 바뀌었습니다/);
      await close();
    });
    await t.test("settings show tier and cost and check the member's model list only on click", async () => {
      const preference = React.createElement(PerplexityPreference, { userId: owner });
      assert.equal(renderToString(preference), "");
      await open(preference);
      assert.equal(host.querySelector("select").value, "search_model");
      assert.deepEqual([...host.querySelectorAll("optgroup")].map(({ label }) => label), ["Tier 0", "Tier 1 이상"]);
      assert.match(host.textContent, /선택 모델 요금/);
      assert.equal(modelChecks.length, 0);
      await click("내 키로 사용 가능 모델 확인");
      assert.deepEqual(modelChecks, [{
        url: "/api/perplexity/models",
        options: { cache: "no-store", headers: { "x-expected-member": owner } },
      }]);
      assert.match(host.textContent, /모델 1개를 확인했습니다/);
      await switchMember();
      assert.equal(host.innerHTML, "");
    });
  } finally {
    await close();
  }
});
