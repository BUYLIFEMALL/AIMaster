/* eslint-disable @typescript-eslint/no-require-imports -- Isolated TypeScript fixtures use a CommonJS loader. */
const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const app = path.resolve(__dirname, "..");

function findJsdom() {
  for (const pkg of ["jsdom", process.env.AIMASTER_JSDOM_PATH, path.resolve(app, "../ai-work-workspace/node_modules/jsdom")].filter(Boolean)) {
    try { return require(pkg).JSDOM; } catch { /* Existing installations only. */ }
  }
}
const JSDOM = findJsdom();

test("Kakao manual report and authenticated topics snapshot", { skip: !JSDOM && "jsdom unavailable" }, async (t) => {
  const dom = new JSDOM('<div id="app"></div>', { url: "https://kakao.example.invalid/topics" });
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
  const selection = { mode: "search_model", model: "openai/gpt-5.4-mini" };
  const row = {
    id: "private-topic", topic_name: "합성 주제 비공개", keywords: ["합성 키워드 비공개"], is_active: true,
    lookback_days: 14, schedule_enabled: true, interval_minutes: 60, active_hour_start: null,
    active_hour_end: null, notify_channels: ["kakao"], target_group_id: "private-group", text_model: null,
  };
  let topics = [{ ...row, id: "other-topic", topic_name: "다른 주제" }, row];
  const groups = [{ id: "private-group", name: "합성 그룹 비공개" }];
  const requests = [];
  const reads = [];
  const submissions = [];
  const navigations = [];
  let serverOwner = owner;
  let programAllowed = true;
  let pendingUser;
  let pendingSnapshot;
  let authChange;
  let outcome;
  let root;
  const db = {
    auth: { getUser: async () => ({ data: { user: serverOwner ? { id: serverOwner } : null } }) },
    from(table) {
      reads.push(table);
      return {
        select() { return this; },
        eq(field, value) { assert.deepEqual([field, value], ["user_id", owner]); return this; },
        order: async () => ({ data: table === "kakao_topics" ? topics : groups }),
      };
    },
  };
  const clientAuth = {
    getUser: () => pendingUser ?? Promise.resolve({ data: { user: { id: owner } } }),
    onAuthStateChange(listener) {
      authChange = listener;
      return { data: { subscription: { unsubscribe() { authChange = undefined; } } } };
    },
  };
  const stubs = {
    "next/link": (props) => React.createElement("a", props),
    "next/navigation": { useRouter: () => ({ push: (destination) => navigations.push(destination) }) },
    "next/server": { NextResponse: Response },
    "@/lib/supabase/client": { createClient: () => ({ auth: clientAuth }) },
    "@/lib/supabase/server": { createClient: async () => db },
    "@/lib/supabase/admin": { createAdminClient: () => ({}) },
    "@/lib/access": {
      requireProgramAccess: async () => ({ id: owner }),
      checkProgramAccessApi: async () => programAllowed
        ? { allowed: true, user: { id: serverOwner } } : { allowed: false, status: 403, error: "이용 불가" },
    },
    "@/lib/schedulerMember/memberScheduler": { memberSchedulerState: async () => ({}) },
    "@/components/topics/TopicForm": { TopicForm: () => null },
    "@/components/topics/SchedulePublishingControl": { SchedulePublishingControl: () => null },
    "@/lib/actions/topics": {
      generateReportAction: async (_, form) => {
        submissions.push(Object.fromEntries(form));
        return outcome;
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
      const base = id.startsWith("@/") ? "src/" + id.slice(2) : id.startsWith(".") ? path.posix.join(path.posix.dirname(file), id) : null;
      if (base) return load(fs.existsSync(path.join(app, base + ".ts")) ? base + ".ts" : base + ".tsx");
      return require(id);
    }, entry, entry.exports, async (url, options) => {
      requests.push({ url, options });
      if (url === "/api/perplexity/models") return Response.json({ models: [selection.model] });
      assert.equal(url, "/api/topics/snapshot");
      return pendingSnapshot ?? load("src/app/api/topics/snapshot/route.ts").GET(new Request("https://kakao.example.invalid" + url, { headers: options.headers }));
    });
    cache.set(file, entry.exports);
    return entry.exports;
  }
  const { default: TopicsPage } = load("src/app/(dashboard)/topics/page.tsx");
  const { PerplexityPreference } = load("src/components/settings/PerplexityPreference.tsx");
  const { perplexitySettingKey } = load("src/lib/perplexitySetting.ts");
  const draftKey = "kakao.perplexityTopic." + owner;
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
    pendingUser = undefined;
    pendingSnapshot = undefined;
    serverOwner = owner;
    programAllowed = true;
  });
  const open = async (page) => {
    const content = page ?? await TopicsPage();
    root = createRoot(host);
    await act(async () => { root.render(content); });
  };
  const hide = () => {
    assert.doesNotMatch(host.textContent, /합성 주제|합성 키워드|합성 그룹|지금 리포트 생성/);
    assert.equal(host.querySelector("#topic-private-topic"), null);
  };
  const switchAccount = () => act(async () => { authChange("SIGNED_IN", { user: { id: "member-b" } }); });
  const card = () => host.querySelector("#topic-private-topic");
  const button = (label, within = card()) => [...within.querySelectorAll("button")].find((element) => element.textContent === label);
  const generate = () => button("✨ 지금 리포트 생성");
  const clickSettings = (label) => act(async () => {
    const link = [...card().querySelectorAll('a[href="/settings#perplexity-settings"]')].find((element) => element.textContent === label);
    assert.ok(link);
    link.click();
  });

  await t.test("initial server JSX and pending hydration contain no topic, keyword or group marker and no private read", async () => {
    const content = await TopicsPage();
    assert.doesNotMatch(JSON.stringify(content), /합성 주제|합성 키워드|합성 그룹|private-topic|private-group/);
    assert.deepEqual(reads, []);
    const user = deferred();
    pendingUser = user.promise;
    host.innerHTML = renderToString(content);
    hide();
    const errors = [];
    await act(async () => { root = hydrateRoot(host, content, { onRecoverableError: (error) => errors.push(error) }); });
    assert.deepEqual(errors, []);
    hide();
    assert.deepEqual(requests, []);
    assert.deepEqual(reads, []);
    await act(async () => { user.resolve({ data: { user: { id: owner } } }); });
    assert.match(host.textContent, /합성 주제 비공개.*합성 키워드 비공개/);
    assert.equal(requests.length, 1);
    assert.equal(requests[0].options.cache, "no-store");
    assert.deepEqual(requests[0].options.headers, { "x-expected-member": owner });
    assert.deepEqual(reads, ["kakao_topics", "kakao_broadcast_groups"]);
  });

  await t.test("snapshot server denies missing or mismatched expected member before reads and never caches data", async () => {
    const { GET } = load("src/app/api/topics/snapshot/route.ts");
    const request = (member) => new Request("https://kakao.example.invalid/api/topics/snapshot", { headers: member ? { "x-expected-member": member } : undefined });
    const before = reads.length;
    assert.equal((await GET(request())).status, 409);
    assert.equal((await GET(request("member-b"))).status, 409);
    serverOwner = null;
    assert.equal((await GET(request(owner))).status, 401);
    serverOwner = owner;
    programAllowed = false;
    assert.equal((await GET(request(owner))).status, 403);
    assert.equal(reads.length, before);
    programAllowed = true;
    const authorized = await GET(request(owner));
    assert.equal(authorized.headers.get("cache-control"), "private, no-store");
    assert.deepEqual(await authorized.json(), { topics, groups });
  });

  await t.test("browser switch aborts the snapshot and discards a delayed private response", async () => {
    const remote = deferred();
    pendingSnapshot = remote.promise;
    window.sessionStorage.setItem(draftKey, JSON.stringify({ topicId: row.id, savedAt: Date.now() }));
    await open();
    hide();
    const { signal } = requests.at(-1).options;
    assert.equal(signal.aborted, false);
    await switchAccount();
    assert.equal(signal.aborted, true);
    await act(async () => { remote.resolve(Response.json({ topics, groups })); });
    hide();
    assert.match(host.textContent, /로그인한 계정이 바뀌었습니다/);
    assert.equal(window.sessionStorage.getItem(draftKey), null);
  });

  await t.test("both settings links restore the same member's topic once and never regenerate", async () => {
    window.localStorage.setItem(perplexitySettingKey(owner), JSON.stringify(selection));
    await open();
    await clickSettings("설정에서 변경");
    await close();
    await open();
    assert.equal(document.activeElement, card());
    assert.equal(window.sessionStorage.getItem(draftKey), null);
    assert.equal(submissions.length, 0);
    outcome = { code: "tier", error: "상위 등급이 필요합니다." };
    await act(async () => { generate().click(); });
    assert.deepEqual(submissions[0], {
      topicId: row.id, "x-expected-member": owner, perplexitySetting: JSON.stringify(selection),
    });
    await clickSettings("설정에서 Perplexity 확인하기");
    await close();
    await open();
    assert.equal(document.activeElement, card());
    assert.equal(submissions.length, 1);
    await close();
    await open();
    assert.notEqual(document.activeElement, card());
  });

  await t.test("ambiguous result blocks duplicate execution through same-tab navigation until reviewed", async () => {
    await open();
    const start = submissions.length;
    outcome = { code: "uncertain", error: "생성 또는 발송 결과 확인 필요" };
    await act(async () => {
      const submit = generate();
      submit.click();
      submit.click();
    });
    assert.equal(submissions.length, start + 1);
    assert.equal(generate().disabled, true);
    assert.ok(card().querySelector('a[href="/broadcast-log"]'));
    await close();
    await open();
    assert.equal(generate().disabled, true);
    assert.equal(submissions.length, start + 1);
    await act(async () => { button("내역을 확인했습니다").click(); });
    assert.equal(submissions.length, start + 1);
    outcome = { reportId: "test-report" };
    await act(async () => { generate().click(); });
    assert.deepEqual(navigations, ["/reports/test-report"]);
    assert.equal(submissions.length, start + 2);
  });

  await t.test("a late report response from the previous account never changes the route", async () => {
    await open();
    const remote = deferred();
    outcome = remote.promise;
    const before = navigations.length;
    await act(async () => { generate().click(); });
    await switchAccount();
    await act(async () => { remote.resolve({ reportId: "stale" }); });
    hide();
    assert.equal(navigations.length, before);
  });

  await t.test("settings list model tiers and both separate usage sources, then query only on click", async () => {
    const before = requests.length;
    const page = React.createElement(PerplexityPreference, { userId: owner });
    assert.equal(renderToString(page), "");
    await open(page);
    assert.equal(host.querySelector("select").value, "search_model");
    assert.deepEqual([...host.querySelectorAll("optgroup")].map(({ label }) => label), ["Tier 0", "Tier 1 이상"]);
    assert.match(host.textContent, /글 정리 모델과 Gemini 이미지 사용량/);
    assert.equal(requests.length, before);
    await act(async () => { button("내 키로 사용 가능 모델 확인", host).click(); });
    assert.deepEqual(requests.at(-1), {
      url: "/api/perplexity/models", options: { cache: "no-store", headers: { "x-expected-member": owner } },
    });
  });
});
