// 설정 창 모델 선택이 실제 생성에 쓰이는지(2026-11-24, CC-SNS-01) — 무료 시험(AI 호출 없음)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pickTextModel, usesPaidImageModel, TEXT_MODELS, DEFAULT_TEXT_MODEL } from "../src/lib/aiModels.ts";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("글 모델: 허용한 두 모델만 그대로, 그 밖(빈 값·옛 이름·임의 문자열·숫자)은 기본 모델", () => {
  assert.deepEqual([...TEXT_MODELS], ["gemini-3.8-flash", "gemini-3.5-flash-lite"]);
  assert.equal(DEFAULT_TEXT_MODEL, "gemini-3.8-flash");
  assert.equal(pickTextModel("gemini-3.5-flash-lite"), "gemini-3.5-flash-lite");
  assert.equal(pickTextModel("gemini-3.8-flash"), "gemini-3.8-flash");
  for (const bad of [undefined, null, "", "gemini-2.5-flash", "gemini-9-ultra", "../x", 3]) assert.equal(pickTextModel(bad), DEFAULT_TEXT_MODEL);
});

test("그림 모델: 무료 대체 렌더러를 고르면 유료 호출 안 함, 나머지(기본·빈 값)는 유료 Gemini 먼저", () => {
  assert.equal(usesPaidImageModel("pollinations-flux"), false);
  assert.equal(usesPaidImageModel("nano-banana-2"), true);
  assert.equal(usesPaidImageModel(undefined), true);
});

test("연결: 브라우저가 고른 글 모델을 보내고, 서버가 허용 목록으로 걸러 그 모델 주소로 부른다", () => {
  assert.match(read("src/lib/gemini.ts"), /JSON\.stringify\(\{ prompt, model: getStoredSettings\(\)\.textModel \}\)/);
  assert.match(read("src/app/api/ai/text/route.ts"), /callGeminiTextServer\(apiKey, prompt, body\?\.model\)/);
  const server = read("src/lib/serverAi.ts");
  assert.match(server, /\$\{GEMINI_API_ENDPOINT\}\/\$\{pickTextModel\(model\)\}:generateContent/);
  assert.doesNotMatch(server, /\/gemini-3\.8-flash:generateContent/);
});

test("연결: 그림은 「무료 대체 렌더러」면 /api/ai/image(유료)를 부르지 않는다, 설정 창은 외부 전달을 안내한다", () => {
  // 2026-11-28: 유료/외부 분기를 runImageRoute(paid: false면 callPaid를 부르지 않음, externalFallback 시험이 동작 확인)로 옮김 — 연결 모양만 확인
  const gen = read("src/lib/imageGen.ts");
  assert.match(gen, /paid: usesPaidImageModel\(settings\.imageModel\)/);
  assert.match(gen, /callPaid: async \(\): Promise<PaidImageResult> => \{\n\s+const res = await fetch\("\/api\/ai\/image"/);
  assert.match(read("src/components/SettingsModal.tsx"), /유료 그림 생성을 부르지 않고 바로 무료 렌더러로 그립니다/);
});
