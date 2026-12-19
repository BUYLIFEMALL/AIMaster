// 2026-12-10 주인님 지시: 이미지 생성 API 카드(fal.ai·Replicate·OpenAI) 위쪽의 '등록됨 · 버전 N' 배지는 없애고,
// 키 칸 아래 '등록됨' 버튼은 그대로 둔다. 미등록 카드의 '등록 안 됨' 표시는 버튼과 겹치지 않아 남긴다.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("이미지 생성 API 카드 상단 배지", () => {
  const source = readFileSync("components/admin/admin-style-dna-generation-settings.tsx", "utf8");
  it("등록됨 · 버전 배지가 없다", () => {
    expect(source).not.toContain("등록됨 · 버전 ${");
  });
  it("아래 등록 상태 버튼과 미등록 표시는 남는다", () => {
    expect(source).toContain('setting.configured && !showKey ? "등록됨" : "저장"');
    expect(source).toContain("{!setting.configured && <p");
    expect(source).toContain("등록 안 됨");
  });
});
