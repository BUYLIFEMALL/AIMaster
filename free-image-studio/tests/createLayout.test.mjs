// 이미지 생성 화면 배치 — AI 이미지 스튜디오 「이미지 생성 작업실」과 같은 Step 1 → Step 2 (2026-11-25 주인님 지시)
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (rel) => readFile(new URL(`../src/components/studio/${rel}`, import.meta.url), "utf8");

test("Step 1 생성기가 맨 위, Step 2 안에 그림 모델 카드·용도·화풍·비율·최종 프롬프트·시작", async () => {
  const s = await read("CreateScreen.tsx");
  const at = (t) => s.indexOf(t);
  assert.ok(at("<PromptGenerator") > 0 && at("<PromptGenerator") < at('id="step2-title"'), "Step 1이 Step 2보다 먼저");
  assert.ok(at('id="step2-title"') < at("그림 모델 선택") && at("그림 모델 선택") < at("1. 용도"));
  assert.ok(at("1. 용도") < at("4. 최종 프롬프트") && at("4. 최종 프롬프트") < at("▶ 일괄 시작"));
  assert.ok(at("그림 모델 선택") < at("세부 옵션(시드)"), "그림 모델은 세부 옵션 밖");
  assert.ok(!s.includes('<summary className="cursor-pointer text-sm font-bold">고급 설정</summary>'));
});

test("Step 1 생성기 — 펼친 큰 카드(접기 없음)·핵심 원칙·프리셋 격자·추천 아이디어·나만의 프롬프트·게시판 버튼", async () => {
  const g = await read("PromptGenerator.tsx");
  assert.ok(!g.includes("<details") && g.includes('aria-labelledby="step1-title"'));
  for (const t of ["AI 마스터 프롬프트 생성 핵심 원칙", "화풍 / 화법 프리셋 선택", "전용 추천 아이디어", "나만의 {style?.name} 프롬프트", "📝 프롬프트 게시판 관리", "Step 2 최종 프롬프트 칸에 넣기"]) assert.ok(g.includes(t), t);
});
