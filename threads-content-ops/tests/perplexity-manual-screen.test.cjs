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

test("Threads 콘텐츠 운영 웹 수동 Perplexity 화면", { skip: !JSDOM && "jsdom unavailable" }, async (t) => {
  const dom = new JSDOM('<div id="app"></div>', { url: "https://tco.example.invalid/threads-content-ops?tab=viral" });
  for (const [key, value] of Object.entries({ window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true })) {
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
  host.addEventListener("click", (event) => {
    if (event.target.closest("a")) event.preventDefault();
  });

  let onAuth;
  let pendingUser;
  let outcome;
  const calls = [];
  const modelChecks = [];
  const auth = {
    getUser: () => pendingUser ?? Promise.resolve({ data: { user: { id: "member-a" } } }),
    onAuthStateChange: (listener) => {
      onAuth = listener;
      return { data: { subscription: { unsubscribe() { onAuth = undefined; } } } };
    },
  };
  const emptyComponent = () => null;
  const stubs = {
    "next/link": (props) => React.createElement("a", props),
    "@/lib/supabase/client": { createClient: () => ({ auth }) },
    "./RetentionNotice": emptyComponent,
    "./ViralCategoryManager": emptyComponent,
    "./ShortsSearch": emptyComponent,
    "./web-actions": {
      collectViralFromUrl: () => assert.fail("HTTP 수집은 이 시험에서 실행되지 않습니다."),
      collectViralFromPerplexity: async (...args) => { calls.push(args); return outcome; },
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
      if (id.startsWith("@/")) return load(id.replace(/^@\/(?:threads-content-ops\/)?/, "") + ".ts");
      if (id.startsWith(".")) return load(path.posix.join(path.posix.dirname(file), id + ".ts"));
      return require(id);
    }, entry, entry.exports, async (url, options) => {
      modelChecks.push({ url, options });
      return Response.json({ models: ["openai/gpt-5.4-mini"] });
    });
    cache.set(file, entry.exports);
    return entry.exports;
  }
  const { default: ViralCollector } = load("app/threads-content-ops/ViralCollector.tsx");
  const { PerplexityPreference } = load("app/threads-content-ops/PerplexityPreference.tsx");
  const { draftKey } = load("lib/perplexityCollectDraft.ts");
  const { perplexitySettingKey } = load("lib/perplexitySetting.ts");
  const categoryId = "cat-id";
  const topicValue = "전기차 보조금";
  const setting = { mode: "search_model", model: "openai/gpt-5.4-mini" };
  const page = () => React.createElement(ViralCollector, {
    userId: "member-a",
    candidates: [{
      id: "candidate", method: "perplexity", source_input: "이전 검색", title: "member-a 서버 후보",
      content: "", keywords: [], status: "ready", category_id: categoryId, created_at: "2026-11-26T00:00:00Z",
    }],
    categories: [{ id: categoryId, name: "자동차" }],
    configuredProviders: ["openai", "perplexity"],
  });
  const deferred = () => {
    let resolve;
    const promise = new Promise((finish) => { resolve = finish; });
    return { promise, resolve };
  };
  let root;
  const open = async () => {
    root = createRoot(host);
    await act(async () => { root.render(page()); });
  };
  const close = async () => {
    if (root) await act(async () => { root.unmount(); root = undefined; });
  };
  const hydrate = async () => {
    host.innerHTML = renderToString(page());
    assertHidden();
    const errors = [];
    await act(async () => { root = hydrateRoot(host, page(), { onRecoverableError: (error) => errors.push(error) }); });
    assert.deepEqual(errors, []);
  };
  const assertHidden = () => {
    assert.doesNotMatch(host.textContent, /member-a 서버 후보|자동차/);
    assert.equal(host.querySelector("button, input, select"), null);
  };
  const button = (label) => [...host.querySelectorAll("button")].find((item) => item.textContent === label);
  const choose = () => act(async () => { button("화제 검색 (Perplexity)").click(); });
  const topic = () => host.querySelector('input[aria-label="시드 주제"]');
  const category = () => host.querySelector('select[aria-label="수집한 글감을 저장할 카테고리"]');
  const edit = () => act(async () => {
    Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set.call(topic(), topicValue);
    topic().dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    category().value = categoryId;
    category().dispatchEvent(new dom.window.Event("change", { bubbles: true }));
  });
  const settings = (label) => act(async () => {
    const link = [...host.querySelectorAll('a[href="/threads-content-ops?tab=settings"]')].find((item) => item.textContent === label);
    assert.ok(link);
    link.click();
  });
  const switchMember = (id) => act(async () => { onAuth("SIGNED_IN", { user: { id } }); });

  try {
    await t.test("SSR과 hydration 대기 상태에서 계정 자료를 숨기고, 같은 회원 확인 뒤 표시", async () => {
      const user = deferred();
      pendingUser = user.promise;
      await hydrate();
      assertHidden();
      assert.match(host.textContent, /계정을 확인하는 중/);
      await act(async () => { user.resolve({ data: { user: { id: "member-a" } } }); });
      assert.match(host.textContent, /member-a 서버 후보/);
      await switchMember("member-b");
      assertHidden();
      assert.match(host.textContent, /로그인한 계정이 바뀌었습니다/);
      await close();
    });
    await t.test("계정 변경 후 늦은 초기 확인과 다른 회원 초안의 재노출 방지", async () => {
      const user = deferred();
      pendingUser = user.promise;
      window.sessionStorage.setItem(draftKey("member-a"), "{}");
      await hydrate();
      await switchMember("member-b");
      await act(async () => { user.resolve({ data: { user: { id: "member-a" } } }); });
      assertHidden();
      assert.equal(window.sessionStorage.getItem(draftKey("member-a")), null);
      await close();
      pendingUser = undefined;
    });
    await t.test("일반 설정 링크와 오류 링크에서 돌아오면 같은 회원 입력을 한 번 복원하고 명시적으로 재실행", async () => {
      window.localStorage.setItem(perplexitySettingKey("member-a"), JSON.stringify(setting));
      await open();
      await choose();
      await edit();
      await settings("설정에서 변경");
      await close();
      await open();
      assert.equal(topic().value, topicValue);
      assert.equal(category().value, categoryId);
      assert.equal(window.sessionStorage.getItem(draftKey("member-a")), null);
      assert.equal(calls.length, 0);
      outcome = { ok: false, code: "tier", error: "선택 모델에 상위 등급이 필요합니다." };
      await act(async () => { button("글감 수집").click(); });
      assert.deepEqual(calls[0], [topicValue, categoryId, { expectedMember: "member-a", setting }]);
      await settings("설정에서 Perplexity 확인하기");
      await close();
      await open();
      assert.equal(topic().value, topicValue);
      assert.equal(category().value, categoryId);
      assert.equal(calls.length, 1);
      await close();
      await open();
      await choose();
      assert.equal(topic().value, "");
      assert.equal(category().value, "");
      await close();
    });
    await t.test("계정 전환 중 이전 응답을 버리고 중복 클릭을 한 번만 전송", async () => {
      await open();
      await choose();
      await edit();
      const result = deferred();
      outcome = result.promise;
      await act(async () => {
        const submit = button("글감 수집");
        submit.click();
        submit.click();
      });
      assert.equal(calls.length, 2);
      await switchMember("member-b");
      await act(async () => { result.resolve({ ok: true, count: 123 }); });
      assertHidden();
      assert.doesNotMatch(host.textContent, /123건/);
      await close();
    });
    await t.test("서버가 회원 불일치를 반환하면 브라우저 인증 이벤트보다 먼저 화면을 숨김", async () => {
      await open();
      await choose();
      await edit();
      outcome = { ok: false, code: "member_mismatch", error: "계정을 확인해 주세요." };
      await act(async () => { button("글감 수집").click(); });
      assertHidden();
      assert.match(host.textContent, /로그인한 계정이 바뀌었습니다/);
      await close();
    });
    await t.test("설정에서 등급과 요금을 표시하고, 모델 확인 버튼을 눌러야 회원 요청을 전송", async () => {
      const options = React.createElement(PerplexityPreference, { userId: "member-a" });
      assert.equal(renderToString(options), "");
      root = createRoot(host);
      await act(async () => { root.render(options); });
      assert.equal(host.querySelector("select").value, "search_model");
      assert.deepEqual([...host.querySelectorAll("optgroup")].map(({ label }) => label), ["Tier 0", "Tier 1 이상"]);
      assert.match(host.textContent, /선택 모델 요금/);
      assert.equal(modelChecks.length, 0);
      await act(async () => {
        const check = button("내 키로 사용 가능 모델 확인");
        check.click();
        check.click();
      });
      assert.deepEqual(modelChecks, [{
        url: "/api/threads-content-ops/perplexity/models",
        options: { cache: "no-store", headers: { "x-expected-member": "member-a" } },
      }]);
      assert.match(host.textContent, /모델 1개를 확인했습니다/);
      await switchMember("member-b");
      assert.equal(host.innerHTML, "");
    });
  } finally {
    await close();
  }
});
