/* eslint-disable @typescript-eslint/no-require-imports -- Isolated TypeScript fixtures use a CommonJS loader. */
const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const app = path.resolve(__dirname, "..");

function findJsdom() {
  for (const pkg of ["jsdom", process.env.AIMASTER_JSDOM_PATH, path.resolve(app, "../../ai-work-workspace/node_modules/jsdom")].filter(Boolean)) {
    try { return require(pkg).JSDOM; } catch { /* Existing installations only. */ }
  }
}
const JSDOM = findJsdom();

test("manual inspect AI screen", { skip: !JSDOM && "jsdom unavailable" }, async (t) => {
  const dom = new JSDOM('<div id="app"></div>', { url: "https://crawler.example.invalid/inspect" });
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
  const csv = [];
  const files = [];
  const createUrl = URL.createObjectURL;
  const revokeUrl = URL.revokeObjectURL;
  URL.createObjectURL = (blob) => { csv.push(blob); return "blob:fixture-download"; };
  URL.revokeObjectURL = () => {};
  t.after(() => { URL.createObjectURL = createUrl; URL.revokeObjectURL = revokeUrl; });
  document.addEventListener("click", (event) => {
    const link = event.target.closest("a");
    if (link) {
      if (link.download) files.push(link.download);
      event.preventDefault();
    }
  });

  const owner = "member-a";
  const pageUrl = "https://fixture.example.invalid/catalog?page=2";
  const html = "<ul><li>합성 페이지 HTML</li></ul>";
  const selectedHtml = "<div>합성 영역 HTML</div>";
  const crawlResult = {
    metadata: { title: "합성 페이지 제목", description: "", charset: "UTF-8", url: pageUrl },
    structure: { h1: [], h2: [] }, stats: { listItemsCount: 1, linksCount: 0, imagesCount: 0, tablesCount: 0, payloadSizeKb: 1, charset: "UTF-8" },
    listItems: [], links: [], images: [], tables: [], rawLength: html.length, cleanedHtml: html,
  };
  const items = [{ no: 1, title: "합성 AI 결과", url: "https://fixture.example.invalid/article", imgUrl: "" }];
  const requests = [];
  let ownerOnPage = owner;
  let pendingUser;
  let pendingCrawl;
  let pendingAi;
  let aiFailure;
  let authChange;
  let providers = ["openai", "perplexity"];
  let root;
  const auth = {
    getUser: () => pendingUser ?? Promise.resolve({ data: { user: { id: ownerOnPage } } }),
    onAuthStateChange(listener) {
      authChange = listener;
      return { data: { subscription: { unsubscribe() { authChange = undefined; } } } };
    },
  };
  const stubs = {
    "next/link": (props) => React.createElement("a", props),
    "@/lib/auth": { requireUser: async () => ({ id: ownerOnPage }) },
    "@/lib/supabase/client": { createClient: () => ({ auth }) },
    "@/lib/supabase/server": { createClient: async () => assert.fail("The initial page must not open a provider snapshot query.") },
    "@/lib/apiKeys": { getRegisteredProviders: async () => assert.fail("The initial page must not read provider names.") },
    "@/components/ui/PageHero": { PageHero: () => null },
    "@/components/inspect/SectorModal": { SectorModal: ({ isOpen, onSelectSectorForAi }) => isOpen
      ? React.createElement("button", { type: "button", onClick: () => onSelectSectorForAi({ html: selectedHtml }) }, "합성 영역 선택")
      : null },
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
      const base = id.startsWith("@/") ? "src/" + id.slice(2) : id.startsWith(".") ? path.posix.join(path.posix.dirname(file), id) : null;
      if (base) return load(fs.existsSync(path.join(app, base + ".ts")) ? base + ".ts" : base + ".tsx");
      return require(id);
    }, entry, entry.exports, async (url, options) => {
      requests.push({ url, options });
      if (url === "/api/inspect/ai" && options.method !== "POST") return Response.json({ providers });
      if (url === "/api/inspect") return pendingCrawl ?? Response.json(crawlResult);
      assert.equal(url, "/api/inspect/ai");
      return pendingAi ?? (aiFailure ? Response.json(aiFailure.body, { status: aiFailure.status }) : Response.json({ items }));
    });
    cache.set(file, entry.exports);
    return entry.exports;
  }
  const { default: InspectPage } = load("src/app/(dashboard)/inspect/page.tsx");
  const { saveInspectAiDraft, takeInspectAiDraft } = load("src/lib/inspect/aiDraft.ts");
  const draftKey = "web-crawler.inspect-ai." + owner;
  const credentialUrls = [
    "https://fixture.example.invalid/oauth/callback?code=fixture-oauth",
    "https://fixture.example.invalid/oauth/callback?CoDe=fixture-oauth",
    "https://fixture.example.invalid/oauth/callback?%63%6F%64%65=fixture-oauth",
    "https://fixture.example.invalid/oauth/callback?q=catalog&code=&c%6Fde=fixture-oauth",
    "https://fixture.example.invalid/catalog?page=2&access_token=fixture-token",
    "https://fixture.example.invalid/catalog?%53IGNATURE=&signature=fixture-signature",
  ];
  const deferred = () => {
    let resolve;
    const promise = new Promise((finish) => { resolve = finish; });
    return { promise, resolve };
  };
  const close = async () => {
    if (root) await act(async () => { root.unmount(); root = undefined; });
  };
  t.afterEach(async () => {
    await close();
    window.sessionStorage.clear();
    pendingUser = pendingCrawl = pendingAi = aiFailure = undefined;
    ownerOnPage = owner;
    providers = ["openai", "perplexity"];
  });
  const open = async () => {
    const page = await InspectPage();
    root = createRoot(host);
    await act(async () => { root.render(page); });
  };
  const hide = () => {
    assert.doesNotMatch(host.textContent, /합성 페이지|합성 AI 결과|AI 목록 정리에 쓸 모델/);
    assert.equal(host.querySelector("input, select, form"), null);
  };
  const input = () => host.querySelector('input[aria-label="수집할 웹사이트 주소"]');
  const model = () => host.querySelector("select");
  const enter = (value) => act(async () => {
    Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set.call(input(), value);
    input().dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  });
  const choose = (value) => act(async () => {
    model().value = value;
    model().dispatchEvent(new dom.window.Event("change", { bubbles: true }));
  });
  const click = (label) => act(async () => {
    const control = [...host.querySelectorAll("button, a")].find((element) => element.textContent.trim() === label);
    assert.ok(control, label);
    control.click();
  });
  const crawl = async () => { await enter(pageUrl); await click("⚡ 크롤링 시작"); };
  const switchAccount = () => act(async () => { authChange("SIGNED_IN", { user: { id: "member-b" } }); });
  const writes = () => requests.filter((request) => request.options.method === "POST");

  await t.test("first server JSX and pending hydration contain no provider metadata or inspection requests", async () => {
    const page = await InspectPage();
    assert.doesNotMatch(JSON.stringify(page), /"providers"|sonar|perplexity/i);
    const user = deferred();
    pendingUser = user.promise;
    host.innerHTML = renderToString(page);
    hide();
    const errors = [];
    await act(async () => { root = hydrateRoot(host, page, { onRecoverableError: (error) => errors.push(error) }); });
    assert.deepEqual(errors, []);
    hide();
    assert.deepEqual(requests, []);
    await act(async () => { user.resolve({ data: { user: { id: owner } } }); });
    assert.equal(requests.length, 1);
    assert.equal(requests[0].url, "/api/inspect/ai");
    assert.equal(requests[0].options.cache, "no-store");
    assert.deepEqual(requests[0].options.headers, { "x-expected-member": owner });
    assert.equal(model().value, "gpt-5.6-luna");
  });

  await t.test("existing HTML path keeps selected model, actual result table and CSV", async () => {
    await open();
    await choose("sonar-pro");
    await crawl();
    assert.deepEqual(JSON.parse(writes().at(-1).options.body), { url: pageUrl });
    assert.deepEqual(writes().at(-1).options.headers, { "Content-Type": "application/json" });
    await click("AI 분석");
    await click("AI 분석 시작하기");
    const sent = writes().at(-1);
    assert.deepEqual(JSON.parse(sent.options.body), { url: pageUrl, html, model: "sonar-pro" });
    assert.equal(sent.options.headers["x-expected-member"], owner);
    assert.match(host.querySelector("table").textContent, /합성 AI 결과/);
    await click("CSV 다운로드");
    assert.match(files.at(-1), /^AI_스마트리스트_.*\.csv$/);
    assert.equal(await csv.at(-1).text(), '"No","Title","URL","Image URL"\n"1","합성 AI 결과","https://fixture.example.invalid/article",""');
    await click("시각적 섹터 선택");
    await click("합성 영역 선택");
    assert.deepEqual(JSON.parse(writes().at(-1).options.body), { url: pageUrl, html: selectedHtml, model: "sonar-pro" });
  });

  await t.test("settings links restore URL and model once without storing HTML, credentials or results", async () => {
    await open();
    await choose("sonar-pro");
    await crawl();
    await click("설정에서 AI 키 관리");
    const payload = JSON.parse(window.sessionStorage.getItem(draftKey));
    assert.deepEqual(payload, { url: pageUrl, model: "sonar-pro", savedAt: payload.savedAt });
    const before = writes().length;
    await close();
    await open();
    assert.equal(input().value, pageUrl);
    assert.equal(model().value, "sonar-pro");
    assert.equal(window.sessionStorage.getItem(draftKey), null);
    assert.match(host.textContent, /페이지를 다시 분석하거나 영역을 선택/);
    assert.doesNotMatch(host.textContent, /합성 페이지 제목|합성 AI 결과/);
    assert.equal(writes().length, before);
    await crawl();
    await click("AI 분석");
    aiFailure = { status: 401, body: { code: "auth", error: "Perplexity API 키 인증에 실패했습니다." } };
    await click("AI 분석 시작하기");
    assert.match(host.textContent, /API 키 인증에 실패/);
    await click("설정에서 AI 키 확인하기");
    const afterFailure = writes().length;
    await close();
    await open();
    assert.equal(input().value, pageUrl);
    assert.equal(model().value, "sonar-pro");
    assert.equal(writes().length, afterFailure);
    await close();
    await open();
    assert.equal(input().value, "");
    assert.equal(model().value, "gpt-5.6-luna");
  });

  await t.test("expiry, different owners and credential-bearing URLs never restore a private address", async () => {
    saveInspectAiDraft(owner, { model: "sonar-pro", url: "https://name:secret@fixture.example.invalid/" }, Date.now());
    assert.deepEqual(takeInspectAiDraft(owner, Date.now()), { url: "", model: "sonar-pro" });
    saveInspectAiDraft(owner, { model: "sonar-pro", url: "https://fixture.example.invalid/?access_token=secret#token" }, Date.now());
    assert.doesNotMatch(window.sessionStorage.getItem(draftKey), /secret|access_token/);
    assert.deepEqual(takeInspectAiDraft(owner, Date.now()), { url: "", model: "sonar-pro" });
    saveInspectAiDraft(owner, { model: "sonar-pro", url: pageUrl }, Date.now() - 31 * 60 * 1000);
    assert.equal(takeInspectAiDraft(owner, Date.now()), null);
    saveInspectAiDraft(owner, { model: "sonar-pro", url: pageUrl }, Date.now());
    ownerOnPage = "member-b";
    await open();
    assert.equal(input().value, "");
    assert.equal(model().value, "gpt-5.6-luna");
    assert.equal(window.sessionStorage.getItem(draftKey), null);
  });

  await t.test("OAuth and credential parameters are excluded when writing a draft", () => {
    const now = Date.now();
    for (const url of credentialUrls) {
      saveInspectAiDraft(owner, { model: "sonar-pro", url }, now);
      assert.deepEqual(JSON.parse(window.sessionStorage.getItem(draftKey)), {
        url: "", model: "sonar-pro", savedAt: now,
      });
    }
  });

  await t.test("OAuth and credential parameters are excluded when reading old drafts, while normal query URLs restore once", () => {
    const now = Date.now();
    for (const url of credentialUrls) {
      window.sessionStorage.setItem(draftKey, JSON.stringify({ url, model: "sonar-pro", savedAt: now }));
      assert.deepEqual(takeInspectAiDraft(owner, now), { url: "", model: "sonar-pro" });
      assert.equal(takeInspectAiDraft(owner, now), null);
    }

    const url = "https://fixture.example.invalid/catalog?q=code&product_code=B42&page=2";
    saveInspectAiDraft(owner, { model: "sonar-pro", url }, now);
    assert.deepEqual(takeInspectAiDraft(owner, now), { url, model: "sonar-pro" });
    assert.equal(takeInspectAiDraft(owner, now), null);
  });

  await t.test("the ordinary crawl stays available without AI keys and never issues an AI request", async () => {
    providers = [];
    await open();
    assert.match(host.textContent, /등록된 AI 키가 없습니다/);
    const before = writes().length;
    await crawl();
    await click("AI 분석");
    await click("AI 분석 시작하기");
    assert.equal(writes().length, before + 1);
    assert.equal(writes().at(-1).url, "/api/inspect");
    assert.match(host.textContent, /본인 키를 먼저 등록/);
  });

  await t.test("account switch aborts crawl and suppresses the previous member's late HTML", async () => {
    const remote = deferred();
    pendingCrawl = remote.promise;
    await open();
    await crawl();
    const signal = writes().at(-1).options.signal;
    assert.equal(signal.aborted, false);
    await switchAccount();
    assert.equal(signal.aborted, true);
    await act(async () => { remote.resolve(Response.json(crawlResult)); });
    hide();
    assert.match(host.textContent, /로그인한 계정이 바뀌었습니다/);
  });

  await t.test("account switch aborts manual AI, drops its late items, and rejects duplicate submissions", async () => {
    const remote = deferred();
    pendingAi = remote.promise;
    await open();
    await crawl();
    await click("AI 분석");
    const before = writes().length;
    await act(async () => {
      const submit = [...host.querySelectorAll("button")].find((item) => item.textContent === "AI 분석 시작하기");
      submit.click();
      submit.click();
    });
    assert.equal(writes().length, before + 1);
    const signal = writes().at(-1).options.signal;
    await switchAccount();
    assert.equal(signal.aborted, true);
    await act(async () => { remote.resolve(Response.json({ items })); });
    hide();
  });

  await t.test("server mismatch hides the previous UI without waiting for an auth event", async () => {
    providers = ["perplexity"];
    await open();
    assert.equal(model().value, "sonar");
    await crawl();
    await click("AI 분석");
    aiFailure = { status: 409, body: { code: "member_mismatch", error: "회원 불일치" } };
    await click("AI 분석 시작하기");
    hide();
    assert.match(host.textContent, /로그인한 계정이 바뀌었습니다/);
  });
});
