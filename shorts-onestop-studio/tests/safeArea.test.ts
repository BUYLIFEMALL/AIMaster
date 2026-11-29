import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SAFE_SEGMENTS, SAFE_TOP, SAFE_BOTTOM, boxInSafeArea, captionBottom, captionInSafeArea, maxCaptionWidth, minSafeCaptionY, pointObscured, safeOverlayZones,
} from "../src/lib/safeArea.ts";

test("공통 안전 영역은 두 구간: 위 288~840·x 120~888, 아래 840~1248·x 120~780", () => {
  assert.deepEqual(SAFE_SEGMENTS.map((s) => ({ ...s })), [
    { top: 288, bottom: 840, left: 120, right: 888 },
    { top: 840, bottom: 1248, left: 120, right: 780 },
  ]);
  assert.equal(SAFE_TOP, 288);
  assert.equal(SAFE_BOTTOM, 1248);
});

test("아래 구간의 x 780~888은 가리는 영역이다(회귀: 사각형 하나 right=888)", () => {
  for (const x of [780, 800, 850, 887]) for (const y of [840, 1000, 1247]) assert.equal(pointObscured(x, y), true, `${x},${y}`);
  assert.equal(pointObscured(779, 1000), false);
  assert.equal(boxInSafeArea({ left: 300, right: 850, top: 900, bottom: 1000 }), false);
  assert.equal(boxInSafeArea({ left: 300, right: 780, top: 900, bottom: 1000 }), true);
});

test("위 구간은 오른쪽 한계 888을 그대로 쓴다", () => {
  for (const x of [780, 850, 887]) assert.equal(pointObscured(x, 500), false, `${x}`);
  assert.equal(pointObscured(888, 500), true);
  assert.equal(boxInSafeArea({ left: 300, right: 888, top: 400, bottom: 800 }), true);
  assert.equal(boxInSafeArea({ left: 300, right: 889, top: 400, bottom: 800 }), false);
});

test("구간 경계(840)를 걸치는 상자는 더 좁은 아래 구간 한계를 함께 지켜야 한다", () => {
  assert.equal(boxInSafeArea({ left: 300, right: 850, top: 800, bottom: 841 }), false);
  assert.equal(boxInSafeArea({ left: 300, right: 850, top: 800, bottom: 840 }), true); // 아래 끝이 경계와 같으면 아래 구간에 안 걸침
  assert.equal(boxInSafeArea({ left: 300, right: 780, top: 800, bottom: 900 }), true);
  // 자막 가운데가 경계(840) 근처 → 최대 너비는 아래 구간 기준 480
  assert.equal(maxCaptionWidth(1080, 1), 480);
});

test("미리보기 빨간 칠과 판정이 모든 점에서 일치한다", () => {
  const zones = safeOverlayZones(1080, 1920);
  const painted = (x: number, y: number) => zones.some(([zx, zy, w, h]) => x >= zx && x < zx + w && y >= zy && y < zy + h);
  for (let y = 0; y < 1920; y += 8) for (let x = 0; x < 1080; x += 6) assert.equal(painted(x, y), pointObscured(x, y), `${x},${y}`);
  for (const [x, y] of [[780, 840], [779, 839], [888, 839], [887, 839], [120, 288], [119, 1247], [779, 1247], [779, 1248]]) assert.equal(painted(x, y), pointObscured(x, y), `${x},${y}`);
});

test("자막 최대 너비: 아래 구간 480, 위 구간 696, 세로로 벗어나면 0", () => {
  assert.equal(maxCaptionWidth(minSafeCaptionY(1), 1), 480);
  assert.equal(maxCaptionWidth(1320, 1), 696);
  assert.equal(maxCaptionWidth(380, 1), 0);
  assert.equal(captionInSafeArea(minSafeCaptionY(1), 1, 480), true);
  assert.equal(captionInSafeArea(minSafeCaptionY(1), 1, 482), false);
  assert.equal(captionInSafeArea(1320, 1, 696), true);
});

test("기본 자막 y=380·520은 아래쪽에 가리고, 최소 안전 y부터 통과(세로)", () => {
  assert.equal(captionBottom(380, 1), 1587);
  assert.equal(captionInSafeArea(380, 1), false);
  assert.equal(captionInSafeArea(520, 1), false);
  const min = minSafeCaptionY(1);
  assert.equal(min, 719);
  assert.equal(captionInSafeArea(min, 1), true);
  assert.equal(captionInSafeArea(min - 1, 1), false);
});

test("자막을 키우면 최소 안전 y도 올라간다", () => {
  assert.ok(minSafeCaptionY(1.6) > minSafeCaptionY(1));
  assert.equal(captionInSafeArea(minSafeCaptionY(1.6), 1.6), true);
});
