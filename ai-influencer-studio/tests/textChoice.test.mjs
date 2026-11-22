// 텍스트·분석 모델 선택 저장·적용 시험(모의) — 2026-11-23, CC-SNS-01, 주인님 「OpenAI / Claude / Gemini 를 최신 모델순으로 선택저장」·「박스를 치고 배경색을 다르게」.
// 실제 호출·저장소 0. ★ 이 시험으로 알 수 없는 것: 각 모델의 실제 응답·구조화 응답 지원.
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".")) return n(s + ".ts", c); throw e; }
}`));
const { TEXT_CHOICES, TEXT_CHOICE_PROVIDERS, findTextChoice, readTextChoice, resolveText, saveTextChoice } = await import("../src/lib/textChoice.ts");
const { TEXT_MODELS } = await import("../src/lib/textModels.ts");
const { textClient, toJsonSchema } = await import("../src/lib/textClient.ts");

const U = "11111111-1111-1111-1111-111111111111";
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

function fake({ listError = false, downloadError = false } = {}) {
  const files = new Map();
  return {
    files,
    bucket: {
      list: async (dir) => (listError ? { data: null, error: { message: "x" } } : { data: [...files.keys()].filter((p) => p.startsWith(`${dir}/`)).map((p) => ({ name: p.slice(dir.length + 1) })), error: null }),
      download: async (path) => (downloadError || !files.has(path) ? { data: null, error: { message: "x" } } : { data: new Blob([files.get(path)]), error: null }),
      upload: async (path, bytes) => { files.set(path, Buffer.from(bytes)); return { error: null }; },
    },
  };
}

test("세 회사, 최신 모델순: 새 모델이 앞, 예전 추천 9개도 모두 있다", () => {
  assert.deepEqual(TEXT_CHOICE_PROVIDERS, ["openai", "anthropic", "gemini"]);
  const first = (p) => TEXT_CHOICES.find((m) => m.provider === p).id;
  assert.equal(first("openai"), "gpt-6.2-astra");
  assert.equal(first("anthropic"), "claude-fable-5-2");
  assert.equal(first("gemini"), "gemini-4-carbon");
  for (const m of TEXT_MODELS) assert.ok(findTextChoice(m.id), m.id);
  assert.equal(new Set(TEXT_CHOICES.map((m) => m.id)).size, TEXT_CHOICES.length);
});

test("모델 번호는 모두 선택표에 있고 미리보기가 아니다", () => {
  const catalog = read("../docs/AI_MODEL_CATALOG.md");
  for (const m of TEXT_CHOICES) {
    assert.ok(catalog.includes(`\`${m.id}\``), m.id);
    assert.equal(/preview/.test(m.id), false);
  }
});

test("저장 → 다시 읽기, 남의 선택은 안 보인다, 목록 밖은 거절", async () => {
  const f = fake();
  assert.equal(await saveTextChoice(f.bucket, U, "없는-모델"), null);
  assert.equal(f.files.size, 0);
  assert.equal((await saveTextChoice(f.bucket, U, "gpt-6.2-sol")).provider, "openai");
  assert.equal((await readTextChoice(f.bucket, U)).id, "gpt-6.2-sol");
  assert.equal(await readTextChoice(f.bucket, "22222222-2222-2222-2222-222222222222"), null);
});

test("저장한 선택을 읽지 못하면 기본 회사로 바꿔 부르지 않는다", async () => {
  let keyReads = 0;
  for (const f of [fake({ listError: true }), fake({ downloadError: true })]) {
    f.files.set(`${U}/settings/text-model.json`, Buffer.from('{"model":"gpt-6.2-sol"}'));
    const r = await resolveText(f.bucket, U, "gemini-3.8-flash", async () => { keyReads++; return "k"; });
    assert.equal(r.ok, false); assert.equal(r.status, 502);
  }
  assert.equal(keyReads, 0);
});

test("고른 회사의 키만 읽고, 없으면 다른 회사 키로 대신하지 않는다", async () => {
  const f = fake();
  await saveTextChoice(f.bucket, U, "claude-opus-5-5");
  const asked = [];
  const r = await resolveText(f.bucket, U, "gemini-3.8-flash", async (p) => { asked.push(p); return null; });
  assert.deepEqual(asked, ["anthropic"]);
  assert.equal(r.needApiKey, true); assert.match(r.error, /Claude/);
});

test("고르지 않았으면 기능별 기본 모델", async () => {
  const r = await resolveText(fake().bucket, U, "claude-sonnet-5-5", async () => "k");
  assert.equal(r.choice.id, "claude-sonnet-5-5"); assert.equal(r.apiKey, "k");
});

const schema = { type: "ARRAY", items: { type: "OBJECT", properties: { name: { type: "STRING" }, n: { type: "INTEGER" } }, required: ["name"] } };

test("스키마 변환: 소문자, 모든 칸 필수, 추가 칸 금지", () => {
  const j = toJsonSchema(schema);
  assert.equal(j.type, "array"); assert.equal(j.items.additionalProperties, false);
  assert.deepEqual(j.items.required, ["name", "n"]); assert.equal(j.items.properties.n.type, "integer");
});

test("OpenAI: 고른 모델로 한 번, 구조화 응답, 온도 없음", async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", message: { content: '{"result":["가","나"]}' } }] }), { status: 200 });
  };
  const r = await textClient("KEY", { provider: "openai", id: "gpt-6.2-sol" }, { fetchImpl }).models.generateContent({ model: "무시", contents: "글", config: { responseSchema: { type: "ARRAY", items: { type: "STRING" } } } });
  assert.deepEqual(JSON.parse(r.text), ["가", "나"]);
  assert.equal(calls.length, 1);
  const body = JSON.parse(calls[0].init.body);
  assert.equal(body.model, "gpt-6.2-sol"); assert.equal(body.response_format.json_schema.strict, true);
  assert.equal("temperature" in body, false);
});

test("OpenAI 오류: 원문·키 없이 상태만, 다시 부르지 않는다", async () => {
  let n = 0;
  const fetchImpl = async () => { n++; return new Response('{"error":{"message":"KEY secret","code":"invalid_api_key"}}', { status: 401 }); };
  await assert.rejects(
    textClient("KEY", { provider: "openai", id: "gpt-6.2-sol" }, { fetchImpl }).models.generateContent({ model: "", contents: "글", config: { responseSchema: schema } }),
    (e) => e.status === 401 && !/KEY|secret/.test(e.message),
  );
  assert.equal(n, 1);
});

test("Claude: 고른 모델로 한 번, 거절이면 빈 글", async () => {
  const bodies = [];
  const createClaude = async (body) => {
    bodies.push(body);
    return bodies.length === 1 ? { stop_reason: "end_turn", content: [{ type: "text", text: '{"result":[]}' }] } : { stop_reason: "refusal", content: [] };
  };
  const ai = textClient("KEY", { provider: "anthropic", id: "claude-opus-5-5" }, { createClaude }).models;
  const args = { model: "무시", contents: "글", config: { systemInstruction: "규칙", responseSchema: schema } };
  assert.equal((await ai.generateContent(args)).text, "[]");
  assert.equal(bodies[0].model, "claude-opus-5-5"); assert.equal(bodies[0].system, "규칙");
  assert.deepEqual(await ai.generateContent(args), { text: "", stop: "refusal" });
});

test("연결: 네 글 기능 모두 선택을 따르고, 자동 재시도 0", () => {
  for (const r of ["generate-caption", "plan-day", "plan-variations", "prompt-ideas"]) assert.match(read(`src/app/api/${r}/route.ts`), /await resolveTextAccess\(/, r);
  assert.match(read("src/lib/textClient.ts"), /maxRetries: 0/);
  assert.equal(/process\.env/.test(read("src/lib/textClient.ts")), false);
});

test("화면: 텍스트 → 이미지 → 영상 → 포스팅 박스, 배경색 서로 다름", () => {
  const s = read("src/components/SettingsView.tsx");
  const at = ["text", "image", "video", "publish"].map((k) => s.indexOf(`data-platform-box="${k}"`));
  assert.ok(at.every((i) => i > 0));
  assert.deepEqual([...at].sort((a, b) => a - b), at);
  for (const c of ["bg-sky-500/10", "bg-pink-500/10", "bg-amber-500/10", "bg-emerald-500/10"]) assert.ok(s.includes(c), c);
});
