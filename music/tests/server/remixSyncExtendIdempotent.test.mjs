// 호환 릴리스(2026-11-21) — 지금 쓰는 리믹스 저장(saveSunoRemixResult)의 자동 연장 갱신이 hop·상태(+ task_id) 조건을 거는지.
// server-only 파일을 불러오므로 react-server 조건으로 실행(package.json test). 실제 네트워크·DB 없음(전역 fetch·가짜 supabase).
import test from "node:test";
import assert from "node:assert/strict";
import { saveSunoRemixResult } from "../../lib/remixSync.ts";

function fakeSupabase() {
  const updates = [];
  const from = (table) => {
    const chain = { table, op: null, values: null, eq: [] };
    const b = {
      update(v) { chain.op = "update"; chain.values = v; updates.push(chain); return b; },
      insert() { chain.op = "insert"; return Promise.resolve({ error: null }); },
      select() { return b; },
      eq(c, v) { chain.eq.push([c, v]); return b; },
      maybeSingle() { return Promise.resolve({ data: { api_key: "k-test" }, error: null }); },
      then(res, rej) { return Promise.resolve({ error: null, data: [] }).then(res, rej); },
    };
    return b;
  };
  const storage = { from: () => ({ upload: async () => ({ error: null }), getPublicUrl: (p) => ({ data: { publicUrl: `https://store.test/${p}` } }) }) };
  return { client: { from, storage }, updates };
}

const realFetch = globalThis.fetch;
function stubFetch() {
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes("/generate/extend")) return { ok: true, status: 200, json: async () => ({ code: 200, data: { taskId: "T1" } }), text: async () => "" };
    return { ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(10), json: async () => ({}), text: async () => "" };
  };
}

const REMIX = { id: "R1", user_id: "U1", source_title: "원곡", style_description: "pop", vocal_gender: null, suno_model: "V6", instrumental: false, target_duration_seconds: 300, extend_hop_count: 1, lang: "한국어" };
const ITEMS = [{ id: "A1", audio_url: "https://cdn1.suno.test/a1.mp3", duration: 120 }];

test("자동 연장 갱신 — 같은 리믹스·같은 hop·generating(+ task_id)일 때만", async () => {
  stubFetch();
  try {
    const { client, updates } = fakeSupabase();
    const r = await saveSunoRemixResult(client, { ...REMIX, task_id: "T0" }, ITEMS);
    assert.equal(r.stillExtending, true);
    const up = updates.find((u) => u.table === "music_track_remixes" && u.values?.task_id === "T1");
    assert.ok(up, "연장 갱신 있음");
    assert.deepEqual(up.values, { task_id: "T1", status: "generating", error_message: null, extend_hop_count: 2 });
    assert.deepEqual(up.eq, [["id", "R1"], ["extend_hop_count", 1], ["status", "generating"], ["task_id", "T0"]]);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("task_id를 모르면 hop·상태 조건만(지금 웹훅이 task_id를 함께 넘김)", async () => {
  stubFetch();
  try {
    const { client, updates } = fakeSupabase();
    await saveSunoRemixResult(client, REMIX, ITEMS);
    const up = updates.find((u) => u.table === "music_track_remixes" && u.values?.task_id === "T1");
    assert.deepEqual(up.eq, [["id", "R1"], ["extend_hop_count", 1], ["status", "generating"]]);
  } finally {
    globalThis.fetch = realFetch;
  }
});
