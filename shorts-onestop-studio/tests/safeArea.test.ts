import { test } from "node:test";
import assert from "node:assert/strict";
import { SAFE_AREA, captionBottom, captionInSafeArea, minSafeCaptionY } from "../src/lib/safeArea.ts";

test("공통 안전 영역은 세 플랫폼 교집합(288~1248, 120~888)", () => {
  assert.deepEqual({ ...SAFE_AREA }, { top: 288, bottom: 1248, left: 120, right: 888 });
});

test("기본 자막 y=380·520은 아래쪽에 가리고, 최소 안전 y부터 통과", () => {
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
