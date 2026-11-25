// 완성 그림 → 바나나 캔버스 보내기 — 가짜 fetch·가짜 다시 줄이기로만(실제 서버·저장소 없음)
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { BANANA_IMPORT_URL, BANANA_MAX_B64, b64Length, fitForBanana, sendToBanana, toBase64 } from "../src/lib/studio/sendToBanana.ts";

const png = (size) => new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Uint8Array(Math.max(0, size - 8))])], { type: "image/png" });
const noShrink = async () => {
  throw new Error("줄이지 말아야 함");
};
const ID = "11111111-2222-4333-8444-555555555555";
function fakeFetch(status = 200, body = { id: ID }, { throwNet = false, raw } = {}) {
  const calls = [];
  const fetcher = async (url, init) => {
    calls.push({ url, init });
    if (throwNet) throw new TypeError("network");
    return new Response(raw ?? JSON.stringify(body), { status, headers: { "content-type": raw ? "text/html" : "application/json" } });
  };
  return { calls, fetcher };
}

test("base64 길이 계산과 변환", async () => {
  assert.equal(b64Length(3), 4);
  assert.equal(b64Length(4), 8);
  assert.equal(await toBase64(new Blob([new Uint8Array([1, 2, 3])])), "AQID");
});

test("한도 안이면 그대로, 넘으면 품질을 낮춰 다시, 끝까지 넘으면 보내지 않음", async () => {
  const small = png(1000);
  assert.equal(await fitForBanana(small, noShrink), small);
  const big = png(Math.ceil((BANANA_MAX_B64 / 4) * 3) + 10);
  const tried = [];
  const ok = await fitForBanana(big, async (_b, q) => (tried.push(q), q === 0.75 ? png(100) : big));
  assert.deepEqual(tried, [0.9, 0.75]);
  assert.equal(ok.size, 100);
  assert.equal(await fitForBanana(big, async () => big), null);
  const f = fakeFetch();
  const r = await sendToBanana(f.fetcher, big, "x", async () => big);
  assert.equal(r.ok, false);
  assert.equal(f.calls.length, 0, "너무 크면 보내지 않는다");
});

test("한 번만 보낸다 — 주소·로그인 쿠키·본문 모양·이름표 60자", async () => {
  const f = fakeFetch();
  const r = await sendToBanana(f.fetcher, png(500), "가".repeat(80), noShrink);
  assert.deepEqual(r, { ok: true });
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0].url, BANANA_IMPORT_URL);
  assert.equal(f.calls[0].init.credentials, "include");
  const body = JSON.parse(f.calls[0].init.body);
  assert.equal(body.image.mimeType, "image/png");
  assert.ok(body.image.data.startsWith("iVBORw0KGgo"));
  assert.equal(body.label.length, 60);
});

test("응답을 못 받으면 「알 수 없음」 안내·재전송 0, 로그인·권한·기타 오류 문구", async () => {
  const net = fakeFetch(200, {}, { throwNet: true });
  const r = await sendToBanana(net.fetcher, png(500), "a", noShrink);
  assert.equal(r.ok, false);
  assert.equal(r.unsure, true);
  assert.match(r.error, /바나나 기록을 먼저 확인/);
  assert.equal(net.calls.length, 1);
  assert.match((await sendToBanana(fakeFetch(401, { error: "로그인이 필요합니다." }).fetcher, png(500), "a", noShrink)).error, /로그인한 뒤/);
  assert.equal((await sendToBanana(fakeFetch(403, { error: "이용 권한이 없습니다." }).fetcher, png(500), "a", noShrink)).error, "이용 권한이 없습니다.");
  assert.equal((await sendToBanana(fakeFetch(500, { error: "기록을 저장하지 못했습니다." }).fetcher, png(500), "a", noShrink)).error, "기록을 저장하지 못했습니다.");
});

test("화면 연결 — 완료 그림에만 버튼, 누를 때만 보냄, 보낸 뒤 바나나 기록 링크·저장공간 안내", async () => {
  const s = await readFile(new URL("../src/components/studio/JobsScreen.tsx", import.meta.url), "utf8");
  assert.ok(s.includes("{!!thumbKey(memberId, scope, r) && ("), "지금 연결된 엔진의 완료 그림에만(Master msg_647602b44feb)");
  assert.ok(s.includes("sendToBanana(fetch, await engine.fetchArt(jobId), r.title, reencodeWebp)"));
  assert.ok(s.includes("회원님 저장공간에 포함됩니다"));
  assert.ok(s.includes("href={BANANA_HISTORY_URL}"));
});

test("200이어도 저장 번호(uuid)가 없으면 성공이 아님 — HTML·잘못된 JSON·번호 없음·이상한 값은 불확실, 재전송 0 (MacMini msg_c721121b29fb)", async () => {
  for (const [opts, body] of [[{ raw: "<html>login</html>" }, null], [{ raw: "{not json" }, null], [{}, {}], [{}, { id: 123 }], [{}, { id: "x" }], [{}, { ok: true }]]) {
    const f = fakeFetch(200, body, opts);
    const r = await sendToBanana(f.fetcher, png(500), "a", noShrink);
    assert.equal(r.ok, false, JSON.stringify(opts) + JSON.stringify(body));
    assert.equal(r.unsure, true);
    assert.match(r.error, /바나나 기록을 먼저 확인/);
    assert.equal(f.calls.length, 1);
  }
  assert.deepEqual(await sendToBanana(fakeFetch(200, { id: ID }).fetcher, png(500), "a", noShrink), { ok: true });
  const s = await readFile(new URL("../src/components/studio/JobsScreen.tsx", import.meta.url), "utf8");
  assert.ok(s.includes("if (res.unsure) setBananaSent(true);"), "불확실이면 기록 확인 링크를 보여 준다");
});
