// 히스토리 원본 저장 시험(모의) — 2026-11-23, CC-SNS-01, 주인님 「원본 그대로 저장되게 하고 싶은데」.
// 운영 DB·저장소·네트워크 0. ★ 이 시험으로 알 수 없는 것: 실제 브라우저의 전송·내려받기, 플랫폼 본문 한도의 정확한 바이트.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { importHistoryStore } from "./helpers/importHistoryStore.mjs";
import { originalForHistory, HISTORY_ORIGINAL_MAX_BYTES } from "../src/lib/historyImage.ts";

const { postHistory, MAX_IMAGE_BYTES } = await importHistoryStore();

const U = "11111111-1111-1111-1111-111111111111";
const HEAD = {
  png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  jpeg: [0xff, 0xd8, 0xff, 0xe0],
  webp: [...Buffer.from("RIFF"), 0, 0, 0, 0, ...Buffer.from("WEBP")],
};
const bytesOf = (kind, size = 64) => {
  const b = Buffer.alloc(size, 7);
  Buffer.from(HEAD[kind]).copy(b);
  return b;
};
const urlOf = (mime, bytes) => `data:${mime};base64,${bytes.toString("base64")}`;

function fake() {
  const uploads = [];
  const q = { insert: () => q, select: () => q, eq: () => q, order: () => q, single: async () => ({ data: { created_at: "2026-11-23T00:00:00.000Z" }, error: null }) };
  const storage = { from: () => ({
    upload: async (path, bytes, opts) => { uploads.push({ path, bytes, opts }); return { error: null }; },
    createSignedUrl: async (p) => ({ data: { signedUrl: "https://signed/" + p } }),
  }) };
  return { uploads, admin: { from: () => q, storage } };
}
const save = (f, image) => postHistory({ admin: f.admin, userId: U, loadExemptIds: async () => new Set([U]) }, { image }, () => "id-1");

test("서버: PNG·JPEG·WebP를 받은 바이트 그대로, 제 확장자·형식으로 저장한다", async () => {
  for (const [kind, mime, ext] of [["png", "image/png", "png"], ["jpeg", "image/jpeg", "jpg"], ["webp", "image/webp", "webp"]]) {
    const f = fake();
    const bytes = bytesOf(kind, 4096);
    const r = await save(f, urlOf(mime, bytes));
    assert.equal(r.status, 200, kind);
    assert.equal(f.uploads[0].path, `${U}/history/id-1.${ext}`);
    assert.equal(f.uploads[0].opts.contentType, mime);
    assert.ok(bytes.equals(Buffer.from(f.uploads[0].bytes)), `${kind} 바이트가 바뀌었다`);
  }
});

test("서버: 선언한 형식과 실제 서명이 다르거나 모르는 형식·상한 초과면 쓰기 전에 거절", async () => {
  for (const image of [
    urlOf("image/png", bytesOf("jpeg")), urlOf("image/webp", bytesOf("png")), urlOf("image/jpeg", Buffer.from("<html>x</html>")),
    urlOf("image/svg+xml", Buffer.from("<svg/>")), urlOf("image/png", bytesOf("png", MAX_IMAGE_BYTES + 1)), "https://x/y.png",
  ]) {
    const f = fake();
    assert.equal((await save(f, image)).status, 400);
    assert.equal(f.uploads.length, 0);
  }
});

test("서버: 상한과 같은 크기는 통과", async () => {
  const f = fake();
  assert.equal((await save(f, urlOf("image/png", bytesOf("png", MAX_IMAGE_BYTES)))).status, 200);
});

test("화면: 상한 안의 생성 결과는 글자 하나 바꾸지 않고 보낸다", () => {
  for (const [kind, mime] of [["png", "image/png"], ["jpeg", "image/jpeg"], ["webp", "image/webp"]]) {
    const src = urlOf(mime, bytesOf(kind, 4096));
    assert.equal(originalForHistory(src), src);
  }
  const edge = urlOf("image/png", bytesOf("png", HISTORY_ORIGINAL_MAX_BYTES));
  assert.equal(originalForHistory(edge), edge);
});

test("화면: 원본으로 보낼 수 없는 것만 null(그때만 줄인 사본)", () => {
  for (const v of ["https://x/y.png", "blob:abc", urlOf("image/heic", bytesOf("png")), urlOf("image/png", bytesOf("png", HISTORY_ORIGINAL_MAX_BYTES + 1)), "", null, 3]) {
    assert.equal(originalForHistory(v), null);
  }
  assert.equal(HISTORY_ORIGINAL_MAX_BYTES, MAX_IMAGE_BYTES, "화면과 서버 상한이 같다");
});

test("연결: 히스토리는 원본을 먼저 쓰고, 대체 사본은 긴 변 1920", () => {
  const studio = readFileSync(new URL("../src/components/InfluencerStudio.tsx", import.meta.url), "utf8");
  assert.match(studio, /originalForHistory\(imageSrc\) \?\? \(await toHistoryJpeg\(imageSrc\)\)/);
  assert.match(studio, /const HISTORY_FALLBACK_EDGE = 1920;/);
});
