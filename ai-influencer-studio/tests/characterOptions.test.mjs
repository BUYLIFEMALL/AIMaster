// 텍스트 → 캐릭터 외형 옵션 자동 선택(2026-11-28, CC-SNS-01, 주인님 「입력한 텍스트를 기반으로 옵션값을 자동으로 선택」).
// 실제 AI 호출 0 — 회원 확인·키·글 모델을 가짜로 바꿔 끼운다. ★ 이 시험으로 알 수 없는 것: 실제 모델 응답의 품질·요금.
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

const src = new URL("../src/", import.meta.url).href;
const stub = (code) => `data:text/javascript,${encodeURIComponent(code)}`;
const stubs = {
  "@/lib/access": stub("export const checkProgramAccessApi = () => globalThis.optionsTest.access();"),
  "@/lib/textAccess": stub("export const resolveTextAccess = (id, model) => globalThis.optionsTest.text(id, model);"),
  "@/lib/textClient": stub("export const textClient = (key, choice) => ({ models: { generateContent: (req) => globalThis.optionsTest.generate(key, choice, req) } });"),
};
register(stub(`
const src = ${JSON.stringify(src)};
const stubs = ${JSON.stringify(stubs)};
export async function resolve(spec, context, next) {
  if (stubs[spec]) return { url: stubs[spec], shortCircuit: true };
  if (spec === "next/server") return next("next/server.js", context);
  if (spec.startsWith("@/")) return next(src + spec.slice(2) + ".ts", context);
  try { return await next(spec, context); }
  catch (error) { if (spec.startsWith(".") && !/\\.[a-z]+$/.test(spec)) return next(spec + ".ts", context); throw error; }
}`));

const { OPTION_FIELDS, checkOptionsInput, optionsRequest, readPickedOptions } = await import("../src/lib/characterOptions.ts");
const { GENDERS, AGES, HAIR_STYLES, SKIN_TEXTURES } = await import("../src/data/influencer-options.ts");
const { POST } = await import("../src/app/api/character-options/route.ts");

const picked = { gender: GENDERS[0].id, age: AGES[1].id, hairStyle: HAIR_STYLES[2].id, skin: [SKIN_TEXTURES[0].id] };
const reply = (value) => JSON.stringify({ gender: "", ethnicity: "", age: "", hairStyle: "", faceStyle: "", expression: "", pose: "", skin: [], ...value });

function server({ allowed = true, key = true, text = reply(picked), stop, throwError } = {}) {
  const calls = [];
  globalThis.optionsTest = {
    access: async () => allowed ? { allowed: true, user: { id: "member" } } : { allowed: false, status: 401, error: "로그인이 필요합니다." },
    text: async (id, model) => { calls.push({ id, model }); return key ? { ok: true, apiKey: "member-text-key", choice: { id: model, provider: "anthropic" } } : { ok: false, status: 400, error: "Claude API 키를 등록해 주세요.", needApiKey: true }; },
    generate: async (apiKey, choice, req) => { calls.push({ apiKey, choice, req }); if (throwError) throw throwError; return { text, stop }; },
  };
  return calls;
}
const post = (body) => POST(new Request("http://local/api/character-options", { method: "POST", body: JSON.stringify(body) }));

test("입력: 스타일 문장 필수, 길이 상한", () => {
  assert.equal(checkOptionsInput({ description: "20대 웨이브 단발 여자" }).ok, true);
  for (const bad of [null, {}, { description: " " }, { description: 3 }, { description: "가".repeat(601) }, ["x"]]) assert.equal(checkOptionsInput(bad).ok, false, JSON.stringify(bad));
});

test("요청: 칸마다 목록 id 또는 빈 값만, 피부는 목록 id 최대 4개, 문장 포함", () => {
  const r = optionsRequest("20대 웨이브 단발", "claude-sonnet-5-5");
  const props = r.output_config.format.schema.properties;
  assert.deepEqual(Object.keys(props).sort(), [...OPTION_FIELDS.map(([k]) => k), "skin"].sort());
  for (const [key, , options] of OPTION_FIELDS) assert.deepEqual(props[key].enum, ["", ...options.map((o) => o.id)], key);
  assert.deepEqual(props.skin.items.enum, SKIN_TEXTURES.map((o) => o.id));
  assert.equal(props.skin.maxItems, 4);
  assert.equal(r.output_config.format.schema.additionalProperties, false);
  assert.match(r.messages[0].content, /<request>20대 웨이브 단발<\/request>$/);
  assert.match(r.system, /do not guess/);
});

test("답 읽기: 목록 id만 남기고, 빈 값·목록 밖·형식 오류는 버린다", () => {
  assert.deepEqual(readPickedOptions(reply(picked)), picked);
  const mixed = readPickedOptions(reply({ gender: "robot", age: AGES[0].id, pose: 5, skin: [SKIN_TEXTURES[1].id, SKIN_TEXTURES[1].id, "nope", 7] }));
  assert.deepEqual(mixed, { age: AGES[0].id, skin: [SKIN_TEXTURES[1].id] });
  for (const bad of ["", "not json", "[]", "null", reply({}), JSON.stringify({ gender: "robot" })]) assert.equal(readPickedOptions(bad), null, bad);
});

test("경로: 회원 본인 글 모델 키로 한 번 불러 고른 옵션만 돌려준다", async () => {
  const calls = server();
  const res = await post({ description: "  20대 웨이브 단발 여자  ", userId: "other", apiKey: "other" });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { look: picked });
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0], { id: "member", model: "claude-sonnet-5-5" });
  assert.equal(calls[1].apiKey, "member-text-key");
  assert.match(calls[1].req.contents, /<request>20대 웨이브 단발 여자<\/request>$/);
  assert.equal(calls[1].req.config.responseMimeType, "application/json");
});

test("경로: 권한·입력·키 없음은 AI 호출 0, 못 고르거나 거절·오류는 실패로 안내", async () => {
  const denied = server({ allowed: false });
  assert.equal((await post({ description: "단발" })).status, 401);
  assert.deepEqual(denied, []);

  const empty = server();
  assert.equal((await post({ description: "  " })).status, 400);
  assert.deepEqual(empty, []);

  const noKey = server({ key: false });
  const res = await post({ description: "단발" });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).needApiKey, true);
  assert.equal(noKey.length, 1, "키 확인만 하고 AI 호출 0");

  const nothing = server({ text: reply({}) });
  assert.equal((await post({ description: "아무거나" })).status, 422);
  assert.equal(nothing.length, 2);

  server({ text: reply(picked), stop: "refusal" });
  assert.equal((await post({ description: "단발" })).status, 502);

  server({ throwError: Object.assign(new Error("synthetic-private-diagnostic"), { status: 500 }) });
  const failed = await post({ description: "단발" });
  assert.ok(failed.status >= 400);
  assert.doesNotMatch(JSON.stringify(await failed.json()), /synthetic-private-diagnostic/);
});
