// 「기존 원곡 묶음에 리믹스 추가」의 목표 길이(lib/remixSourceDuration.ts) — 180초 고정이면 짧은 원곡이 불필요한 유료 연장을 탄다.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pickSourceDuration } from "../lib/remixSourceDuration.ts";

const V = [
  { id: "v-long", audio_url: "https://s/u/t/0.mp3", duration_seconds: 177 },
  { id: "v-short", audio_url: "https://s/u/t/1.mp3", duration_seconds: 138 },
];

test("내 곡 원곡 — 주소가 같은 변주의 길이", () => {
  assert.equal(pickSourceDuration("https://s/u/t/0.mp3", V), 177);
  assert.equal(pickSourceDuration("https://s/u/t/1.mp3", V), 138);
});

test("MR 원곡 — 경로의 변주 번호로", () => {
  assert.equal(pickSourceDuration("https://s/u/v-long/instrumental.mp3", V), 177);
});

test("어느 변주인지 모르면 짧은 쪽(유료 연장을 덜 타게)", () => {
  assert.equal(pickSourceDuration("https://s/u/other.mp3", V), 138);
  assert.equal(pickSourceDuration("https://s/u/t/0.mp3", [{ ...V[0], duration_seconds: null }, V[1]]), 138);
});

test("길이를 전혀 모르면 null(올린 파일 — 기존 기본값 180초)", () => {
  for (const vs of [[], [{ ...V[0], duration_seconds: null }], [{ ...V[0], duration_seconds: 0 }]]) assert.equal(pickSourceDuration("x", vs), null);
});

test("생성 액션의 기존 원곡 경로가 이 길이를 쓴다", () => {
  const src = readFileSync(new URL("../lib/actions/remix.ts", import.meta.url), "utf8");
  assert.match(src, /durationSeconds = clampDuration\(pickSourceDuration\(/);
});
