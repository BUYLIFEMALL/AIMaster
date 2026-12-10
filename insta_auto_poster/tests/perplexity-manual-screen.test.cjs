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
  const snapshotCalls = [];
  const privateReads = [];
  const permissionChecks = [];
  const calls = [];
  const otherCollectCalls = [];
  let onAuth;
  let pendingUser;
  let outcome;
  let revalidate;
  let serverMember = owner;
  let serverAllowed = true;
  let accessMember;
  let snapshotOverride;
  let candidates = [candidate];
  const auth = {
    getUser: () => pendingUser ?? Promise.resolve({ data: { user: { id: owner } } }),
    onAuthStateChange(listener) {
      onAuth = listener;
      return { data: { subscription: { unsubscribe() { onAuth = undefined; } } } };
    },
  };
  const db = {
    auth: { getUser: async () => ({ data: { user: serverMember ? { id: serverMember } : null } }) },
    from(table) {
      assert.ok(["insta_candidates", "newsblur_accounts"].includes(table));
      privateReads.push(table);
      return {
        select() { return this; },
        eq(column, value) { assert.deepEqual([column, value], ["user_id", owner]); return this; },
        order: async () => ({ data: candidates }),
        maybeSingle: async () => ({ data: { username: "fixture-newsblur-member", password: "fixture-password" } }),
        single: async () => ({ data: { username: "fixture-newsblur-member", password: "fixture-password" } }),
      };
    },
  };
  const noop = async () => assert.fail("이 시험에서는 다른 수집/삭제를 실행하지 않습니다.");
  const stubs = {
    "next/link": (props) => React.createElement("a", props),
    "next/server": { NextResponse: Response },
    "@/lib/auth": { requireUser: async () => ({ id: owner }) },
    "@/lib/supabase/server": { createClient: async () => db },
    "@/lib/supabase/client": { createClient: () => ({ auth }) },
    "@/lib/access": {
      checkProgramAccessApi: async () => {
        permissionChecks.push(serverMember);
        return serverAllowed
          ? { allowed: true, user: { id: accessMember ?? serverMember } }
          : { allowed: false, status: 403, error: "권한 없음" };
      },
    },
    "@/lib/apiKeys": {
      getRegisteredProviders: async (_, id) => { assert.equal(id, owner); privateReads.push("keys"); return new Set(["openai"]); },
      get PROVIDER_LABELS() { return load("src/lib/apiKeyLabels.ts").PROVIDER_LABELS; },
    },
    "@/lib/ai/collector": {
      newsblurLogin: async () => { privateReads.push("newsblur-login"); return "fixture-cookie"; },
      fetchNewsblurFeeds: async () => { privateReads.push("newsblur-feeds"); return [{ id: "fixture-feed", title: "fixture-newsblur-feed" }]; },
    },
    "@/lib/actions/newsblurAccount": { saveNewsblurAccountAction: noop, deleteNewsblurAccountAction: noop },
    "@/components/posts/DeleteButton": { DeleteButton: () => React.createElement("button", { type: "submit" }, "삭제") },
    "@/lib/actions/candidates": {
      collectFromHttpAction: async (_, form) => {
        otherCollectCalls.push(["http", Object.fromEntries(form)]);
        return { success: true, count: 1 };
      },
      collectFromRssAction: async (_, form) => {
        otherCollectCalls.push(["rss", Object.fromEntries(form)]);
        return { success: true, count: 1 };
      },
      deleteCandidateAction: noop,
      collectFromPerplexityAction: async (_, form) => {
        calls.push(Object.fromEntries(form));
        const result = await outcome;
        if (result.success) await revalidate?.();
        return result;
      },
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
      if (url === "/api/candidates/snapshot") {
        snapshotCalls.push({ url, options });
        return snapshotOverride
          ? snapshotOverride
          : load("src/app/api/candidates/snapshot/route.ts").GET(new Request("https://insta.example.invalid" + url, {
            headers: options.headers,
          }));
      }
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
  // f79eaf690에서 화면 버튼 문구가 바뀜(현재 트렌딩 앵글로 게시글 주제 생성 → 실시간 트렌드 주제 생성)
  const searchButton = "실시간 트렌드 주제 생성";

  try {
    await t.test("initial server JSX contains only the screen identity and no private markers or reads", async () => {
      const initial = await CandidatesPage();
      assert.doesNotMatch(JSON.stringify(initial), /이전 회원|fixture-newsblur|fixture-password|missingProviders|sourceCounts/);
      assert.deepEqual(privateReads, []);
      assert.deepEqual(snapshotCalls, []);
    });
    await t.test("SSR and hydration hide private counts and cards, then keep the actual candidate write link", async () => {
      const user = deferred();
      pendingUser = user.promise;
      await hydrate();
      assertHidden();
      assert.deepEqual(privateReads, []);
      assert.deepEqual(snapshotCalls, []);
      assert.match(host.textContent, /계정을 확인하는 중/);
      await act(async () => { user.resolve({ data: { user: { id: owner } } }); });
      assert.equal(snapshotCalls.length, 1);
      assert.equal(snapshotCalls[0].options.cache, "no-store");
      assert.deepEqual(snapshotCalls[0].options.headers, { "x-expected-member": owner });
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
    await t.test("snapshot rejects missing, stale and unauthorized members before private reads", async () => {
      const { GET } = load("src/app/api/candidates/snapshot/route.ts");
      const request = (member) => new Request("https://insta.example.invalid/api/candidates/snapshot", {
        headers: member ? { "x-expected-member": member } : undefined,
      });
      const before = privateReads.length;
      const checks = permissionChecks.length;
      assert.equal((await GET(request())).status, 409);
      assert.equal((await GET(request("member-b"))).status, 409);
      assert.equal(permissionChecks.length, checks);
      try {
        serverMember = null;
        assert.equal((await GET(request(owner))).status, 401);
        assert.equal(permissionChecks.length, checks);
        serverMember = owner;
        serverAllowed = false;
        assert.equal((await GET(request(owner))).status, 403);
        serverAllowed = true;
        accessMember = "member-b";
        assert.equal((await GET(request(owner))).status, 409);
        assert.equal(privateReads.length, before);
      } finally {
        serverMember = owner;
        serverAllowed = true;
        accessMember = undefined;
      }
      const response = await GET(request(owner));
      assert.equal(response.headers.get("cache-control"), "private, no-store");
      const text = await response.text();
      assert.doesNotMatch(text, /fixture-password|fixture-cookie/);
      const data = JSON.parse(text);
      assert.deepEqual(data.candidates, [candidate]);
      assert.deepEqual(data.missingProviders, ["perplexity"]);
      assert.equal(data.newsblur.username, "fixture-newsblur-member");
    });
    await t.test("switching accounts aborts an in-flight snapshot and discards late member A data", async () => {
      const remote = deferred();
      snapshotOverride = remote.promise;
      try {
        await open();
        assert.match(host.textContent, /게시글 주제를 불러오는 중/);
        assertHidden();
        const { signal } = snapshotCalls.at(-1).options;
        assert.equal(signal.aborted, false);
        await switchMember();
        assert.equal(signal.aborted, true);
        await act(async () => { remote.resolve(Response.json({
          candidates: [candidate], missingProviders: ["perplexity"],
          newsblur: { username: "fixture-newsblur-member", feeds: [], error: null },
        })); });
        assertHidden();
        assert.match(host.textContent, /로그인한 계정이 바뀌었습니다/);
      } finally {
        snapshotOverride = undefined;
        await close();
      }
    });
    await t.test("snapshot mismatch hides the screen before a browser auth event", async () => {
      serverMember = "member-b";
      try {
        const reads = privateReads.length;
        await open();
        assertHidden();
        assert.match(host.textContent, /로그인한 계정이 바뀌었습니다/);
        assert.equal(privateReads.length, reads);
      } finally {
        serverMember = owner;
        await close();
      }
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
    await t.test("collection revalidation reloads the list and keeps the verified collector mounted", async () => {
      await open();
      await choosePerplexity();
      await edit();
      const sent = snapshotCalls.length;
      candidates = [{ ...candidate, id: "updated", title: "새 수집 후보" }, candidate];
      outcome = { success: true, count: 1 };
      revalidate = async () => { root.render(await CandidatesPage()); };
      try {
        await click(searchButton);
        assert.equal(snapshotCalls.length, sent + 1);
        assert.match(host.textContent, /새 수집 후보/);
        assert.match(host.textContent, /2건Perplexity 레이더 수집/);
        assert.match(host.textContent, /게시글 주제 1건을 수집했습니다/);
        assert.equal(topic().value, "");
        await edit();
        await act(revalidate);
        assert.equal(topic().value, topicValue);
        assert.equal(topic().closest("[hidden]"), null);
      } finally {
        candidates = [candidate];
        revalidate = undefined;
        await close();
      }
    });
    await t.test("verified snapshot data preserves the HTTP and RSS collection forms", async () => {
      await open();
      const url = host.querySelector('input[name="url"]');
      url.value = "https://example.invalid/article";
      await click("이 페이지로 게시글 주제 생성");
      await click("RSS (NewsBlur 구독 피드)");
      await click("이 피드로 게시글 주제 생성");
      assert.deepEqual(otherCollectCalls, [
        ["http", { url: "https://example.invalid/article" }],
        ["rss", { feedId: "fixture-feed", feedTitle: "fixture-newsblur-feed" }],
      ]);
    });
  } finally {
    await close();
  }
});
