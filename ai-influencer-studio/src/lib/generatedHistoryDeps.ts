import { createAdminClient } from "@/lib/supabase/admin";
import { createGeneratedHistory, type GeneratedHistory } from "@/lib/generatedHistory";
import { makeHistoryThumb } from "@/lib/historyThumb";
import { loadRetentionExemptIdsStrict } from "@/lib/retentionExempt";

/** 생성 경로가 쓰는 실제 저장 연결(서버 전용). 관리자 클라이언트는 확인·저장 때만 만든다 */
export function generatedHistory(): GeneratedHistory | undefined {
  return createGeneratedHistory({ getAdmin: createAdminClient, makeThumb: makeHistoryThumb, loadExemptIds: (admin) => loadRetentionExemptIdsStrict(admin) });
}
