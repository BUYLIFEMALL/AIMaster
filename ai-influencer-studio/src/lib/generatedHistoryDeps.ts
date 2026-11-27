import { createAdminClient } from "@/lib/supabase/admin";
import { createGeneratedHistory, type GeneratedHistory } from "@/lib/generatedHistory";
import { createHistoryPhotoGate } from "@/lib/historyStore";
import { makeHistoryThumb } from "@/lib/historyThumb";
import { loadRetentionExemptIdsStrict } from "@/lib/retentionExempt";
import { buildInfluencerPrompt } from "@/lib/influencer-engine";
import type { InfluencerConfig } from "@/types/influencer";

/** 생성 경로가 쓰는 실제 저장 연결(서버 전용). 관리자 클라이언트는 확인·저장 때만 만든다 */
export function generatedHistory(): GeneratedHistory | undefined {
  return createGeneratedHistory({ getAdmin: createAdminClient, getPhotoGate: createHistoryPhotoGate, makeThumb: makeHistoryThumb, loadExemptIds: (admin) => loadRetentionExemptIdsStrict(admin), promptOf: (c) => buildInfluencerPrompt(c as unknown as InfluencerConfig) });
}
