const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const src = path.resolve(__dirname, "../src");
function findJsdom() {
  for (const pkg of ["jsdom", process.env.AIMASTER_JSDOM_PATH, path.resolve(src, "../../ai-work-workspace/node_modules/jsdom")].filter(Boolean)) {
    try { return require(pkg).JSDOM; } catch { /* Use an existing installation. */ }
  }
  return null;
}
const JSDOM = findJsdom();

test("manual Threads Perplexity settings", { skip: !JSDOM && "jsdom unavailable" }, async (t) => {
  const dom = new JSDOM('<div id="app"></div>', { url: "https://threads.example.invalid/candidates" });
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

  let member = "member-a";
  let onAuth = null;
  let pendingUser;
  let outcome = { success: true, count: 1 };
  const manualCalls = [];
  const auth = {
    getUser: async () => {
      if (pendingUser) {
        const user = pendingUser;
        pendingUser = undefined;
        return user;
      }
      return { data: { user: { id: member } } };
    },
    onAuthStateChange: (listener) => {
      onAuth = listener;
      return { data: { subscription: { unsubscribe() { onAuth = null; } } } };
    },
  };
  const stubs = {
    "next/link": (props) => React.createElement("a", props),
    "@/lib/supabase/client": { createClient: () => ({ auth }) },
    "@/components/ui/Button": { Button: (props) => React.createElement("button", props) },
    "@/components/ui/Input": { Input: (props) => React.createElement("input", props) },
    "@/lib/actions/candidates": {
      collectFromHttpAction: async () => assert.fail("HTTP collection must stay idle"),
      collectFromPerplexityAction: async (_, form) => {
        manualCalls.push(Object.fromEntries(form));
        return outcome;
      },
    },
    "@/lib/actions/newsblurAccount": {},
  };
  const cache = new Map();
  function load(file) {
    if (cache.has(file)) return cache.get(file);
    const code = ts.transpileModule(fs.readFileSync(path.join(src, file), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    }).outputText;
    const entry = { exports: {} };
    new Function("require", "module", "exports", code)((id) => {
      if (id in stubs) return stubs[id];
      if (id.startsWith("@/")) return load(id.slice(2) + ".ts");
      if (id.startsWith(".")) return load(path.join(path.dirname(file), id + ".ts"));
      return require(id);
    }, entry, entry.exports);
    cache.set(file, entry.exports);
    return entry.exports;
  }
  const { CandidateCollector, CandidateMemberBoundary } = load("components/candidates/CandidateCollector.tsx");
  const { perplexitySettingKey } = load("lib/perplexitySetting.ts");
  const { draftKey } = load("lib/perplexityCollectDraft.ts");
  let root;
  const page = (userId) => React.createElement(CandidateMemberBoundary, { userId },
    React.createElement(CandidateCollector, {
      newsblurConnected: false, newsblurFeeds: [], newsblurError: null,
      categories: [{ id: "threads-category", name: "자동차" }],
    }),
    React.createElement("p", null, userId + " 서버 후보"),
  );
  const open = async (userId = member) => {
    root = createRoot(host);
    await act(async () => {
      root.render(page(userId));
    });
  };
  const close = async () => {
    if (root) await act(async () => { root.unmount(); root = null; });
  };
  const choose = () => act(async () => {
    [...host.querySelectorAll("button")].find((button) => button.textContent.includes("Perplexity (")).click();
  });
  const topic = () => host.querySelector("input[placeholder='예: 다이어트 보조제']");
  const category = () => host.querySelector("#collector-category");
  const edit = () => act(async () => {
    Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set.call(topic(), "전기차 보조금");
    topic().dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    category().value = "threads-category";
    category().dispatchEvent(new dom.window.Event("change", { bubbles: true }));
  });
  const submit = () => act(async () => { topic().form.requestSubmit(); });
  const settings = async (label) => {
    const link = [...host.querySelectorAll('a[href="/settings"]')].find((item) => item.textContent.includes(label));
    assert.ok(link);
    await act(async () => { link.click(); });
  };
  const searchSetting = { mode: "search_model", model: "openai/gpt-5.4-mini" };

  function deferUser() {
    let finish;
    pendingUser = new Promise((resolve) => { finish = resolve; });
    return (id) => finish({ data: { user: id ? { id } : null } });
  }

  async function hydrate(userId) {
    const layout = page(userId);
    host.innerHTML = renderToString(layout);
    const recoveries = [];
    await act(async () => {
      root = hydrateRoot(host, layout, { onRecoverableError: (error) => recoveries.push(error) });
    });
    assert.deepEqual(recoveries, []);
  }

  function assertPendingView() {
    assert.doesNotMatch(host.textContent, /서버 후보|자동차/);
    assert.equal(host.querySelector("form, button, input, select"), null);
    assert.match(host.querySelector('[role="status"]')?.textContent ?? "", /계정을 확인하는 중/);
  }

  try {
    await t.test("first server render has only the neutral status", () => {
      const html = renderToString(page("member-a"));
      assert.doesNotMatch(html, /member-a 서버 후보|자동차|<form|<button|<input|<select/);
      assert.match(html, /계정을 확인하는 중/);
    });
    await t.test("hydration waits for the same user, and logout hides their list and form", async () => {
      const finish = deferUser();
      await hydrate("member-a");
      try {
        assertPendingView();
        assert.equal(manualCalls.length, 0);
        await act(async () => { finish("member-a"); });
        assert.match(host.textContent, /member-a 서버 후보/);
        await choose();
        assert.ok(topic());
        await act(async () => { onAuth("SIGNED_OUT", null); });
        assert.doesNotMatch(host.textContent, /member-a 서버 후보|자동차/);
        assert.equal(host.querySelector("form, button, input, select"), null);
        assert.match(host.textContent, /로그인한 계정이 바뀌었습니다/);
        assert.equal(manualCalls.length, 0);
      } finally {
        await close();
      }
    });
    await t.test("a late same-user lookup cannot reveal the old form after the browser reports a different user", async () => {
      const finish = deferUser();
      await hydrate("member-a");
      try {
        assertPendingView();
        await act(async () => { onAuth("SIGNED_IN", { user: { id: "member-b" } }); });
        await act(async () => { finish("member-a"); });
        assert.doesNotMatch(host.textContent, /member-a 서버 후보|자동차/);
        assert.equal(host.querySelector("form, button, input, select"), null);
        assert.match(host.textContent, /로그인한 계정이 바뀌었습니다/);
        assert.equal(manualCalls.length, 0);
      } finally {
        await close();
      }
    });
    await t.test("both settings links preserve the same topic and category once with no automatic request", async () => {
      for (const error of [false, true]) {
        await open();
        await choose();
        await edit();
        if (error) {
          outcome = { error: "해당 등급 시험", code: "tier" };
          await submit();
          assert.deepEqual(manualCalls.at(-1), { topic: "전기차 보조금", categoryId: "threads-category", "x-expected-member": "member-a" });
        }
        const count = manualCalls.length;
        await settings(error ? "확인하기" : "설정에서 변경");
        await close();
        await open();
        assert.equal(topic()?.value, "전기차 보조금");
        assert.equal(category().value, "threads-category");
        assert.equal(manualCalls.length, count);
        await close();
        await open();
        await choose();
        assert.equal(topic().value, "");
        await close();
      }
    });
    await t.test("other apps' settings/drafts and another member's draft are never loaded", async () => {
      await close();
      const foreignSetting = "naver-cafe-poster:perplexity-setting:member-a";
      const foreignDraft = "ncafe.perplexityDraft.member-a";
      window.localStorage.setItem(foreignSetting, JSON.stringify(searchSetting));
      window.sessionStorage.setItem(foreignDraft, "foreign app fixture");
      assert.equal(perplexitySettingKey("member-a"), "threads:perplexity-setting:member-a");
      assert.equal(draftKey("member-a"), "threads.perplexityDraft.member-a");
      await open();
      await choose();
      await edit();
      outcome = { success: true, count: 1 };
      await submit();
      assert.equal(manualCalls.at(-1).perplexitySetting, undefined);
      await edit();
      await settings("설정에서 변경");
      await close();
      member = "member-b";
      await open();
      await choose();
      assert.equal(topic().value, "");
      assert.equal(category().value, "");
      assert.equal(window.sessionStorage.getItem(foreignDraft), "foreign app fixture");
      assert.equal(window.localStorage.getItem(foreignSetting), JSON.stringify(searchSetting));
      await close();
    });
    await t.test("pending manual results do not cross accounts and cannot submit twice", async () => {
      await close();
      member = "member-a";
      window.localStorage.setItem(perplexitySettingKey(member), JSON.stringify(searchSetting));
      let finish;
      outcome = new Promise((resolve) => { finish = resolve; });
      await open();
      await choose();
      await edit();
      const beforeSubmit = manualCalls.length;
      await submit();
      await submit();
      assert.equal(manualCalls.length, beforeSubmit + 1);
      assert.equal(manualCalls.at(-1).perplexitySetting, JSON.stringify(searchSetting));
      member = "member-b";
      await act(async () => { onAuth("SIGNED_IN", { user: { id: member } }); });
      await act(async () => { finish({ error: "이전 회원의 지연 오류", code: "tier" }); });
      assert.equal(topic(), null);
      assert.doesNotMatch(host.textContent, /이전 회원의 지연 오류|member-a 서버 후보/);
      await close();

      await open();
      assert.match(host.textContent, /member-b 서버 후보/);
      await choose();
      await edit();
      outcome = { error: "계정 불일치", code: "member_mismatch" };
      await submit();
      assert.equal(topic(), null);
      assert.doesNotMatch(host.textContent, /member-b 서버 후보/);
      assert.match(host.textContent, /로그인한 계정이 바뀌었습니다/);
    });
  } finally {
    await close();
  }
});
