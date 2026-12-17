import { NextRequest, NextResponse } from "next/server";

import { checkProgramAccessApi } from "@/lib/access";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 30;

const s = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");

/**
 * POST 강의·컨설팅 문의 접수 → 운영 접수함(workflow_inquiries)에 회원 본인 소유로 저장 + 관리자 확인용.
 * 같은 requestId 는 한 번만 접수(두 번 눌러도 중복 저장 안 됨). 응답 { receipt }.
 */
export async function POST(req: NextRequest) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ message: access.error }, { status: access.status });

  let p: Record<string, unknown> = {};
  try {
    const parsed = await req.json();
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) p = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ message: "요청 형식이 올바르지 않아요." }, { status: 400 });
  }

  // 봇 덫(사람에겐 보이지 않는 칸). 값이 있으면 조용히 성공처럼 끝낸다(저장 안 함).
  if (s(p.website, 100)) return NextResponse.json({ receipt: "WF-RECEIVED" }, { status: 200 });

  const type = p.type === "lecture" ? "lecture" : "consulting";
  const contact = (p.contact && typeof p.contact === "object" ? p.contact : {}) as Record<string, unknown>;
  const name = s(contact.name, 60);
  const method = contact.method === "email" ? "email" : "tel";
  const value = s(contact.value, 120);
  const message = s(p.message, 4000);
  if (!name || !value) return NextResponse.json({ message: "이름과 연락처를 적어 주세요." }, { status: 400 });

  const caseIds = Array.isArray(p.caseIds) ? p.caseIds.filter((x): x is string => typeof x === "string").slice(0, 8) : [];
  const requestId = s(p.requestId, 64) || null;
  const detail = {
    organization: s(p.organization, 120),
    lecture: type === "lecture" && p.lecture && typeof p.lecture === "object" ? p.lecture : null,
    consulting: type === "consulting" && p.consulting && typeof p.consulting === "object" ? p.consulting : null,
  };

  const admin = createAdminClient();

  // 같은 requestId 로 이미 접수됐으면 그 접수번호를 그대로 돌려준다(두 번 저장 안 함).
  if (requestId) {
    const { data: prev } = await admin
      .from("workflow_inquiries")
      .select("receipt")
      .eq("user_id", access.user.id)
      .eq("request_id", requestId)
      .maybeSingle();
    const r = (prev as { receipt?: string } | null)?.receipt;
    if (r) return NextResponse.json({ receipt: r }, { status: 200 });
  }

  const now = new Date();
  const receipt = `WF-${now.toISOString().slice(2, 10).replace(/-/g, "")}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

  const { error } = await admin.from("workflow_inquiries").insert({
    user_id: access.user.id,
    request_id: requestId,
    receipt,
    type,
    contact_name: name,
    contact_method: method,
    contact_value: value,
    message,
    case_ids: caseIds,
    detail,
    status: "new",
  });
  if (error) {
    // 같은 회원·같은 requestId 가 거의 동시에 두 번 오면 unique 제약(23505)에 걸린다.
    // 이때는 실패가 아니라 "이미 접수됨"이므로, 먼저 들어간 행의 접수번호를 돌려준다(두 번 접수 안 됨).
    if (error.code === "23505" && requestId) {
      const { data: dup } = await admin
        .from("workflow_inquiries")
        .select("receipt")
        .eq("user_id", access.user.id)
        .eq("request_id", requestId)
        .maybeSingle();
      const r = (dup as { receipt?: string } | null)?.receipt;
      if (r) return NextResponse.json({ receipt: r }, { status: 200 });
    }
    console.error("[class-workflows wf-inquiry]", error.code ?? "");
    return NextResponse.json({ message: "접수하지 못했어요. 잠시 뒤 다시 눌러 주세요." }, { status: 502 });
  }
  return NextResponse.json({ receipt }, { status: 201 });
}
