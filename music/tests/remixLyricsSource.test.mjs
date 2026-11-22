// v1.63 리믹스에 보낼 가사 결정(lib/remixLyricsSource.ts) — 2026-11-23 실측: 지시문을 prompt에 넣으면 그대로 가사가 된다.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { planRemixLyrics, styleWithDuet, prepareExtendLyrics } from "../lib/remixLyricsSource.ts";
import { remixInstructionCandidates } from "../lib/remixLyrics.ts";
import { buildRemixExtendInput, buildExtendBody } from "../lib/remixExtendRequest.ts";

const ECHO = remixInstructionCandidates("한국어", null)[0];
const SONG = "[Verse 1]\n가을바람 속으로\n천천히 걸어가";
const base = { mode: "mashup", instrumental: false, memberLyrics: null, lang: "한국어", source: { mode: "vocal", lyrics: SONG, lang: "한국어" } };

test("우선순위 — 회원 가사 > 같은 언어 원곡 가사 > 새로 작사", () => {
  assert.deepEqual(planRemixLyrics({ ...base, memberLyrics: "  내 가사  " }), { kind: "lyrics", from: "member", lyrics: "내 가사" });
  assert.deepEqual(planRemixLyrics(base), { kind: "lyrics", from: "source", lyrics: SONG });
  for (const memberLyrics of ["", "   "]) assert.equal(planRemixLyrics({ ...base, memberLyrics }).from, "source");
});

test("커버·매시업·보컬 추가 모두 같은 규칙", () => {
  for (const mode of ["cover", "mashup", "add_vocals"]) assert.equal(planRemixLyrics({ ...base, mode }).lyrics, SONG, mode);
});

test("원곡 가사를 못 쓰면 새로 작사 — 올린 파일·다른 언어·언어 모름·연주곡 원곡·빈 가사·지시문이 저장된 원곡", () => {
  for (const source of [
    null,
    { mode: "vocal", lyrics: SONG, lang: "영어" },
    { mode: "vocal", lyrics: SONG, lang: null },
    { mode: "instrumental", lyrics: "lofi piano bgm", lang: "한국어" },
    { mode: "vocal", lyrics: "  ", lang: "한국어" },
    { mode: "vocal", lyrics: ECHO, lang: "한국어" },
  ]) assert.deepEqual(planRemixLyrics({ ...base, source }), { kind: "generate" }, JSON.stringify(source));
});

test("가사가 없는 방식 — 연주곡 커버·반주 추가는 작사도 안 함", () => {
  assert.deepEqual(planRemixLyrics({ ...base, mode: "cover", instrumental: true, memberLyrics: "x" }), { kind: "none" });
  assert.deepEqual(planRemixLyrics({ ...base, mode: "add_instrumental", memberLyrics: "x" }), { kind: "none" });
});

test("가사 5,000자까지", () => {
  assert.equal(Array.from(planRemixLyrics({ ...base, memberLyrics: "가".repeat(6000) }).lyrics).length, 5000);
});

test("듀엣 지시는 스타일로(앞쪽 — 1,000자에서 잘리지 않게)", () => {
  assert.match(styleWithDuet("warm pop", "혼성"), /^Male and female duet.*warm pop$/);
  for (const g of [null, "여성", "남성"]) assert.equal(styleWithDuet("warm pop", g), "warm pop");
});

const REMIX = { source_title: "원곡", style_description: "pop", vocal_gender: null, suno_model: "V6", instrumental: false, lang: "한국어", lyrics: SONG };
const extDeps = (o = {}) => ({ getKey: async () => "k", generate: async () => "[Bridge]\n새 구간", ...o });

test("자동 연장 — 저장된 가사로 새 구간을 만든다", async () => {
  const seen = [];
  const got = await prepareExtendLyrics(REMIX, extDeps({ generate: async (input, key) => { seen.push([input, key]); return "[Bridge]\n새 구간"; } }));
  assert.equal(got, "[Bridge]\n새 구간");
  assert.deepEqual(seen, [[{ title: "원곡", lyrics: SONG, lang: "한국어", styleDescription: "pop" }, "k"]]);
});

test("자동 연장 — 만들 수 없으면 null(연장 안 함)", async () => {
  for (const [label, remix, deps] of [
    ["저장된 가사 없음", { ...REMIX, lyrics: null }, extDeps()],
    ["저장된 값이 지시문", { ...REMIX, lyrics: ECHO }, extDeps()],
    ["키 없음", REMIX, extDeps({ getKey: async () => null })],
    ["키 조회 실패", REMIX, extDeps({ getKey: async () => { throw new Error("db"); } })],
    ["작사 실패", REMIX, extDeps({ generate: async () => { throw new Error("429"); } })],
    ["빈 응답", REMIX, extDeps({ generate: async () => "  " })],
    ["시간 초과", REMIX, extDeps({ generate: () => new Promise(() => {}), timeoutMs: 20 })],
  ]) assert.equal(await prepareExtendLyrics(remix, deps), null, label);
});

test("연장 본문 — 넘긴 가사만, 안 넘기면 지시문을 대신 넣지 않음", () => {
  const plan = { audioId: "A1", continueAt: 90 };
  const b = buildExtendBody(buildRemixExtendInput(REMIX, plan, "새 구간"));
  assert.deepEqual([b.prompt, b.lyrics], ["새 구간", "새 구간"]);
  assert.equal(buildExtendBody(buildRemixExtendInput(REMIX, plan)).prompt, undefined);
});

test("실제로 쓰는 리믹스 요청 경로에 영어 지시문이 없다", () => {
  for (const f of ["lib/actions/remix.ts", "lib/remixExtendRequest.ts", "lib/remixCallbackWiring.ts"]) {
    const src = readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
    for (const bad of ["Sing this song in", "Continue this remix naturally", "Sing as a male and female duet", "buildDefaultRemixPrompt", "buildExtendContinuationPrompt"]) {
      assert.ok(!src.includes(bad), `${f}: ${bad}`);
    }
  }
});
