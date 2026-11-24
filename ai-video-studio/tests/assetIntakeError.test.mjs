// 「영상 합치기」 /edit?asset= 받기 실패 안내(2026-11-25, Mac 결합 검수 msg_dbcec916692f)
import test from "node:test";
import assert from "node:assert/strict";
import { ASSET_FALLBACK_GUIDE, ASSET_FETCH_FAILED, assetIntakeError } from "../lib/edit/assetIntakeError.ts";

const SERVER_500 = "영상을 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.";
const SERVER_404 = "영상을 가져오지 못했습니다. 내 영상이 아니거나 지워졌을 수 있습니다. 원래 화면에서 MP4를 내려받아 「영상 넣기」로 넣어 주세요.";

test("500 서버 문구에 MP4 내려받기 대체 안내를 붙인다", () => {
  const msg = assetIntakeError(500, false, { error: SERVER_500 });
  assert.equal(msg, `${SERVER_500} ${ASSET_FALLBACK_GUIDE}`);
});

test("500인데 문구가 없거나 빈 문자열이어도 대체 안내가 나온다", () => {
  for (const data of [{}, { error: "" }, { error: "  " }]) {
    const msg = assetIntakeError(500, false, data);
    assert.ok(msg?.includes("MP4를 내려받아"), msg ?? "null");
  }
  assert.ok(assetIntakeError(503, false, {})?.includes(ASSET_FALLBACK_GUIDE));
});

test("이미 대체 안내가 있는 500 문구는 두 번 붙이지 않는다", () => {
  const msg = assetIntakeError(500, false, { error: SERVER_404 });
  assert.equal(msg, SERVER_404);
});

test("404는 서버 문구를 그대로 쓴다(기존 동작)", () => {
  assert.equal(assetIntakeError(404, false, { error: SERVER_404 }), SERVER_404);
  assert.equal(assetIntakeError(404, false, {}), ASSET_FETCH_FAILED);
});

test("성공(200 + 주소)은 오류가 아니다", () => {
  assert.equal(assetIntakeError(200, true, { url: "https://x/signed.mp4", title: "t" }), null);
});

test("200인데 주소가 없으면 기본 안내", () => {
  assert.equal(assetIntakeError(200, true, {}), ASSET_FETCH_FAILED);
});

test("연결 오류 기본 문구에도 대체 안내가 있다", () => {
  assert.ok(ASSET_FETCH_FAILED.includes(ASSET_FALLBACK_GUIDE));
});
