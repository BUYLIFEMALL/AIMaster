// 매뉴얼 4단계 그림 카드 시험 — 2026-11-23, CC-SNS-01, 주인님 「페르소나 → 생성 → 글 → 올리기 4단계 그림 카드」.
// ★ 이 시험으로 알 수 없는 것: 실제 화면 모양(ego로 따로 확인).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { GUIDE_FLOW } = await import("../src/lib/guideFlow.ts").catch(() => ({}));
const guide = readFileSync(new URL("../src/components/GuideView.tsx", import.meta.url), "utf8");

test("네 단계가 페르소나 → 생성 → 글 → 올리기 순서", () => {
  assert.deepEqual(GUIDE_FLOW.map((s) => s.key), ["persona", "create", "write", "post"]);
});

test("단계마다 따라 할 상세 안내와 이동할 화면이 있다", () => {
  for (const s of GUIDE_FLOW) {
    assert.ok(s.details.length >= 3, s.key);
    assert.ok(["library", "studio", "gallery", "settings"].includes(s.go), s.key);
  }
});

test("매뉴얼이 그림 카드를 그린다", () => {
  assert.match(guide, /<GuideFlow /);
});

test("예약 기본값·연결 위치의 낡은 안내가 남아 있지 않다", () => {
  for (const stale of ["기본값은 사이트가 5분마다", "기본 방식은 예약 시각 뒤 5분", "INSTA에서 연결하기", "설정에서 본인 인스타그램 계정을 한 번 연결해요"]) {
    assert.equal(guide.includes(stale), false, stale);
  }
});

// 주인님 2026-11-23 「API키등록쪽에 다 모여 있어」
test("매뉴얼 머리에 키 콘솔 바로가기를 두지 않는다", () => {
  assert.equal(guide.includes("Gemini 키 콘솔"), false);
});
