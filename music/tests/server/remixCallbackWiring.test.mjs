// 본 연결 주입(2026-11-22, 6단계) — buildRemixCallbackDeps가 실제 모듈을 올바른 표·키·본문으로 묶는지. server-only라 react-server 조건.
// 실제 네트워크·DB 없음(전역 fetch·가짜 클라이언트).
import test from "node:test";
import assert from "node:assert/strict";
import { buildRemixCallbackDeps } from "../../lib/remixCallbackWiring.ts";
import { buildExtendBody, buildRemixExtendInput } from "../../lib/remixExtendRequest.ts";
import { TOKEN_PATTERN } from "../../lib/remixSaveFlow.ts";

const REMIX = { user_id: "U1", lyrics: "[Verse 1]\n원곡 가사", source_title: "원곡", style_description: "pop", vocal_gender: "female", suno_model: "V6", instrumental: false, lang: "한국어" };

function fakeClient(openaiKey = "k-openai") {
  const keyQueries = [];
  const inserts = [];
  return {
    inserts,
    keyQueries,
    client: {
      from: (table) => ({
        select: () => {
          const where = {};
          const q = { eq: (c, v) => { where[c] = v; return q; }, maybeSingle: async () => { keyQueries.push({ table, ...where }); return { data: openaiKey ? { api_key: openaiKey } : null }; } };
          return q;
        },
        insert: async (rows) => { inserts.push({ table, rows }); return { error: null, status: 201 }; },
        update: () => { throw new Error("이 시험에서는 쓰지 않음"); },
      }),
      storage: { from: () => ({ upload: async () => ({ data: null, error: null }), getPublicUrl: (p) => ({ data: { publicUrl: p } }) }) },
    },
  };
}

test("insert — 변주 표로, 응답 { error, status } 그대로", async () => {
  const { client, inserts } = fakeClient();
  const deps = buildRemixCallbackDeps(client, "k-member", REMIX);
  const r = await deps.insert([{ remix_id: "R1" }]);
  assert.deepEqual(r, { error: null, status: 201 });
  assert.deepEqual(inserts, [{ table: "music_track_remix_variants", rows: [{ remix_id: "R1" }] }]);
});

test("연장 요청·상태 조회 — 회원 본인 키로 새 구간 가사를 만들어 보낸다(v1.63)", async () => {
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), auth: init?.headers?.Authorization, body: init?.body });
    if (String(url).includes("api.openai.com")) return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: "[Bridge]\n새 구간" } }] }) };
    if (String(url).includes("/generate/extend")) return { ok: true, status: 200, json: async () => ({ code: 200, msg: "success", data: { taskId: "T1" } }) };
    return { ok: true, status: 200, json: async () => ({ code: 200, data: { status: "PENDING" } }) };
  };
  try {
    const { client, keyQueries } = fakeClient();
    const deps = buildRemixCallbackDeps(client, "k-member", REMIX);
    const plan = { audioId: "A1", continueAt: 117 };
    const ext = await deps.requestExtend(plan);
    assert.deepEqual([ext.status, ext.taskId], ["accepted", "T1"]);
    assert.deepEqual(keyQueries, [{ table: "user_api_keys", user_id: "U1", provider: "openai" }]);
    await deps.poll("T0");
    assert.equal(calls.find((c) => c.url.includes("api.openai.com")).auth, "Bearer k-openai");
    const e = calls.find((c) => c.url.includes("/generate/extend"));
    assert.equal(e.auth, "Bearer k-member");
    assert.deepEqual(JSON.parse(e.body), buildExtendBody(buildRemixExtendInput(REMIX, plan, "[Bridge]\n새 구간")));
    const p = calls.find((c) => c.url.includes("record-info"));
    assert.ok(p && p.url.includes("taskId=T0") && p.auth === "Bearer k-member");
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("연장 — 회원 OpenAI 키나 가사가 없으면 요청 0·rejected(저장 곡으로 완료)", async () => {
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url) => { calls.push(String(url)); throw new Error("부르면 안 됨"); };
  try {
    for (const [key, remix] of [[null, REMIX], ["k-openai", { ...REMIX, lyrics: null }]]) {
      const deps = buildRemixCallbackDeps(fakeClient(key).client, "k-member", remix);
      assert.deepEqual(await deps.requestExtend({ audioId: "A1", continueAt: 90 }), { status: "rejected" });
    }
    assert.deepEqual(calls, []);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("토큰은 저장 경로 조각 형식, 실패 문구 변환 연결", () => {
  const { client } = fakeClient();
  const deps = buildRemixCallbackDeps(client, "k", REMIX);
  for (let i = 0; i < 5; i++) assert.match(deps.newToken(), TOKEN_PATTERN);
  assert.equal(typeof deps.failMessage, "function");
  assert.ok(deps.now() instanceof Date);
});
