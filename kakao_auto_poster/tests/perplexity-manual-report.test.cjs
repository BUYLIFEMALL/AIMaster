/* eslint-disable @typescript-eslint/no-require-imports -- Isolated TypeScript fixtures use a CommonJS loader. */
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { test } = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const app = path.resolve(__dirname, "..");
const owner = "member-a";
const selectedModel = "openai/gpt-5.4-mini";
const channels = ["kakao", "telegram", "email"];
const topic = {
  id: "topic-a", topic_name: "전기차 정책", keywords: ["보조금", "충전소"], lookback_days: 14, notify_channels: channels,
  active_hour_start: null, active_hour_end: null,
};
const reply = (content) => Response.json({ choices: [{ message: { content } }] });

function fixture({ now = "2026-11-25T15:00:00Z", member = owner, hasAccess = true, missingKey, fail, provider, due = false } = {}) {
  const events = [];
  const requests = [];
  const structuredInputs = [];
  const writes = [];
  const claims = [];
  let accessChecks = 0;
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return new Date(now).getTime(); }
  }
  const db = {
    auth: { getUser: async () => ({ data: { user: member ? { id: member } : null } }) },
    from(name) {
      const filters = {};
      let selected;
      let change;
      return {
        select(value) { selected = value; return this; },
        eq(field, value) { filters[field] = value; return this; },
        is(field, value) { filters[field] = value; return this; },
        in() { return this; },
        update(value) { assert.equal(name, "kakao_topics"); change = value; return this; },
        insert(value) {
          assert.equal(name, "kakao_reports");
          events.push("save");
          writes.push(value);
          return this;
        },
        async single() {
          assert.equal(name, "kakao_reports");
          assert.equal(selected, "id, title, summary");
          if (fail === "save") return { error: { message: "FIXTURE_RAW_SAVE" } };
          return { data: { id: "report-a", title: "시험 제목", summary: "시험 요약" } };
        },
        async maybeSingle() {
          if (change) { claims.push({ change, filters }); return { data: { id: topic.id } }; }
          events.push("topic:" + filters.user_id);
          return { data: filters.id === topic.id && filters.user_id === owner ? topic : null };
        },
        then(resolve) {
          if (change) { claims.push({ change, filters }); return resolve({}); }
          if (name === "profiles") return resolve({ data: [{ id: owner, is_admin: true }] });
          assert.equal(name, "kakao_topics");
          assert.equal(filters.schedule_enabled, true);
          return resolve({ data: due ? [{ ...topic, user_id: owner, interval_minutes: 60, last_run_at: null }] : [] });
        },
      };
    },
  };
  const event = (name) => async (...args) => {
    events.push(name);
    assert.equal(args[1], owner);
    if (fail === name) throw new Error("FIXTURE_RAW_" + name);
  };
  const stubs = {
    "server-only": {},
    "next/cache": { revalidatePath: (route) => events.push("refresh:" + route) },
    "next/navigation": { redirect: (route) => { throw new Error("redirect:" + route); } },
    "next/server": { NextResponse: Response },
    "@/lib/access": {
      requireProgramAccess: async () => { accessChecks++; assert.ok(member && hasAccess); return { id: member }; },
      checkProgramAccessApi: async () => { accessChecks++; return hasAccess && member
        ? { allowed: true, user: { id: member } } : { allowed: false, status: member ? 403 : 401, error: "이용 불가" }; },
    },
    "@/lib/supabase/server": { createClient: async () => db },
    "@/lib/supabase/admin": { createAdminClient: () => db },
    "@/lib/apiKeys": { resolveApiKey: async (_, id, provider) => {
      assert.equal(id, owner);
      events.push("key:" + provider);
      return provider === missingKey ? null : "FIXTURE_KEY_" + provider;
    } },
    "@/lib/validation": {},
    "@/lib/schedulerMember/memberScheduler": {},
    "@/lib/programAccess": { checkProgramAccess: async () => ({ allowed: true }) },
    "@/lib/kakao/account": { resolveKakaoAppCredentials: event("kakao-credentials") },
    "@/lib/kakaoSend": { sendReportToKakaoCore: event("kakao") },
    "@/lib/telegramReview": { requestTelegramReviewForReport: event("telegram") },
    "@/lib/emailNotify": { notifyReportByEmail: event("email") },
    "@/lib/ai/reportImage": { generateAndUploadReportImage: async (_, id, key) => {
      assert.equal(id, owner);
      assert.equal(key, "FIXTURE_KEY_gemini");
      events.push("image");
      if (fail === "image") return null;
      return "https://example.invalid/image";
    } },
  };
  const cache = new Map();
  function load(file) {
    if (cache.has(file)) return cache.get(file);
    const code = ts.transpileModule(fs.readFileSync(path.join(app, file), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    }).outputText;
    const entry = { exports: {} };
    new Function("require", "module", "exports", "fetch", "Date", "console", code)((id) => {
      if (id in stubs) return stubs[id];
      if (id === "./textLlm") return { generateTextJson: async (params) => {
        events.push("structure:" + params.model);
        structuredInputs.push(params.user);
        if (fail === "structure") throw new Error("FIXTURE_RAW_STRUCTURE");
        return { title: "시험 제목", summary: "시험 요약", content: params.user.includes("합성 출처") ? "근거 본문" : "시험 본문" };
      } };
      if (id.startsWith("@/")) return load("src/" + id.slice(2) + ".ts");
      if (id.startsWith(".")) return load(path.posix.join(path.posix.dirname(file), id + ".ts"));
      return require(id);
    }, entry, entry.exports, async (url, options) => {
      const pathname = new URL(url).pathname;
      events.push(pathname);
      requests.push({ pathname, options });
      return provider ? provider(pathname) : reply("합성 출처 https://example.invalid/test");
    }, Clock, { error() {}, warn() {} });
    cache.set(file, entry.exports);
    return entry.exports;
  }
  return {
    events, requests, structuredInputs, writes, claims,
    get accessChecks() { return accessChecks; },
    collect(expectedMember, raw) {
      const form = new FormData();
      form.set("topicId", topic.id);
      form.set("lookbackDays", "1");
      form.set("notifyChannels", "email");
      if (expectedMember) form.set("x-expected-member", expectedMember);
      if (raw !== undefined) form.set("perplexitySetting", raw);
      return load("src/lib/actions/topics.ts").generateReportAction({}, form);
    },
    dispatch: () => load("src/lib/schedulerMember/dispatch.ts").dispatchDueTopics(),
    generate: (via, overrides = {}, selection) => load("src/lib/reportEngine.ts").generateReportForTopic(db, owner, { ...topic, ...overrides }, via, selection),
    models: (expected) => load("src/app/api/perplexity/models/route.ts").GET(new Request("https://kakao.example.invalid/api/perplexity/models", {
      headers: expected ? { "x-expected-member": expected } : undefined,
    })),
  };
}

test("the action rejects missing member and malformed settings ahead of topic, keys or effects", async () => {
  const run = fixture();
  assert.equal((await run.collect("member-b")).code, "member_mismatch");
  assert.equal((await run.collect()).code, "member_mismatch");
  assert.equal((await run.collect(owner, "[")).code, "setting");
  assert.equal((await run.collect(owner, JSON.stringify({ mode: "search_model", model: "sonar-pro" }))).code, "setting");
  assert.deepEqual(run.events, []);
  assert.equal(run.accessChecks, 4);
  const other = fixture({ member: "member-b" });
  assert.match((await other.collect("member-b")).error, /주제를 찾을 수 없습니다/);
  assert.deepEqual(other.events, ["topic:member-b"]);
});

test("manual default and actual scheduler dispatch preserve the Sonar bytes and existing generation order", async () => {
  for (const via of ["manual", "scheduled"]) {
    const run = fixture({ due: true });
    if (via === "manual") {
      assert.deepEqual(await run.collect(owner), { reportId: "report-a" });
    } else {
      const result = await run.dispatch();
      assert.equal(result.generated, 1);
      assert.equal(result.failed, 0);
      assert.deepEqual(run.claims, [{
        change: { last_run_at: "2026-11-25T15:00:00.000Z" }, filters: { id: topic.id, last_run_at: null },
      }]);
    }
    assert.equal(run.requests.length, 1);
    const [request] = run.requests;
    assert.equal(request.pathname, "/chat/completions");
    assert.equal(request.options.headers.Authorization, "Bearer FIXTURE_KEY_perplexity");
    // Computed through the baseline collector at 2d7e36a3c with the same topic and clock.
    assert.equal(createHash("sha256").update(request.options.body).digest("hex"),
      "2ce28f6e4ad607d534fe5c2cdbfcaf815e1566c75ed6110619bed290c67ab5e8");
    assert.deepEqual(run.events, [
      ...(via === "manual" ? ["topic:member-a"] : []),
      "key:perplexity", "key:openai", "/chat/completions", "structure:gpt-6.1-terra",
      "key:gemini", "image", "save", "kakao-credentials", "kakao", "telegram",
      via === "manual" ? "refresh:/reports" : "email",
    ]);
    assert.deepEqual(run.writes, [{
      user_id: owner, topic_id: topic.id, title: "시험 제목", summary: "시험 요약",
      content: '<img src="https://example.invalid/image" alt="시험 제목" /><p>근거 본문</p>',
      generated_via: via,
    }]);
  }
});

test("Search posts exact KST publication windows and forwards only in-range dated sources", async () => {
  for (const [days, after, first] of [
    [3, "11/23/2026", "2026-11-24"], [7, "11/19/2026", "2026-11-20"],
    [14, "11/12/2026", "2026-11-13"], [30, "10/27/2026", "2026-10-28"], [90, "08/28/2026", "2026-08-29"],
  ]) {
    const run = fixture({ provider: () => Response.json({ results: [
      { title: "합성 출처 시작일", url: "https://example.invalid/start", date: first },
      { title: "합성 출처 오늘", url: "https://example.invalid/today", date: "2026-11-26" },
      { title: "미래 결과", url: "https://example.invalid/future", date: "2026-11-27" },
      { title: "오래된 결과", url: "https://example.invalid/old", date: "2026-08-01" },
      { title: "날짜 없는 결과", url: "https://example.invalid/unknown" },
    ] }) });
    assert.deepEqual(await run.generate("manual", { lookback_days: days, text_model: "claude-sonnet-5-5" }, { ok: true, mode: "search" }), { reportId: "report-a" });
    const [request] = run.requests;
    assert.equal(run.requests.length, 1);
    assert.equal(request.pathname, "/search");
    const body = JSON.parse(request.options.body);
    assert.equal(body.search_after_date_filter, after);
    assert.equal(body.search_before_date_filter, "11/27/2026");
    assert.equal(body.search_recency_filter, undefined);
    assert.match(body.query, /2026년 11월 26일.*\n주제: 전기차 정책\n관련 키워드: 보조금, 충전소/);
    assert.ok(run.events.includes("structure:claude-sonnet-5-5"));
  }
  const beforeMidnight = fixture({
    now: "2026-11-25T14:59:59.999Z",
    provider: () => Response.json({ results: [{ title: "합성 출처", url: "https://example.invalid/today", date: "2026-11-25" }] }),
  });
  await beforeMidnight.generate("manual", { lookback_days: 3 }, { ok: true, mode: "search" });
  const body = JSON.parse(beforeMidnight.requests[0].options.body);
  assert.equal(body.search_after_date_filter, "11/22/2026");
  assert.equal(body.search_before_date_filter, "11/26/2026");
});

test("Search plus selected model forwards dated sources, keeps the saved report model and uses no fallback", async () => {
  const run = fixture({ provider: (pathname) => pathname === "/search"
    ? Response.json({ results: [
      { title: "합성 출처", url: "https://example.invalid/good", date: "2026-11-13", snippet: "자료" },
      { title: "범위 밖", url: "https://example.invalid/old", date: "2026-11-12" },
      { title: "미래", url: "https://example.invalid/future", date: "2026-11-27" },
      { title: "날짜 없음", url: "https://example.invalid/unknown", last_updated: "2026-11-25" },
    ] })
    : reply("선택 모델의 합성 출처 정리") });
  const result = await run.collect(owner, JSON.stringify({ mode: "search_model", model: selectedModel }));
  assert.deepEqual(result, { reportId: "report-a" });
  assert.deepEqual(run.requests.map((entry) => entry.pathname), ["/search", "/orchestrator/v1/chat/completions"]);
  const body = JSON.parse(run.requests[1].options.body);
  assert.equal(body.model, selectedModel);
  assert.match(body.messages[1].content, /https:\/\/example.invalid\/good/);
  assert.doesNotMatch(body.messages[1].content, /example.invalid\/(old|future|unknown)/);
  assert.ok(run.events.includes("structure:gpt-6.1-terra"));
  assert.deepEqual(run.events.slice(-5), ["save", "kakao-credentials", "kakao", "telegram", "refresh:/reports"]);
});

function datedSearchResults(dates) {
  return Response.json({ results: dates.map((date) => ({
    title: "합성 출처 " + date, url: "https://example.invalid/dated/" + date, date,
  })) });
}

test("manual Search modes keep real calendar dates at both KST endpoints, including leap day", async () => {
  for (const mode of ["search", "search_model"]) {
    for (const [now, kept, excluded] of [
      ["2026-02-28T15:00:00Z", ["2026-02-16", "2026-03-01"], ["2026-02-15", "2026-02-29", "2026-02-30", "2026-03-02"]],
      ["2024-02-29T15:00:00Z", ["2024-02-17", "2024-02-29", "2024-03-01"], ["2024-02-16", "2024-02-30", "2024-03-02"]],
    ]) {
      const run = fixture({ now, provider: (endpoint) => endpoint === "/search"
        ? datedSearchResults([...kept, ...excluded])
        : reply("합성 출처 정리") });
      assert.deepEqual(await run.collect(owner, JSON.stringify({ mode, model: selectedModel })), { reportId: "report-a" });
      const forwarded = mode === "search_model"
        ? JSON.parse(run.requests[1].options.body).messages[1].content
        : run.structuredInputs[0];
      for (const date of kept) assert.ok(forwarded.includes("/dated/" + date), date + " should be included");
      for (const date of excluded) assert.ok(!forwarded.includes("/dated/" + date), date + " must be excluded");
    }
  }
});

test("manual Search modes stop before downstream AI, save and send when every publication date is invalid", async () => {
  for (const mode of ["search", "search_model"]) {
    const run = fixture({
      now: "2026-02-28T15:00:00Z",
      provider: (endpoint) => endpoint === "/search"
        ? datedSearchResults(["2026-02-29", "2026-02-30", "2026-02-15"])
        : reply("더 진행되어선 안 되는 응답"),
    });
    const result = await run.collect(owner, JSON.stringify({ mode, model: selectedModel }));
    assert.equal(result.code, "upstream");
    assert.match(result.error, /게재일/);
    assert.deepEqual(run.events, ["topic:member-a", "key:perplexity", "key:openai", "/search"]);
    assert.deepEqual(run.structuredInputs, []);
    assert.deepEqual(run.writes, []);
  }
});

test("safe Perplexity errors stop before content generation and leave no paid fallback", async () => {
  for (const [status, code, detail] of [
    [401, "auth", ""], [403, "forbidden", ""], [402, "balance", ""], [402, "tier", "requires usage tier 2"], [429, "rate_limit", ""],
  ]) {
    const run = fixture({ provider: () => new Response(detail + " FIXTURE_RAW_PROVIDER", { status }) });
    const result = await run.collect(owner);
    assert.equal(result.code, code);
    assert.doesNotMatch(result.error, /FIXTURE_RAW/);
    assert.equal(run.requests.length, 1);
    assert.deepEqual(run.writes, []);
    assert.equal(run.events.some((event) => event.startsWith("structure:")), false);
  }
  const empty = fixture({ provider: () => Response.json({ results: [{ title: "날짜 미확인", url: "https://example.invalid/unknown" }] }) });
  assert.match((await empty.collect(owner, '{"mode":"search"}')).error, /게재일/);
  assert.equal(empty.requests.length, 1);
  assert.deepEqual(empty.writes, []);
  const ambiguous = fixture({ provider: (endpoint) => endpoint === "/search"
    ? Response.json({ results: [{ title: "합성 출처", url: "https://example.invalid/date", date: "2026-11-26" }] })
    : new Response("FIXTURE_RAW_ORCHESTRATOR", { status: 402 }) });
  const result = await ambiguous.collect(owner, JSON.stringify({ mode: "search_model", model: selectedModel }));
  assert.equal(result.code, "tier_or_balance");
  assert.doesNotMatch(result.error, /FIXTURE_RAW/);
  assert.equal(ambiguous.requests.length, 2);
  assert.deepEqual(ambiguous.writes, []);
});

test("manual uncertainty and scheduler rollback retain failure points and do not repeat side effects", async () => {
  for (const [fail, end, writes] of [
    ["structure", "structure:gpt-6.1-terra", 0], ["image", "image", 0],
    ["save", "save", 1], ["kakao", "kakao", 1], ["telegram", "telegram", 1],
  ]) {
    const manual = fixture({ fail });
    const result = await manual.collect(owner);
    assert.equal(result.code, "uncertain");
    assert.doesNotMatch(result.error, /FIXTURE_RAW/);
    assert.equal(manual.requests.length, 1);
    assert.equal(manual.events.at(-1), end);
    assert.equal(manual.writes.length, writes);
    const scheduled = fixture({ fail, due: true });
    const jobs = await scheduled.dispatch();
    assert.equal(jobs.failed, 1);
    assert.equal(scheduled.requests.length, 1);
    assert.equal(scheduled.events.at(-1), end);
    assert.equal(scheduled.writes.length, writes);
    assert.deepEqual(scheduled.claims.at(-1), {
      change: { last_run_at: null }, filters: { id: topic.id, last_run_at: "2026-11-25T15:00:00.000Z" },
    });
  }
  const missing = fixture({ missingKey: "perplexity" });
  assert.equal((await missing.collect(owner)).code, "no_key");
  assert.equal(missing.requests.length, 0);
  const emailFailure = fixture({ due: true, fail: "email" });
  assert.equal((await emailFailure.dispatch()).failed, 1);
  assert.deepEqual(emailFailure.events.slice(-3), ["kakao", "telegram", "email"]);
  assert.equal(emailFailure.writes.length, 1);
  assert.equal(emailFailure.claims.at(-1).change.last_run_at, null);
});

test("model listing verifies expected member and permission before reading the personal key", async () => {
  const run = fixture({ provider: () => Response.json({ data: [{ id: selectedModel }] }) });
  assert.equal((await run.models()).status, 409);
  assert.equal((await run.models("member-b")).status, 409);
  assert.equal(run.accessChecks, 0);
  assert.deepEqual(run.events, []);
  const denied = fixture({ hasAccess: false });
  assert.equal((await denied.models(owner)).status, 403);
  assert.deepEqual(denied.events, []);
  const response = await run.models(owner);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await response.json(), { models: [selectedModel] });
  assert.deepEqual(run.events, ["key:perplexity", "/orchestrator/v1/models"]);
});
