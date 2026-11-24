// W01y 캡션 사진 전송 제거·기록 요청 크기 보호 — 2026-11-24, CC-SNS-01(마스터 플랜 AIF-20261118-W01y).
// 실제 API·DB·저장소·AI 호출 0. ★ 알 수 없는 것: 실제 플랫폼이 거절하는 정확한 바이트 수(공식 문서 「4.5 MB」, 단위 미기재라 여유를 둠).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const R = await import("../src/lib/requestBody.ts").catch(() => ({}));
const studio = readFileSync(new URL("../src/components/InfluencerStudio.tsx", import.meta.url), "utf8");

test("textOnlyConfig: 사진 4종만 빼고 나머지는 그대로, 원본은 바꾸지 않는다", () => {
  const cfg = { gender: "female", age: "25", personImage: "data:x", placeImage: "data:y", productImages: ["data:z"], lastResultImage: "data:w", location: "서울" };
  const out = R.textOnlyConfig(cfg);
  assert.deepEqual(out, { gender: "female", age: "25", location: "서울" });
  assert.equal(cfg.personImage, "data:x");
  assert.deepEqual(R.textOnlyConfig(undefined), {});
});

test("historyRequestBody: 상한 안이면 JSON 글자, 넘으면 null(보내지 않음)", () => {
  const ok = R.historyRequestBody({ image: "data:image/jpeg;base64,AAAA", captions: ["캡션"], config: { age: "25", personImage: "data:x" }, summary: "s" });
  assert.equal(typeof ok, "string");
  assert.deepEqual(JSON.parse(ok).config, { age: "25" });
  const big = "A".repeat(R.HISTORY_REQUEST_MAX_BYTES);
  assert.equal(R.historyRequestBody({ image: `data:image/jpeg;base64,${big}`, captions: [], config: {}, summary: "" }), null);
});

test("상한은 한글 글자를 바이트로 센다", () => {
  const n = Math.floor(R.HISTORY_REQUEST_MAX_BYTES / 3);
  assert.equal(R.historyRequestBody({ image: "", captions: ["가".repeat(n)], config: {}, summary: "" }), null);
});

test("화면: 캡션 요청 3곳 모두 사진 4종을 뺀 설정만 보낸다", () => {
  const calls = studio.split('fetch("/api/generate-caption"').slice(1).map((s) => s.slice(0, 400));
  assert.equal(calls.length, 3);
  for (const c of calls) assert.match(c, /config: textOnlyConfig\(/);
});

test("화면: 기록 상한을 넘으면 보내지 않고 미저장 안내를 한 번 띄운다", () => {
  assert.match(studio, /historyRequestBody\(/);
  assert.match(studio, /HISTORY_TOO_LARGE_NOTICE/);
  assert.doesNotMatch(studio, /JSON\.stringify\(\{ image, captions, config: textConfig, summary \}\)/);
});
