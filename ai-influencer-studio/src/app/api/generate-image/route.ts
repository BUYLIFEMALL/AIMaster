import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { getUserGeminiApiKey, getUserHostedApiKey, getUserOpenAIApiKey } from "@/lib/apiKeys";
import { generateInfluencerImage } from "@/lib/gemini";
import { createAdminClient } from "@/lib/supabase/admin";
import { AIF_ASSETS_MODE, handleGenerateImagePost } from "@/lib/assets/generation";
import { ASSET_BUCKET } from "@/lib/assets/paths";
import { checkImageSelection } from "@/lib/imageModels";
import { generatedHistory } from "@/lib/generatedHistoryDeps";
import { assetsModeForUser } from "@/lib/assets/shadowGate";
import type { InfluencerConfig } from "@/types/influencer";

export const maxDuration = 300; // 2026-10-18: Pro 이미지 모델 시간 초과 방지(60 → 300초)

// 2026-11-18 W01c: 본문을 3MiB까지만 읽고(초과 413), 참고 이미지 형식·크기를 검사한 뒤에만 유료 생성을 부른다 — src/lib/referenceImage.ts
// 2026-11-18 W01-A1: 처리 순서는 src/lib/assets/generation.ts. 원본 저장 모드(AIF_ASSETS_MODE)는 서버 상수이고 지금은 "off" —
//   off에서는 아래 getAssetDeps가 불리지 않아 관리자 클라이언트·저장소·DB 함수 호출이 생기지 않고, 응답은 예전과 같다.
export async function POST(req: Request) {
  const r = await handleGenerateImagePost(req, {
    mode: AIF_ASSETS_MODE,
    // 시험 계정 한정 shadow(2026-11-28): 인증된 회원 ID가 서버 설정의 시험 ID와 정확히 같을 때만(src/lib/assets/shadowGate.ts)
    modeFor: (userId) => assetsModeForUser(AIF_ASSETS_MODE, userId, process.env),
    checkAccess: checkProgramAccessApi,
    // 고른 모델의 회사 키만(2026-11-20 R3 3-A): OpenAI를 골랐으면 본인 OpenAI 키, 그 밖은 지금처럼 본인 Gemini 키. 다른 키로 대신하지 않는다
    getApiKey: (userId, provider) => (provider === "openai" ? getUserOpenAIApiKey(userId) : provider === "replicate" || provider === "fal" ? getUserHostedApiKey(userId, provider) : getUserGeminiApiKey(userId)),
    generate: (apiKey, config) => generateInfluencerImage(apiKey, config as unknown as InfluencerConfig),
    // 2026-11-20(R3 1단계): 이미지 모델 선택을 키 조회 전에 검사 — 허용 목록 밖·모델이 받지 않는 화질이면 400, 키 조회·생성 0
    precheckConfig: (config) => {
      const c = checkImageSelection(config);
      return c.ok ? c : { ok: false, status: 400, body: { error: c.message, code: c.code } };
    },
    // 2026-11-23: 생성 전 용량 확인 + 생성 직후 히스토리에 원본 저장(40MB까지). 원본 자산 스위치(off)와는 별개
    history: generatedHistory(),
    // shadow일 때만 실행 시점에 만든다(지연 생성)
    getAssetDeps: () => {
      const admin = createAdminClient();
      return { rpc: (fn, args) => admin.rpc(fn, args), storage: admin.storage.from(ASSET_BUCKET) };
    },
  });
  return NextResponse.json(r.body, { status: r.status });
}
