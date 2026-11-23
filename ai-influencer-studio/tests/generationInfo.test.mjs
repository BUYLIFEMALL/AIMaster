// 작업 갤러리 「생성 정보」 — 2026-11-23, CC-SNS-01, 주인님 「사용된 생성 모델과 프롬프트를 확인할수 있도록」.
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

const SRC = new URL("../src/", import.meta.url).href;
register("data:text/javascript," + encodeURIComponent(`const SRC = ${JSON.stringify(SRC)};
export async function resolve(s, c, n) {
  if (s.startsWith("@/")) return n(SRC + s.slice(2) + ".ts", c);
  try { return await n(s, c); } catch (e) { if (s.startsWith(".") && !/\\.[a-z]+$/.test(s)) return n(s + ".ts", c); throw e; }
}`));
const I = await import("../src/lib/generationInfo.ts").catch((e) => ({ err: e }));

test("사진: 저장된 프롬프트가 있으면 그대로, 모델 이름·화질·비율", () => {
  const info = I.imageGenInfo({ imageModel: "balanced", quality: "1K", aspectRatio: "9:16", usedPrompt: "실제 프롬프트" });
  assert.equal(info.model, "Gemini · 균형 · Gemini Nano Banana 2.1".replace("Gemini · ", ""));
  assert.equal(info.quality, "1K");
  assert.equal(info.ratio, "9:16");
  assert.equal(info.prompt, "실제 프롬프트");
  assert.equal(info.promptSaved, true);
});

test("사진: 예전 기록은 설정으로 다시 만든 참고용 프롬프트, 모델 없으면 기본 모델", () => {
  const info = I.imageGenInfo({ gender: "female", age: "25", location: "서울 카페" });
  assert.equal(info.promptSaved, false);
  assert.ok(info.prompt.length > 20);
  assert.match(info.model, /Gemini 3 Pro Image/);
});

test("영상: 모델 이름과 저장된 프롬프트, 예전 영상은 기본 틀로 다시 만든 참고용", () => {
  assert.deepEqual(I.videoGenInfo({ model: "minimax/h3/image-to-video", seconds: 5, prompt: "P", motion: "M" }), { model: "MiniMax H3 (fal)", seconds: 5, prompt: "P", motion: "M", promptSaved: true });
  const old = I.videoGenInfo({ model: "x/unknown", seconds: 5 });
  assert.equal(old.model, "x/unknown");
  assert.equal(old.promptSaved, false);
  assert.match(old.prompt, /Keep the same face, hairstyle and outfit as the first frame\./);
});

// 주인님 「이미지쪽엔 생성 모델이 반영 안되어 있네?」 — 목록 카드와 사진 아래 정보 줄에도 모델 이름
test("갤러리 목록 카드와 사진 정보 줄이 이미지 모델 이름을 보여 준다", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../src/components/GalleryView.tsx", import.meta.url), "utf8");
  assert.ok((src.match(/data-gen-model-line/g) ?? []).length >= 2);
});
