import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const sentinel = "PRIVATE_RESPONSE_FIXTURE_42";
const topic = "테스트 주제";
const userId = "test-member";
const perplexityUrl = "https://api.perplexity.ai/chat/completions";
const openaiUrl = "https://api.openai.com/v1/chat/completions";

// 실제 서버 액션과 수집 모듈을 실행한다. 아래 모의 경계 밖의 요청은 허용하지 않는다.
function loadModule(path, dependencies, fetch, console) {
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const testModule = { exports: {} };
  const load = (id) => {
    assert.ok(Object.hasOwn(dependencies, id), `모의로 등록하지 않은 모듈: ${id}`);
    return dependencies[id];
  };
  new Function("require", "module", "exports", "fetch", "console", outputText)(
    load, testModule, testModule.exports, fetch, console,
  );
  return testModule.exports;
}

function completion(content) {
  return Response.json({ choices: [{ message: { content } }] });
}

const firstCandidate = { title: "첫 주제", content: "대본 첫 문장" };
function openaiCompletion(candidates = [firstCandidate]) {
  return completion(JSON.stringify({ candidates }));
}

function fixture({
  keys = { perplexity: "fixture-perplexity", openai: "fixture-openai" },
  sonar = () => completion(" 검색 결과 "),
  openai = () => openaiCompletion(),
  accessError,
  keyError,
  save = async () => ({ error: null }),
} = {}) {
  const calls = [];
  const requests = [];
  const rows = [];
  const logs = [];
  const log = (...args) => logs.push(args.map(String).join(" "));
  const consoleMock = { log, info: log, warn: log, error: log, debug: log };
  const redirect = new Error("fixture redirect");
  const sharedErrors = loadModule("../src/lib/perplexityErrors.ts", {}, undefined, consoleMock);
  const expectedMember = loadModule("../src/lib/expectedMember.ts", {}, undefined, consoleMock);
  const collector = loadModule("../src/lib/ai/collector.ts", {
    "server-only": {},
    cheerio: {},
    "@/lib/perplexityErrors": sharedErrors,
  }, async (url, options) => {
    assert.ok([perplexityUrl, openaiUrl].includes(url));
    calls.push(url === perplexityUrl ? "sonar" : "openai");
    requests.push({ url, ...options, body: JSON.parse(options.body) });
    return url === perplexityUrl ? sonar() : openai();
  }, consoleMock);
  const supabase = {
    from(table) {
      assert.equal(table, "shorts_candidates");
      return {
        async insert(batch) {
          calls.push("insert");
          rows.push(...batch);
          return save();
        },
      };
    },
  };
  const { collectFromPerplexityAction } = loadModule("../src/lib/actions/candidates.ts", {
    "next/cache": { revalidatePath: (path) => calls.push(path) },
    "next/navigation": { unstable_rethrow: (error) => { if (error === redirect) throw error; } },
    "@/lib/access": {
      async requireProgramAccess() {
        calls.push("access");
        if (accessError === "redirect") throw redirect;
        if (accessError) throw accessError;
        return { id: userId };
      },
    },
    "@/lib/supabase/server": { createClient: async () => { calls.push("client"); return supabase; } },
    "@/lib/apiKeys": {
      async resolveApiKey(client, member, provider) {
        assert.equal(client, supabase);
        assert.equal(member, userId);
        calls.push(`key:${provider}`);
        if (keyError) throw keyError;
        return keys[provider] ?? null;
      },
    },
    "@/lib/ai/collector": collector,
    "@/lib/expectedMember": expectedMember,
    "@/lib/perplexityErrors": sharedErrors,
  }, undefined, consoleMock);
  return {
    calls, requests, rows, logs, redirect, collector,
    collect(value = topic, member = userId) {
      const form = new FormData();
      form.set("topic", value);
      if (member !== null) form.set(expectedMember.EXPECTED_MEMBER_HEADER, member);
      return collectFromPerplexityAction({}, form);
    },
  };
}

function assertSafeFailure(state, app, message) {
  assert.match(state.error ?? "", message);
  assert.equal(state.success, undefined);
  assert.ok(!JSON.stringify([state, app.logs]).includes(sentinel));
}

const keyCalls = ["access", "client", "key:perplexity", "key:openai"];

test("과거 폼의 누락·파일 입력·다른 계정은 두 키 조회 전에 거절한다", async () => {
  for (const member of [null, new File(["fixture"], "member.txt"), "other-test-member"]) {
    const app = fixture();
    const result = await app.collect(topic, member);
    assert.equal(result.code, "member_mismatch");
    assert.deepEqual(app.calls, ["access"]);
  }
});

test("두 키 중 하나라도 없으면 유료 호출이나 저장 전에 멈춘다", async () => {
  for (const [keys, message] of [
    [{ openai: "fixture-openai" }, /Perplexity API 키/],
    [{ perplexity: "fixture-perplexity" }, /OpenAI API 키/],
    [{ perplexity: "fixture-perplexity", openai: "  " }, /OpenAI API 키/],
    [{}, /Perplexity API 키/],
  ]) {
    const app = fixture({ keys });
    assertSafeFailure(await app.collect(), app, message);
    assert.deepEqual(app.calls, keyCalls);
  }
});

test("이용 권한 리다이렉트와 빈 주제에서는 키나 외부 서비스를 읽지 않는다", async () => {
  const denied = fixture({ accessError: "redirect" });
  await assert.rejects(denied.collect(), (error) => error === denied.redirect);
  assert.deepEqual(denied.calls, ["access"]);
  const empty = fixture();
  assertSafeFailure(await empty.collect("  "), empty, /주제를 입력/);
  assert.deepEqual(empty.calls, ["access"]);
});

test("Sonar 오류를 원문 없이 분류하고 다음 호출과 저장을 막는다", async () => {
  for (const [status, body, message] of [
    [401, sentinel, /키 인증.*401/],
    [402, sentinel, /잔액.*402/],
    [402, `requires usage tier 2 or higher; ${sentinel}`, /필요 Tier 2/],
    [403, sentinel, /허용하지 않았습니다\(403\)/],
    [429, sentinel, /호출 한도.*429/],
    [503, sentinel, /검색이 실패했습니다\(503\)/],
  ]) {
    const app = fixture({ sonar: () => new Response(body, { status }) });
    assertSafeFailure(await app.collect(), app, message);
    assert.deepEqual(app.calls, [...keyCalls, "sonar"]);
  }
});

test("Sonar 빈 응답·형식 오류·네트워크 예외는 안전한 검색 오류를 반환한다", async () => {
  for (const sonar of [
    () => completion(" "),
    () => completion({ detail: sentinel }),
    () => new Response(sentinel),
    () => { throw new Error(sentinel); },
  ]) {
    const app = fixture({ sonar });
    assertSafeFailure(await app.collect(), app, /Perplexity 검색 결과/);
    assert.deepEqual(app.calls, [...keyCalls, "sonar"]);
  }
});

test("OpenAI 응답 원문·빈/깨진 결과·네트워크 예외는 안전하게 처리하고 저장하지 않는다", async () => {
  for (const openai of [
    () => new Response(sentinel, { status: 503 }),
    () => completion(" "),
    () => completion(sentinel),
    () => openaiCompletion([]),
    () => openaiCompletion([{ title: { detail: sentinel }, content: "초안" }]),
    () => openaiCompletion([{ ...firstCandidate, keywords: sentinel }]),
    () => { throw new Error(sentinel); },
  ]) {
    const app = fixture({ openai });
    assertSafeFailure(await app.collect(), app, /쇼츠 주제 후보/);
    assert.deepEqual(app.calls, [...keyCalls, "sonar", "openai"]);
  }
});

test("인증·키 조회·저장 오류에서 내부 원문을 노출하거나 다시 호출하지 않는다", async () => {
  for (const [options, message, calls] of [
    [{ accessError: new Error(sentinel) }, /이용 권한/, ["access"]],
    [{ keyError: new Error(sentinel) }, /API 키/, keyCalls.slice(0, 3)],
    [{ save: async () => ({ error: { message: sentinel } }) }, /저장/, [...keyCalls, "sonar", "openai", "insert"]],
    [{ save: async () => { throw new Error(sentinel); } }, /저장/, [...keyCalls, "sonar", "openai", "insert"]],
  ]) {
    const app = fixture(options);
    assertSafeFailure(await app.collect(), app, message);
    assert.deepEqual(app.calls, calls);
  }
});

test("정상 요청의 두 모델·프롬프트·회원별 최대 다섯 후보 저장을 보존한다", async () => {
  const candidates = [
    { title: "", content: "제목 없음" },
    ...Array.from({ length: 6 }, (_, index) => ({
      title: `주제 ${index}`,
      content: `초안 ${index}`,
      ...(index === 0 ? { hook: "훅", keywords: ["키워드"] } : {}),
    })),
  ];
  const app = fixture({ openai: () => openaiCompletion(candidates) });
  assert.deepEqual(await app.collect(` ${topic} `), { success: true, count: 5 });
  assert.deepEqual(app.calls, [...keyCalls, "sonar", "openai", "insert", "/candidates"]);
  const [sonarRequest, openaiRequest] = app.requests;
  assert.equal(sonarRequest.headers.Authorization, "Bearer fixture-perplexity");
  assert.equal(openaiRequest.headers.Authorization, "Bearer fixture-openai");
  assert.equal(sonarRequest.body.model, "sonar-pro");
  assert.equal(sonarRequest.body.temperature, 0.3);
  assert.match(sonarRequest.body.messages[0].content, /최근 72시간 이내 한국어권/);
  assert.equal(sonarRequest.body.messages[1].content, `주제: ${topic}`);
  assert.equal(openaiRequest.body.model, "gpt-4o-mini");
  assert.deepEqual(openaiRequest.body.response_format, { type: "json_object" });
  assert.match(openaiRequest.body.messages[1].content, /최대 5개.*\n\n검색 결과/s);
  assert.deepEqual(app.rows, candidates.slice(1, 6).map((candidate, index) => ({
    user_id: userId,
    source_type: "perplexity",
    source_input: topic,
    title: candidate.title,
    content: candidate.content,
    hook: candidate.hook ?? null,
    keywords: candidate.keywords ?? [],
    created_at: new Date(Date.parse(app.rows[0].created_at) - index).toISOString(),
  })));
  assert.deepEqual(app.logs, []);
});

test("HTTP/RSS가 사용하는 구조화 함수의 기존 결과를 보존한다", async () => {
  const app = fixture();
  const result = await app.collector.structureCandidates({
    rawText: "기사 본문",
    maxItems: 1,
    apiKey: "fixture-openai",
  });
  assert.deepEqual(result, [firstCandidate]);
  assert.deepEqual(app.calls, ["openai"]);
  assert.match(app.requests[0].body.messages[1].content, /최대 1개.*\n\n기사 본문/s);
});
