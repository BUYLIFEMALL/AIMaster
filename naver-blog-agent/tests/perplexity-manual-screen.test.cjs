const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const src = path.resolve(__dirname, "../src");
function findJsdom() {
  for (const pkg of ["jsdom", process.env.AIMASTER_JSDOM_PATH, path.resolve(src, "../../ai-work-workspace/node_modules/jsdom")].filter(Boolean)) {
    try { return require(pkg).JSDOM; } catch { /* Reuse an installed copy. */ }
  }
  return null;
}
const JSDOM = findJsdom();

test("manual Perplexity settings navigation and candidate reads stay with the confirmed member", { skip: !JSDOM && "jsdom unavailable" }, async (t) => {
  const dom = new JSDOM('<div id="app"></div>', { url: "https://naver.example.invalid/collector" });
  for (const [key, value] of Object.entries({ window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true })) {
    const prior = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
    t.after(() => prior ? Object.defineProperty(globalThis, key, prior) : delete globalThis[key]);
  }
  t.after(() => dom.window.close());
  const React = require("react");
  const { createRoot } = require("react-dom/client");
  const { act } = React;
  const host = document.getElementById("app");
  document.addEventListener("click", (event) => {
    if (event.target.closest("a")) event.preventDefault();
  });

  let member = "member-a";
  let server = member;
  let onAuth = null;
  let nextList = null;
  let failCollect = false;
  const reads = [];
  const collects = [];
  const modelReads = [];
  let pendingModels = null;
  const router = { push: () => {} };
  const Empty = () => null;
  const supabase = {
    auth: {
      getUser: async () => ({ data: { user: { id: member } } }),
      onAuthStateChange: (listener) => {
        onAuth = listener;
        return { data: { subscription: { unsubscribe() { onAuth = null; } } } };
      },
    },
  };
  function fixture(title) {
    return { id: title, method: "perplexity", status: "ready", title, content: "", source_input: "전기차", keywords: [], created_at: "2026-11-26T00:00:00Z" };
  }
  const fetchMock = async (url, init) => {
    const expected = new Headers(init?.headers).get("x-expected-member");
    if (url.endsWith("/ranking-health")) return Response.json({});
    if (url === "/api/perplexity/models") {
      modelReads.push(expected);
      return pendingModels;
    }
    if (url === "/api/collector/materials") {
      reads.push(expected);
      const pending = nextList;
      nextList = null;
      if (pending) return pending;
      if (expected && expected !== server) {
        return Response.json({ error: "계정이 바뀌었습니다", code: "member_mismatch", candidates: [fixture("섞인 자료")] }, { status: 409 });
      }
      return Response.json({ candidates: [fixture(server + " 자료")] });
    }
    assert.equal(url, "/api/collector");
    const body = JSON.parse(init.body);
    assert.equal(body.action, "perplexity");
    collects.push({ expected, body });
    if (failCollect) return Response.json({ error: "시험 등급 오류", code: "tier" }, { status: 402 });
    return Response.json({ candidates: [fixture("POST 응답 시험 글감")], success: true, count: 1 });
  };
  const stubs = {
    "next/navigation": { useRouter: () => router },
    "next/link": (props) => React.createElement("a", props),
    "@/lib/uiDialog": { notify() {}, askConfirm: async () => false },
    "@/lib/supabase/client": { createClient: () => supabase },
    "@/components/SourceEvidence": Empty,
    "@/components/collector/CategoryManagementModal": { CategoryManagementModal: Empty },
    "@/components/ContentRetentionNotice": Empty,
    "@/hooks/useContentCategories": { useContentCategories: () => ({ categories: [{ id: "one", name: "자동차" }], saveCategories: () => true }) },
  };
  const cache = new Map();
  function load(file) {
    if (cache.has(file)) return cache.get(file);
    const code = ts.transpileModule(fs.readFileSync(path.join(src, file), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    }).outputText;
    const entry = { exports: {} };
    new Function("require", "module", "exports", "fetch", code)((id) => {
      if (id in stubs) return stubs[id];
      if (id.startsWith("@/")) return load(id.slice(2) + ".ts");
      if (id.startsWith(".")) return load(path.join(path.dirname(file), id + ".ts"));
      return require(id);
    }, entry, entry.exports, fetchMock);
    cache.set(file, entry.exports);
    return entry.exports;
  }
  const Page = load("app/(dashboard)/collector/page.tsx").default;
  const { PerplexityPreference } = load("components/settings/PerplexityPreference.tsx");
  let screen;
  const open = async (element = React.createElement(Page)) => {
    screen = createRoot(host);
    await act(async () => { screen.render(element); });
  };
  const close = async () => {
    if (screen) await act(async () => { screen.unmount(); screen = null; });
  };
  const topic = () => host.querySelector("input[placeholder^='예: 2026 청년']");
  const category = () => [...host.querySelectorAll("label")].find((label) => label.textContent.includes("수집할 카테고리")).nextElementSibling;
  const tab = () => [...host.querySelectorAll("button")].find((button) => button.textContent.includes("화제 검색 (Perplexity 72h)"));
  const choose = () => act(async () => { tab().click(); });
  const enter = async () => {
    await choose();
    await act(async () => {
      Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set.call(topic(), "전기차 보조금");
      topic().dispatchEvent(new dom.window.Event("input", { bubbles: true }));
      category().value = "자동차";
      category().dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    });
  };
  const submit = () => act(async () => { topic().form.requestSubmit(); });
  const settings = async (label) => {
    const link = [...host.querySelectorAll("a[href='/settings']")].find((link) => link.textContent.includes(label));
    assert.ok(link, "settings link is visible");
    await act(async () => { link.click(); });
  };

  try {
    await t.test("both settings links restore once for the same member and do not start a search", async () => {
      for (const error of [false, true]) {
        await open();
        assert.equal(reads.at(-1), member);
        await enter();
        failCollect = error;
        if (error) await submit();
        const beforeNav = collects.length;
        await settings(error ? "확인하기" : "설정에서 변경");
        await close();
        await open();
        assert.equal(topic()?.value, "전기차 보조금");
        assert.equal(category().value, "자동차");
        assert.equal(collects.length, beforeNav);
        await close();
        await open();
        await choose();
        assert.equal(topic().value, "");
        await close();
      }
    });
    await t.test("switching members during settings shows no earlier draft", async () => {
      await close();
      await open();
      await enter();
      await settings("설정에서 변경");
      await close();
      member = server = "member-b";
      await open();
      await choose();
      assert.equal(topic().value, "");
      assert.equal(category().value, "");
      await close();
    });
    await t.test("refresh 409 discards current and returned material; stale A cannot replace B", async () => {
      await close();
      member = server = "member-a";
      failCollect = false;
      await open();
      await enter();
      await submit();
      assert.equal(collects.at(-1).expected, "member-a");
      assert.equal(reads.at(-1), "member-a");
      assert.equal(collects.at(-1).body.targetCategory, "자동차");
      await enter();
      server = "member-b";
      await submit();
      assert.doesNotMatch(host.textContent, /member-a 자료|섞인 자료|POST 응답 시험 글감/);
      await close();
      await open();
      assert.match(host.textContent, /로그인한 계정이 바뀌었습니다/);
      assert.doesNotMatch(host.textContent, /member-a 자료|섞인 자료/);
      await close();
      let unblock;
      nextList = new Promise((resolve) => { unblock = resolve; });
      await open();
      member = "member-b";
      await act(async () => { onAuth("SIGNED_IN", { user: { id: member } }); await new Promise((r) => setTimeout(r, 4)); });
      await act(async () => { unblock(Response.json({ candidates: [fixture("늦은 A 글감")] })); });
      assert.match(host.textContent, /member-b 자료/);
      assert.doesNotMatch(host.textContent, /늦은 A 글감/);
      assert.deepEqual(reads.slice(-2), ["member-a", "member-b"]);
      await close();
    });
    await t.test("settings checks models only on demand for the verified member and discards a late result", async () => {
      await close();
      member = "member-a";
      const aKey = "naver-blog-agent:perplexity-setting:member-a";
      const bKey = "naver-blog-agent:perplexity-setting:member-b";
      window.localStorage.setItem(aKey, JSON.stringify({ mode: "search_model", model: "openai/gpt-5.4-mini" }));
      let finishModels;
      pendingModels = new Promise((resolve) => { finishModels = resolve; });
      await open(React.createElement(PerplexityPreference, { userId: "member-a" }));
      assert.equal(host.querySelector("select").value, "search_model");
      assert.ok(host.querySelector("optgroup"), "models are grouped by usage tier");
      assert.deepEqual(modelReads, []);
      const check = [...host.querySelectorAll("button")].find((button) => button.textContent.includes("사용 가능 모델 확인"));
      await act(async () => { check.click(); });
      assert.deepEqual(modelReads, ["member-a"]);
      await act(async () => { onAuth("SIGNED_IN", { user: { id: "member-b" } }); });
      await act(async () => { finishModels(Response.json({ models: ["openai/gpt-5.4-mini"] })); });
      assert.equal(host.querySelector("select"), null);
      await close();
      member = "member-b";
      await open(React.createElement(PerplexityPreference, { userId: "member-b" }));
      assert.equal(host.querySelector("select").value, "sonar");
      assert.equal(window.localStorage.getItem(bKey), null);
      assert.deepEqual(modelReads, ["member-a"]);
    });
    // 2026-11-28 AGENT-PPLX-TIER-AGENT: 사용 등급 칸 — 등급별 모델 목록, 하향 시 모델 비움·경고·등급만 저장
    await t.test("settings tier select lists models per tier and a downgrade clears the model", async () => {
      await close();
      member = "member-b";
      const key = "naver-blog-agent:perplexity-setting:member-b";
      window.localStorage.setItem(key, JSON.stringify({ mode: "search_model", model: "openai/gpt-5.4-mini", tier: 1 }));
      await open(React.createElement(PerplexityPreference, { userId: "member-b" }));
      const tierSel = () => host.querySelector("#perplexity-tier");
      const modelIds = () => [...host.querySelectorAll("#perplexity-model option")].map((o) => o.value).filter(Boolean);
      const change = async (el, value) => { await act(async () => { el.value = value; el.dispatchEvent(new window.Event("change", { bubbles: true })); }); };
      assert.equal(tierSel().value, "1");
      assert.equal(host.querySelector("#perplexity-model").value, "openai/gpt-5.4-mini");
      assert.ok(modelIds().includes("openai/gpt-5.4-mini") && !modelIds().includes("anthropic/claude-fable-5-2"));
      await change(tierSel(), "0");
      assert.deepEqual(JSON.parse(window.localStorage.getItem(key)), { mode: "search_model", tier: 0 });
      assert.equal(host.querySelector("#perplexity-model").value, "");
      assert.ok(!modelIds().includes("openai/gpt-5.4-mini"));
      assert.match(host.textContent, /이전 모델은 Tier 0 · 누적 크레딧 구매 50달러 미만에서 쓸 수 없어 지웠습니다/);
      await change(tierSel(), "2");
      assert.ok(modelIds().includes("anthropic/claude-fable-5-2"));
      assert.doesNotMatch(host.textContent, /본인 Claude|OpenAI로 정리/);
      assert.deepEqual(modelReads, ["member-a"]); // 등급을 바꿔도 모델 목록 확인(외부 호출)은 하지 않는다
    });
  } finally {
    await close();
  }
});
