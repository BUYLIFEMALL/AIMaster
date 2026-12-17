import { createClient as createSupabaseClient } from "@supabase/supabase-js";

// 권한 판정·회원 키 조회 전용(서버). 서버 키: 새 이름 → 없거나 공백이면 기존 이름.
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SECRET_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) throw new Error("Supabase 서버 환경변수가 설정되지 않았습니다.");
  return createSupabaseClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
}
