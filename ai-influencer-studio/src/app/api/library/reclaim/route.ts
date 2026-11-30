import { NextResponse } from "next/server";
import { bearerOk } from "@/lib/assets/retention";
import { BUCKET } from "@/lib/historyStore";
import { handleReclaimRequest, reclaimEnabled } from "@/lib/library/reclaim";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 300;

// GET /api/library/reclaim — 캐릭터 저장 v2 임시 파일 회수(R2, 2026-11-30). 처리 규칙은 src/lib/library/reclaim.ts.
// ★ 스위치 AIF_LIBRARY_RECLAIM 이 정확히 "on"이 아니면 인증 뒤 { skipped: true }만 돌려준다(관리자 클라이언트·DB·저장소 호출 0).
//   예약 실행(vercel.json crons)은 등록하지 않았다 — Lab 응답 모양 확인과 운영 켜기 승인 때 함께 한다.
// 인증: `Authorization: Bearer <CRON_SECRET>` 한 가지(주소의 비밀값은 받지 않는다). 회원 로그인·회원 키를 쓰지 않는 운영 정리 작업이다.
export async function GET(req: Request) {
  const r = await handleReclaimRequest({
    enabled: reclaimEnabled(process.env),
    authorized: bearerOk(process.env.CRON_SECRET, req.headers.get("authorization")),
    getDeps: () => {
      const admin = createAdminClient();
      return {
        rpc: async (fn, args) => { const { data, error } = await admin.rpc(fn, args); if (error) throw new Error("rpc"); return data; },
        bucket: admin.storage.from(BUCKET),
        log: (m) => console.log(m),
      };
    },
  });
  return NextResponse.json(r.body, { status: r.status, headers: { "Cache-Control": "no-store" } });
}