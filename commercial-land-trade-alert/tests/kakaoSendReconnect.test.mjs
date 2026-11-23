// 2026-11-23 403 사고(B): 카카오 보내기가 401·403이면 reconnect=true로 돌려 호출부가 「다시 연결 필요」로 표시하게 한다. 외부 호출 0(fetch 모의).
import { test } from "node:test";
import assert from "node:assert/strict";
import { sendKakaoMemo } from "../src/lib/notifySend.ts";

function mock(status, body) {
  globalThis.fetch = async () => new Response(JSON.stringify(body), { status });
}
const MSG = { text: "t", url: "https://example.invalid" };

test("403 insufficient scopes → reconnect, 동의 체크 안내", async () => {
  mock(403, { msg: "insufficient scopes.", code: -402 });
  const r = await sendKakaoMemo("at", MSG);
  assert.equal(r.ok, false);
  assert.equal(r.reconnect, true);
  assert.match(r.error, /403: insufficient scopes/);
  assert.match(r.error, /동의가 없어요/);
  assert.match(r.error, /카카오톡 메시지 전송」에 체크/);
});

test("401 → reconnect, 만료 안내", async () => {
  mock(401, { msg: "this access token does not exist" });
  const r = await sendKakaoMemo("at", MSG);
  assert.equal(r.reconnect, true);
  assert.match(r.error, /만료됐어요/);
});

test("500 등 일시 오류 → reconnect 아님(연결은 그대로)", async () => {
  mock(500, { msg: "internal" });
  const r = await sendKakaoMemo("at", MSG);
  assert.equal(r.ok, false);
  assert.equal(r.reconnect, undefined);
});

test("성공 → ok", async () => {
  mock(200, { result_code: 0 });
  assert.deepEqual(await sendKakaoMemo("at", MSG), { ok: true });
});
