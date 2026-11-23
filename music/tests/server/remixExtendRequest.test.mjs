// 연장 요청 어댑터(lib/remixExtendRequest.ts)가 공용 requestSunoExtend(lib/ai/suno.ts)와 같은 요청을 만드는지 대조 — 2026-11-20 Master msg_3a5fdb8b53b1.
// server-only 파일을 불러오므로 --conditions=react-server로 실행(package.json test). 실제 네트워크 없음(전역 fetch를 잠시 가짜로).
import test from "node:test";
import assert from "node:assert/strict";
import { requestSunoExtend } from "../../lib/ai/suno.ts";
import { buildExtendBody, buildRemixExtendInput, requestRemixExtend } from "../../lib/remixExtendRequest.ts";

const realFetch = globalThis.fetch;
async function sharedRequest(input) {
  const seen = [];
  globalThis.fetch = async (url, init) => {
    seen.push({ url: String(url), init });
    return { ok: true, status: 200, json: async () => ({ code: 200, data: { taskId: "T1" } }), text: async () => "" };
  };
  try {
    await requestSunoExtend(input, "k");
  } finally {
    globalThis.fetch = realFetch;
  }
  return seen[0];
}
async function adapterRequest(input) {
  const seen = [];
  await requestRemixExtend(buildExtendBody(input), "k", { fetch: async (url, init) => { seen.push({ url, init }); return { ok: true, status: 200, json: async () => ({ code: 200, data: { taskId: "T1" } }) }; } });
  return seen[0];
}

const INPUTS = [
  ["V6 보컬", { audioId: "A1", continueAt: 117, title: "원곡 Remix", styleDescription: "lofi", instrumental: false, prompt: "Continue this remix", vocalGender: "f", model: "V6" }],
  ["V5_5(defaultParamFlag)", { audioId: "A1", continueAt: 60, title: "t", styleDescription: "s", instrumental: false, prompt: "p", model: "V5_5" }],
  ["반주(가사·성별 안 보냄)", { audioId: "A1", continueAt: 60, title: "t", styleDescription: "s", instrumental: true, prompt: "p", vocalGender: "m", model: "V6" }],
  ["모델 없음(기본)", { audioId: "A1", continueAt: 60, title: "t", styleDescription: "s", instrumental: false }],
  ["원곡 task·제외 스타일", { audioId: "A1", continueAt: 60, title: "t", styleDescription: "s", instrumental: false, prompt: "p", sourceTaskId: "T0", excludeStyles: "metal", model: "V6" }],
  ["긴 값 자르기·줄 끝 공백", { audioId: "A1", continueAt: 60, title: "가".repeat(150), styleDescription: "s".repeat(1200), instrumental: false, prompt: "줄1  \n\n\n\n줄2 \n", excludeStyles: "x".repeat(1100), model: "V6" }],
];

for (const [label, input] of INPUTS) {
  test(`공용 requestSunoExtend와 같은 요청(${label}) — 주소·메서드·머리글·본문(키 순서 포함)`, async () => {
    const a = await sharedRequest(input);
    const b = await adapterRequest(input);
    assert.equal(b.url, a.url);
    assert.equal(b.init.method, a.init.method);
    assert.deepEqual(b.init.headers, a.init.headers);
    assert.equal(b.init.body, a.init.body, "JSON 문자열 그대로 같음");
  });
}

test("옛 자동 연장(remixSync) 입력 모양으로도 같은 요청(보컬·혼성·반주)", async () => {
  const plan = { audioId: "A1", continueAt: 117 };
  for (const remix of [
    { source_title: "원곡", style_description: "lofi", vocal_gender: "여성", suno_model: "V6", instrumental: false, lang: "한국어" },
    { source_title: null, style_description: null, vocal_gender: "혼성", suno_model: "V6", instrumental: false, lang: "영어" },
    { source_title: "원곡", style_description: "x", vocal_gender: null, suno_model: "V5_5", instrumental: true, lang: "한국어" },
  ]) {
    const input = buildRemixExtendInput(remix, plan, "[Bridge]\n새 구간");
    assert.equal((await adapterRequest(input)).init.body, (await sharedRequest(input)).init.body);
  }
});
