// 영상 움직임 예시 — 2026-11-24, CC-SNS-01, 주인님 「움직임 지시 예시(셀카 유지·미소 등)를 골라 쓰게 해 Kling 결과를 더 자연스럽게」.
// 실제 생성·과금 0. ★ 이 시험으로 알 수 없는 것: 실제 영상이 더 자연스러워졌는지(시험 생성으로만 확인).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".")) return n(s + ".ts", c); throw e; }
}`));
const V = await import("../src/lib/video/videoChoices.ts").catch(() => ({}));

test("움직임 예시는 6개, 한국어 이름과 영어 지시가 짝지어져 있다", () => {
  assert.equal(V.MOTION_PRESETS?.length, 6);
  for (const p of V.MOTION_PRESETS) {
    assert.match(p.label, /[가-힣]/);
    assert.match(p.prompt, /^[\x20-\x7E]+$/, `${p.label}의 지시는 영어여야 함`);
  }
  assert.ok(V.MOTION_PRESETS.some((p) => p.label.includes("셀카")));
  assert.ok(V.MOTION_PRESETS.some((p) => p.label.includes("미소")));
});

test("예시를 고르면 모델에는 영어 지시가 가고, 직접 쓴 문장은 그대로 간다", () => {
  const selfie = V.MOTION_PRESETS[0];
  const p = V.videoPromptFor(selfie.label);
  assert.ok(p.startsWith(selfie.prompt));
  assert.ok(!p.includes(selfie.label));
  assert.ok(V.videoPromptFor("손을 흔든다").startsWith("손을 흔든다."));
});

test("실사 인물용 고정 문장: 얼굴 유지·자연스러운 깜빡임·변형 없음", () => {
  const p = V.videoPromptFor("");
  assert.match(p, /Keep the same face, hairstyle and outfit as the first frame\./);
  assert.match(p, /natural blinking/);
  assert.match(p, /no face morphing/);
});

test("예전 영상의 참고용 프롬프트는 예전 틀 그대로", () => {
  assert.equal(V.legacyVideoPromptFor("M"), "M. Keep the same face, hairstyle and outfit as the first frame. Bring the still image to life with natural, subtle motion. Gentle cinematic camera movement, vertical 9:16 short-form video, no text, no captions, no logos.");
});

test("영상 화면에 예시 버튼이 있다", () => {
  const src = readFileSync(new URL("../src/components/AiVideoMaker.tsx", import.meta.url), "utf8");
  assert.match(src, /MOTION_PRESETS\.map/);
  assert.match(src, /data-motion-preset/);
});
