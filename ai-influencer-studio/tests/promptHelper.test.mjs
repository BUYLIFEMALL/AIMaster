// 프롬프트 템플릿·AI 만들기 시험(모의 호출) — 2026-11-23, CC-SNS-01, 주인님 「다양한 상황에 대응할수 있도록」·「주제나 키워드를 넣으면 자동으로」.
// 실제 AI 호출 0. ★ 이 시험으로 알 수 없는 것: 실제 Claude 응답의 품질·요금.
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".")) return n(s + ".ts", c); throw e; }
}`));
const { PROMPT_TEMPLATES, TEMPLATE_CATEGORIES } = await import("../src/data/promptTemplates.ts");
const { checkLibraryInput } = await import("../src/lib/library/model.ts");
const { IDEA_COUNT, IDEA_MODELS, checkIdeaInput, ideaModel, ideaRequest, makeIdeas } = await import("../src/lib/promptIdeas.ts");

const read = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
const five = Array.from({ length: 5 }, (_, i) => ({ name: `장면 ${i}`, note: `카페 창가에서 책을 읽는 장면 ${i}` }));
const answer = (ideas, stop = "end_turn") => ({ stop_reason: stop, content: [{ type: "thinking" }, { type: "text", text: JSON.stringify({ ideas }) }] });
const input = { topic: "겨울 카페", model: "claude-sonnet-5-5", personaName: "하린", personaNote: "다정한 말투" };

test("템플릿: 10가지 상황 이상·30개 이상, 이름 중복 없이 그대로 저장 가능", () => {
  assert.ok(TEMPLATE_CATEGORIES.length >= 10);
  assert.ok(PROMPT_TEMPLATES.length >= 30);
  assert.equal(new Set(PROMPT_TEMPLATES.map((t) => t.name)).size, PROMPT_TEMPLATES.length);
  for (const t of PROMPT_TEMPLATES) assert.equal(checkLibraryInput({ kind: "prompt", name: t.name, note: t.note }).ok, true, t.name);
});

test("모델: Claude 3개, 기본은 중가 균형", () => {
  assert.equal(IDEA_MODELS.length, 3);
  assert.equal(ideaModel(undefined), "claude-sonnet-5-5");
  assert.equal(ideaModel("gpt-6-luna"), "claude-sonnet-5-5");
  assert.equal(ideaModel("claude-haiku-5-5"), "claude-haiku-5-5");
});

test("입력: 주제 필수, 길이 상한", () => {
  assert.equal(checkIdeaInput({ topic: "겨울 카페" }).ok, true);
  for (const bad of [{ topic: " " }, { topic: "가".repeat(201) }, { topic: "a", personaNote: "가".repeat(601) }, { topic: 3 }]) assert.equal(checkIdeaInput(bad).ok, false);
});

test("요청: 구조화 응답, 지금 연도, 페르소나 반영, 견본 온도 없음", () => {
  const r = ideaRequest(input, new Date("2026-11-23T03:00:00Z"));
  assert.equal(r.output_config.format.type, "json_schema");
  assert.equal(r.output_config.effort, "low");
  assert.match(r.system, /2026년 11월/);
  assert.match(r.system, /성인/);
  assert.match(r.messages[0].content, /겨울 카페[\s\S]*하린[\s\S]*다정한 말투/);
  assert.equal("temperature" in r, false);
});

test("정상: 5개, 한 번만 부른다", async () => {
  let n = 0;
  const out = await makeIdeas(input, async () => { n++; return answer(five); });
  assert.equal(n, 1);
  assert.equal(IDEA_COUNT, 5);
  assert.deepEqual(out, { ok: true, ideas: five });
});

test("거절·잘림·깨진 응답은 실패, 다시 부르지 않는다", async () => {
  for (const res of [answer(five, "refusal"), answer(five, "max_tokens"), answer([]), { stop_reason: "end_turn", content: [{ type: "text", text: "{" }] }]) {
    let n = 0;
    const out = await makeIdeas(input, async () => { n++; return res; });
    assert.equal(out.ok, false);
    assert.equal(n, 1);
  }
});

test("경로: 고른 회사의 본인 키만, 재시도 0, 키 원문은 내보내지 않는다", () => {
  const r = read("app/api/prompt-ideas/route.ts");
  assert.match(read("lib/textClient.ts"), /maxRetries: 0/);
  assert.match(r, /resolveTextAccess\(access\.user\.id/);
  assert.equal(/process\.env/.test(r), false);
  assert.match(r, /maskApiKey\(/);
});

test("화면: 템플릿·AI 만들기, 설정 페이지에 Claude 키 칸", () => {
  assert.match(read("components/LibraryView.tsx"), /<PromptHelper/);
  const h = read("components/PromptHelper.tsx");
  assert.match(h, /PROMPT_TEMPLATES/);
  assert.equal(/fixed inset-0|\balert\(|\bconfirm\(/.test(h), false);
  assert.match(read("components/SettingsView.tsx"), /<TextModelBox/);
  assert.match(read("components/TextModelBox.tsx"), /<TextKeyCard \/>/);
  assert.match(read("components/TextKeyCard.tsx"), /\{\.\.\.SECRET_INPUT\}/);
});

test("장면 글만 있으면 빈 배경·의상 대신 그 장면을 따른다", () => {
  assert.match(read("lib/influencer-engine.ts"), /config\.storyContext \? "the place described in SCENE NARRATIVE"/);
});
