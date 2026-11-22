// 히스토리 사진 보정 시험(모의) — 2026-11-23, CC-SNS-01, 주인님 「히스토리에서 불러온 사진도 바로 보정할 수 있게」.
// 네트워크·저장소·브라우저 0. ★ 이 시험으로 알 수 없는 것: 실제 캔버스 축소, 실제 서명 주소의 CORS·만료.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadHistoryImage, historyObjectPath, HISTORY_LOAD_MAX_BYTES } from "../src/lib/historyImage.ts";
import { prepareLastResultForRefine, HISTORY_REFINE_MESSAGE } from "../src/lib/referenceImage.ts";

const ORIGIN = "https://proj.supabase.co";
const PATH = "/storage/v1/object/sign/aif-history/11111111-1111-1111-1111-111111111111/history/a.png";
const OLD = `${ORIGIN}${PATH}?token=old`;
const FRESH = `${ORIGIN}${PATH}?token=fresh`;
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const img = (type = "image/png") => new Response(PNG, { status: 200, headers: { "Content-Type": type } });

function net(respond) {
  const calls = [];
  return { calls, fetchImpl: async (url) => { calls.push(String(url)); return respond(String(url)); } };
}
const list = (...urls) => new Response(JSON.stringify({ items: urls.map((imageUrl) => ({ imageUrl })) }), { status: 200 });

test("주소: 우리 프로젝트의 히스토리 버킷만", () => {
  assert.equal(historyObjectPath(OLD, ORIGIN), PATH);
  for (const bad of [`https://evil.example${PATH}`, `${ORIGIN}/storage/v1/object/sign/aif-assets/u/a.png`, `${ORIGIN}/storage/v1/object/sign/aif-history/../aif-assets/a.png`, "data:image/png;base64,AA", "", null])
    assert.equal(historyObjectPath(bad, ORIGIN), null, String(bad));
  assert.equal(historyObjectPath(OLD, ""), null);
});

test("받기: 살아 있는 주소는 한 번", async () => {
  const n = net(() => img());
  const r = await loadHistoryImage(OLD, { origin: ORIGIN, fetchImpl: n.fetchImpl });
  assert.equal(r.size, PNG.length); assert.deepEqual(n.calls, [OLD]);
});

test("만료: 내 목록에서 같은 파일의 새 주소를 받아 한 번 더", async () => {
  const n = net((u) => (u === OLD ? new Response("", { status: 400 }) : u === "/api/history" ? list("https://x/other.png", FRESH) : img()));
  const r = await loadHistoryImage(OLD, { origin: ORIGIN, fetchImpl: n.fetchImpl });
  assert.equal(r.type, "image/png"); assert.deepEqual(n.calls, [OLD, "/api/history", FRESH]);
});

test("만료: 목록에 없거나 목록을 못 받으면 null, 다른 파일로 대신하지 않는다", async () => {
  for (const answer of [() => list(`${ORIGIN}${PATH.replace("a.png", "b.png")}?token=x`), () => new Response("", { status: 500 })]) {
    const n = net((u) => (u === "/api/history" ? answer() : new Response("", { status: 400 })));
    assert.equal(await loadHistoryImage(OLD, { origin: ORIGIN, fetchImpl: n.fetchImpl }), null);
    assert.equal(n.calls.length, 2);
  }
});

test("거절: 남의 주소는 요청 0, 그림이 아니거나 상한 초과면 null", async () => {
  let n = net(() => img());
  assert.equal(await loadHistoryImage("https://evil.example/a.png", { origin: ORIGIN, fetchImpl: n.fetchImpl }), null);
  assert.equal(n.calls.length, 0);
  for (const res of [() => img("text/html"), () => ({ ok: true, blob: async () => ({ type: "image/png", size: HISTORY_LOAD_MAX_BYTES + 1 }) })]) {
    n = net((u) => (u === "/api/history" ? list() : res()));
    assert.equal(await loadHistoryImage(OLD, { origin: ORIGIN, fetchImpl: n.fetchImpl }), null);
  }
  assert.equal(HISTORY_LOAD_MAX_BYTES, 40 * 1024 * 1024);
});

test("보정 준비: 히스토리 사진을 보낼 수 있는 data URL로, 못 받으면 안내", async () => {
  globalThis.FileReader = class {
    readAsDataURL(blob) {
      blob.arrayBuffer().then((b) => { this.result = `data:${blob.type};base64,${Buffer.from(b).toString("base64")}`; this.onloadend(); });
    }
  };
  try {
    const r = await prepareLastResultForRefine(OLD, async () => new Blob([PNG], { type: "image/png" }));
    assert.deepEqual(r, { ok: true, dataUrl: `data:image/png;base64,${PNG.toString("base64")}` });
    assert.deepEqual(await prepareLastResultForRefine(OLD, async () => null), { ok: false, message: HISTORY_REFINE_MESSAGE });
    assert.deepEqual(await prepareLastResultForRefine(OLD), { ok: false, message: HISTORY_REFINE_MESSAGE });
  } finally { delete globalThis.FileReader; }
});

test("연결: 사진을 기다리는 동안 버튼을 잠근다(중복 과금 방지)", () => {
  const s = readFileSync(new URL("../src/components/InfluencerStudio.tsx", import.meta.url), "utf8");
  const lock = s.indexOf("보정 사진을 준비하는 동안 잠근다");
  const wait = s.indexOf("await prepareLastResultForRefine(");
  assert.ok(lock > 0 && wait > lock);
});
