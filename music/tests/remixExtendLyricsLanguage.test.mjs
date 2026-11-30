// 자동 연장 새 구간 가사 언어 확인(2026-11-30 Master msg_a8f5d1932ac4) — 새로 만든 가사에만, 회원 입력·원곡 가사는 그대로.
import test from "node:test";
import assert from "node:assert/strict";
import { prepareExtendLyrics, planRemixLyrics } from "../lib/remixLyricsSource.ts";
import { isSuspectLanguage, classifyRemixLyrics } from "../lib/remixLyrics.ts";

const KO_SONG = "[Verse 1]\n창밖에 비가 내리고\n나는 너를 기다려";
const EN_SONG = "[Verse 1]\nRain falls outside my window\nI am waiting for you";
const base = { source_title: "원곡", style_description: "pop", vocal_gender: null, suno_model: "V6", instrumental: false };

function deps(made) {
  const calls = { key: 0, generate: 0, inputs: [] };
  return {
    calls,
    d: {
      getKey: async () => { calls.key++; return "k"; },
      generate: async (input) => { calls.generate++; calls.inputs.push(input); return made; },
    },
  };
}

test("판정 함수 — 한국어 선택에 한글 0·영문 있음일 때만 의심", () => {
  assert.equal(isSuspectLanguage("한국어", "[Bridge]\nWe walk this road again"), true);
  assert.equal(isSuspectLanguage("한국어", "[Chorus]\nLove you 사랑해 forever"), false, "혼용");
  assert.equal(isSuspectLanguage("한국어", "[Bridge]\n다시 걸어가"), false);
  assert.equal(isSuspectLanguage("한국어", "12345 !!"), false, "영문도 한글도 없음");
  for (const lang of ["English", "Japanese", "Chinese"]) assert.equal(isSuspectLanguage(lang, "We walk this road"), false, lang);
});

test("기존 판정(classifyRemixLyrics.suspectLanguage) 동작 그대로", () => {
  const ctx = { mode: "cover", instrumental: false, userLyrics: null, lang: "한국어", vocalGender: null };
  assert.equal(classifyRemixLyrics(ctx, { prompt: EN_SONG }).suspectLanguage, true);
  assert.equal(classifyRemixLyrics(ctx, { prompt: KO_SONG }).suspectLanguage, false);
  assert.equal(classifyRemixLyrics({ ...ctx, lang: "English" }, { prompt: EN_SONG }).suspectLanguage, false);
});

test("한국어 선택 — 새 가사가 한국어면 그대로", async () => {
  const { d, calls } = deps("[Bridge]\n다시 걸어가는 이 밤");
  assert.equal(await prepareExtendLyrics({ ...base, lang: "한국어", lyrics: KO_SONG }, d), "[Bridge]\n다시 걸어가는 이 밤");
  assert.equal(calls.generate, 1);
});

test("한국어 선택 — 한국어+영어 혼용은 그대로", async () => {
  const made = "[Chorus]\nLove you 사랑해\nForever 너와 함께";
  const { d } = deps(made);
  assert.equal(await prepareExtendLyrics({ ...base, lang: "한국어", lyrics: KO_SONG }, d), made);
});

test("한국어 선택 — 새 가사가 전부 영어면 null(연장 안 함), 작사 재시도 0", async () => {
  const { d, calls } = deps("[Bridge]\nWe walk this road again\nUnder the silver moon");
  assert.equal(await prepareExtendLyrics({ ...base, lang: "한국어", lyrics: KO_SONG }, d), null);
  assert.deepEqual([calls.key, calls.generate], [1, 1], "키 조회 1·작사 1, 다시 만들지 않음");
});

test("다른 언어 선택 — 영어·일본어 새 가사는 걸러지지 않음", async () => {
  for (const [lang, made] of [["English", "[Bridge]\nWe walk this road again"], ["Japanese", "[Bridge]\n夜の道を歩こう"], ["Chinese", "[Bridge]\n我们一起走"]]) {
    const { d } = deps(made);
    assert.equal(await prepareExtendLyrics({ ...base, lang, lyrics: EN_SONG }, d), made, lang);
  }
});

test("회원 입력 보존 — 한국어 선택이어도 회원·원곡의 영어 가사는 막지 않고 작사 입력으로 그대로 넘김", async () => {
  const { d, calls } = deps("[Bridge]\n새로운 구간이야");
  assert.equal(await prepareExtendLyrics({ ...base, lang: "한국어", lyrics: EN_SONG }, d), "[Bridge]\n새로운 구간이야");
  assert.equal(calls.inputs[0].lyrics, EN_SONG, "입력 가사 원문 그대로");
  const plan = planRemixLyrics({ mode: "cover", instrumental: false, memberLyrics: EN_SONG, lang: "한국어", source: null });
  assert.deepEqual(plan, { kind: "lyrics", from: "member", lyrics: EN_SONG }, "생성 단계 회원 입력도 그대로");
});
