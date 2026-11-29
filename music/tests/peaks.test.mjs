// 사본 — 원본 ai-music-studio/tests/peaks.test.mjs(c15faae8e). lib/peaks.ts가 원본과 같은 동작인지 확인.
import { test } from "node:test";
import assert from "node:assert/strict";
import { peaksFromChannels, peakToHeight } from "../lib/peaks.ts";

test("조용한 앞부분·큰 뒷부분이 막대에 그대로 나타남", () => {
  const c = new Float32Array(1000);
  for (let i = 500; i < 1000; i++) c[i] = i % 2 ? 0.8 : -0.8;
  for (let i = 0; i < 500; i++) c[i] = i % 2 ? 0.1 : -0.1;
  const p = peaksFromChannels([c], 4);
  assert.equal(p.length, 4);
  assert.equal(p[3], 1);
  assert.ok(p[0] < 0.2 && p[1] < 0.2);
  assert.ok(p[2] > 0.9);
});

test("두 채널은 평균으로 합침", () => {
  const l = new Float32Array([1, 1, 1, 1]);
  const r = new Float32Array([0, 0, 0, 0]);
  assert.deepEqual(peaksFromChannels([l, r], 2), [1, 1]);
});

test("소리 없음·빈 입력", () => {
  assert.deepEqual(peaksFromChannels([new Float32Array(10)], 3), [0, 0, 0]);
  assert.deepEqual(peaksFromChannels([], 5), []);
  assert.deepEqual(peaksFromChannels([new Float32Array(10)], 0), []);
});

test("막대 높이는 12~100%", () => {
  assert.equal(peakToHeight(0), 12);
  assert.equal(peakToHeight(1), 100);
  assert.equal(peakToHeight(2), 100);
  assert.equal(peakToHeight(0.5), 56);
});

// ── 음악(music) 전용 추가(원본에 없음): 곡 카드 연결 확인 ──
import { readFileSync } from "node:fs";
test("곡 카드가 파형 재생 바를 쓰고 구간 다시 만들기용 id를 그대로 넘긴다", () => {
  const card = readFileSync(new URL("../components/plannings/TrackCard.tsx", import.meta.url), "utf8");
  // 2026-11-29 미니 플레이어 track 속성이 붙어 여러 줄로 바뀜 — id·주소·키는 그대로
  assert.match(card, /<WaveformAudio\s+id=\{`audio-\$\{variant\.id\}`\}\s+src=\{variant\.audio_url\}\s+peaksKey=\{variant\.id\}/);
  assert.match(readFileSync(new URL("../components/plannings/ReplaceSectionButton.tsx", import.meta.url), "utf8"), /getElementById\(`audio-\$\{variantId\}`\)/);
  const comp = readFileSync(new URL("../components/WaveformAudio.tsx", import.meta.url), "utf8");
  assert.match(comp, /<audio ref=\{audioRef\} id=\{id\} controls src=\{src\}/, "기본 재생기 유지");
  assert.doesNotMatch(comp, /createAdminClient|supabase/, "서버·DB에 저장하지 않음");
});
