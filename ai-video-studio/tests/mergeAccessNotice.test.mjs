// 영상 합치기 이용권 안내 판정(2026-11-25, Master msg_ee02fd6dbe84 A안)
import test from "node:test";
import assert from "node:assert/strict";
import { MERGE_ACCESS_PATH, VIDEO_STUDIO_PRODUCT_URL, shouldShowMergeAccessNotice } from "../lib/edit/mergeAccessNotice.ts";

test("이용권 없음 + /edit 정상 asset → 안내", () => {
  assert.equal(shouldShowMergeAccessNotice("none", "/edit?asset=abc-123"), true);
  assert.equal(shouldShowMergeAccessNotice("none", "/edit/?asset=abc"), true);
  assert.equal(shouldShowMergeAccessNotice("none", "/edit?asset=" + "a".repeat(120)), true);
});

test("다른 사유는 기존 흐름 그대로", () => {
  for (const reason of ["suspended", "phone_required", "not_found", "admin", "active_subscription", "individual_grant", "no_restriction", "grade"]) {
    assert.equal(shouldShowMergeAccessNotice(reason, "/edit?asset=abc"), false, reason);
  }
});

test("다른 경로·비정상 asset은 기존 흐름 그대로", () => {
  assert.equal(shouldShowMergeAccessNotice("none", "/edit"), false);
  assert.equal(shouldShowMergeAccessNotice("none", "/edit?asset="), false);
  assert.equal(shouldShowMergeAccessNotice("none", "/edit?asset=%20%20"), false);
  assert.equal(shouldShowMergeAccessNotice("none", "/edit?asset=" + "a".repeat(121)), false);
  assert.equal(shouldShowMergeAccessNotice("none", "/create?asset=abc"), false);
  assert.equal(shouldShowMergeAccessNotice("none", "/edit/projects?asset=abc"), false);
  assert.equal(shouldShowMergeAccessNotice("none", "/library"), false);
  assert.equal(shouldShowMergeAccessNotice("none", null), false);
  assert.equal(shouldShowMergeAccessNotice("none", ""), false);
});

test("외부 주소 모양이어도 경로로만 판정", () => {
  assert.equal(shouldShowMergeAccessNotice("none", "//evil.example/edit?asset=abc"), false);
});

test("새 경로에 자산·회원 정보·돌아갈 주소를 싣지 않음", () => {
  assert.equal(MERGE_ACCESS_PATH, "/merge-access");
  assert.ok(!MERGE_ACCESS_PATH.includes("?"));
  assert.equal(VIDEO_STUDIO_PRODUCT_URL, "https://www.buylife.xyz/programs/ai-video-studio");
});
