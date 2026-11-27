import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TAGS_WORD_LIMIT, buildMessages, convertTargetFor, validateRequest } from "../src/lib/convert/protocol.ts";
import { loadConvertMode, requestConversion, saveConvertMode } from "../src/lib/convert/client.ts";

const ITEMS = [{ id: "abc123", ko: "카페 창가에 앉은 여성" }];
const MODEL = "claude-haiku-5-5";

test("예전 요청(방식·형식 없음)은 예전 동작 그대로 — 뜻만 옮기기 + 문단, 지시문도 바이트 단위로 같음", () => {
  const r = validateRequest({ model: MODEL, items: ITEMS });
  assert.equal(r.mode, "literal");
  assert.equal(r.target, "natural");
  assert.equal(buildMessages(ITEMS, 2026).system, buildMessages(ITEMS, 2026, { mode: "literal", target: "natural" }).system);
  assert.match(buildMessages(ITEMS, 2026).system, /Do not add style, lighting, camera, quality or negative keywords/);
});

test("모르는 방식·형식은 거절", () => {
  assert.throws(() => validateRequest({ model: MODEL, items: ITEMS, mode: "wild" }), /변환 방식/);
  assert.throws(() => validateRequest({ model: MODEL, items: ITEMS, target: "xml" }), /변환 형식/);
  const ok = validateRequest({ model: MODEL, items: ITEMS, mode: "optimize", target: "tags" });
  assert.equal(ok.mode, "optimize");
  assert.equal(ok.target, "tags");
});

test("최적화 지시문 — 뜻 보존·장면 묘사 추가·화풍은 넣지 않음, 공통 규칙(연도·한국인·ASCII·JSON) 유지", () => {
  const s = buildMessages(ITEMS, 2026, { mode: "optimize", target: "natural" }).system;
  assert.match(s, /Keep every subject, object, action, count, color/);
  assert.match(s, /composition, camera angle, lighting, materials and textures/);
  assert.match(s, /Do not add an art style or medium/);
  assert.match(s, /one flowing paragraph/);
  assert.doesNotMatch(s, /Do not add style, lighting, camera/, "뜻만 옮기기 규칙과 섞이지 않음");
  assert.match(s, /current year is 2026/);
  assert.match(s, /describe the person as Korean/);
  assert.match(s, /plain ASCII/);
  assert.match(s, /Answer with JSON only/);
});

test("SDXL 계열은 짧은 쉼표 문구(약 75토큰), 다른 가족·자동은 문단", () => {
  assert.equal(convertTargetFor("sdxl-lightning-4step"), "tags");
  assert.equal(convertTargetFor("z-image-turbo"), "natural");
  assert.equal(convertTargetFor("flux2-klein-4b"), "natural");
  assert.equal(convertTargetFor(null), "natural");
  const s = buildMessages(ITEMS, 2026, { mode: "optimize", target: "tags" }).system;
  assert.match(s, new RegExp(`comma-separated[^\\n]*At most ${TAGS_WORD_LIMIT} words`));
});

test("요청 함수가 방식·형식을 본문에 실음, 기본은 예전 동작", async () => {
  const bodies = [];
  const fake = async (_u, init) => {
    bodies.push(JSON.parse(init.body));
    return new Response(JSON.stringify({ items: [] }), { status: 200 });
  };
  await requestConversion(fake, MODEL, ITEMS);
  await requestConversion(fake, MODEL, ITEMS, undefined, { mode: "optimize", target: "tags" });
  assert.equal(bodies[0].mode, "literal");
  assert.equal(bodies[0].target, "natural");
  assert.equal(bodies[1].mode, "optimize");
  assert.equal(bodies[1].target, "tags");
});

test("변환 방식은 회원별로 따로 기억, 기본 최적화, 저장소 오류에도 안전", () => {
  const m = new Map();
  const storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  assert.equal(loadConvertMode(storage, "A"), "optimize");
  saveConvertMode(storage, "A", "literal");
  assert.equal(loadConvertMode(storage, "A"), "literal");
  assert.equal(loadConvertMode(storage, "B"), "optimize", "다른 회원에게 번지지 않음");
  const broken = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); } };
  assert.equal(loadConvertMode(broken, "A"), "optimize");
  assert.equal(saveConvertMode(broken, "A", "literal"), false);
});

test("화면 연결 — 패널이 방식을 보내고, 생성 화면이 고른 가족의 형식을 넘기고 한글 줄 안내를 보임", () => {
  const panel = readFileSync(new URL("../src/components/studio/ConvertPanel.tsx", import.meta.url), "utf8");
  assert.match(panel, /requestConversion\(fetch, model\.id, items, undefined, \{ mode, target \}\)/);
  assert.match(panel, /aria-pressed=\{mode === id\}/);
  const create = readFileSync(new URL("../src/components/studio/CreateScreen.tsx", import.meta.url), "utf8");
  assert.match(create, /target=\{convertTargetFor\(family === "auto" \? null : family\)\}/);
  assert.match(create, /\/\[가-힣\]\/\.test\(text\)/);
});
