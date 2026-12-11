// 30일 보관 기준 판정 시험 — 플랜 docs/PLAN_20261211_RETENTION_30D.md
// 실행: npm run test:retention (Node가 .ts를 바로 읽음, AI·DB 호출 없음)
import test from "node:test";
import assert from "node:assert/strict";
import {
  COMMENT_RETENTION_DAYS,
  commentRetentionCutoff,
  retentionAgeOf,
} from "../lib/comments/retention.ts";

const NOW = new Date("2026-12-11T00:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;

test("보관 기간은 30일", () => {
  assert.equal(COMMENT_RETENTION_DAYS, 30);
});

test("기준 시각은 지금에서 정확히 30일 전", () => {
  assert.equal(commentRetentionCutoff(NOW).toISOString(), "2026-11-11T00:00:00.000Z");
});

test("30일 안의 댓글은 보관 대상", () => {
  assert.equal(retentionAgeOf(new Date(NOW.getTime() - 29 * DAY).toISOString(), NOW), "within");
  assert.equal(retentionAgeOf(NOW.toISOString(), NOW), "within");
});

test("정확히 30일째는 아직 보관, 1밀리초라도 넘으면 만료", () => {
  assert.equal(retentionAgeOf(new Date(NOW.getTime() - 30 * DAY).toISOString(), NOW), "within");
  assert.equal(retentionAgeOf(new Date(NOW.getTime() - 30 * DAY - 1).toISOString(), NOW), "expired");
});

test("시간대가 붙은 시각도 같은 순간으로 판정", () => {
  // 2026-11-10T23:00:00+09:00 = 2026-11-10T14:00:00Z → 30일 넘음
  assert.equal(retentionAgeOf("2026-11-10T23:00:00+09:00", NOW), "expired");
  // 2026-11-11T10:00:00+09:00 = 2026-11-11T01:00:00Z → 30일 안
  assert.equal(retentionAgeOf("2026-11-11T10:00:00+09:00", NOW), "within");
});

test("작성 시각이 없거나 읽을 수 없으면 「모름」 — 만료로 단정하지 않음", () => {
  assert.equal(retentionAgeOf(null, NOW), "unknown");
  assert.equal(retentionAgeOf(undefined, NOW), "unknown");
  assert.equal(retentionAgeOf("", NOW), "unknown");
  assert.equal(retentionAgeOf("날짜 아님", NOW), "unknown");
});
