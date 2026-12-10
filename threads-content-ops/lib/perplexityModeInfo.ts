// 2026-12-06 Master msg_739d78b2a3a2: 이 앱의 기본(저장값 "sonar") 수집은 공식 Agent API(/v1/agent)로 바뀌었다.
// 공용 사본 perplexityModels.ts(기준 ai-auto-blog)는 아직 옛 Sonar 경로를 쓰는 다른 앱과 같이 쓰므로 직접 고치지 않고,
// 이 앱 화면에서 보이는 기본 항목 이름·비용 안내만 여기서 덮어쓴다(공용 코드 규칙: 다르게 할 것은 호출하는 쪽에서).
// 저장 mode 식별자 "sonar"는 기존 회원 설정 호환을 위해 그대로 둔다.
import { PERPLEXITY_MODE_INFO as SHARED_MODE_INFO, type PerplexityMode } from "@/threads-content-ops/lib/perplexityModels";

export const PERPLEXITY_MODE_INFO: Record<PerplexityMode, { label: string; cost: string }> = {
  ...SHARED_MODE_INFO,
  sonar: {
    label: "기본(Perplexity Agent API)",
    cost: "회원 본인 Perplexity 키로 Agent API를 수집 1번에 1회 부릅니다(답변 길이 상한 2,000토큰, 자동 재시도 없음). 요금은 Perplexity 가격표를 따르며 예전 Sonar 방식과 다를 수 있습니다. 정리 단계는 회원 OpenAI 요금입니다.",
  },
};
