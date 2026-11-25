import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadExtensionDevices } from "@/lib/extensionDevices";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

const reply = (body: Record<string, unknown>, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

// 2026-11-25 (EXT-DEVICE-STATUS 1안): 설정 화면 「연결된 확장」 — 로그인 회원 본인의 연결 완료 확장만,
// 일반 이름·마지막 확인만 돌려준다(토큰·연결 번호·저장된 기기 이름·발급 시각 없음, 최대 20개 + 넘침 여부). 회원 id는 세션에서만.
export async function GET() {
  try {
    const access = await checkProgramAccessApi();
    if (!access.allowed) return reply({ error: access.error }, access.status);
    const result = await loadExtensionDevices(createAdminClient(), access.userId, Date.now());
    if (!result.ok) return reply({ error: "연결된 확장을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요." }, 503);
    return reply({ devices: result.devices, more: result.more });
  } catch {
    return reply({ error: "연결된 확장을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요." }, 500);
  }
}
