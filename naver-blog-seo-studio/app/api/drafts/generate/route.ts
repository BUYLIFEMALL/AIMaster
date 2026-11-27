import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { resolveApiKey } from "@/lib/apiKeys";
import { generateSeoDraft, SEO_STRATEGY_NAMES } from "@/lib/ai/generator";
import { generatedModelRecord, isContentProvider, resolveContentModel } from "@/lib/ai/contentModels";
import { resolveSeoPersona } from "@/lib/ai/personas";
import { purgeExpiredDrafts } from "@/lib/draftRetention";
import { isApproved, type GroundPoint, type ResearchSource } from "@/lib/grounding";
import type { DraftGrounding } from "@/lib/ai/groundingPrompt";
import { readDraftLength } from "@/lib/lengthPlan";
import { readStyleStrength } from "@/lib/styleStrength";
import { readNarrativeStructure } from "@/lib/narrativeStructure";
import { styleEnding, isStyleApproved, type StyleEnding, type StyleProfile } from "@/lib/style";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { isUuid, loadCollected, markCollectedUsed, SourceError } from "@/lib/collector/collectedMaterials";
import { MEMBER_MISMATCH_MESSAGE, expectedMemberBlocked } from "@/lib/collector/expectedMember";
import { sameOrigin } from "@/lib/requestGuard";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// v1.74: 화면·생성기와 같은 목록을 씁니다(예전 옛 이름 목록 때문에 홈판 스토리·인사이트 엣지가 항상 거부됐음).
const strategies = new Set(SEO_STRATEGY_NAMES);
const EXPERIENCE_NOTE_MAX = 1_500;

export async function POST(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const input = await request.json().catch(() => null) as { topic?: string; keywords?: string; strategy?: string; selectedTitle?: string; personaId?: string; customPersona?: string; sourceContext?: string; provider?: unknown; model?: unknown; experienceNote?: unknown; naturalStyle?: unknown; includeFaq?: unknown; researchId?: unknown; styleId?: unknown; length?: unknown; styleStrength?: unknown; structure?: unknown; materialId?: unknown } | null;
  const experienceNote = typeof input?.experienceNote === "string" ? input.experienceNote.trim() : "";
  if (experienceNote.length > EXPERIENCE_NOTE_MAX) return NextResponse.json({ error: `내 실제 경험은 ${EXPERIENCE_NOTE_MAX.toLocaleString("ko-KR")}자 이내로 입력해주세요.` }, { status: 400 });
  const options = { experienceNote: experienceNote || undefined, naturalStyle: input?.naturalStyle === true, includeFaq: input?.includeFaq === true, length: readDraftLength(input?.length) };
  const topic = input?.topic?.trim() ?? "";
  const strategy = input?.strategy?.trim() ?? "";
  const provider = isContentProvider(input?.provider) ? input.provider : "openai";
  const keywords = (input?.keywords ?? "").split(",").map((keyword) => keyword.trim()).filter(Boolean).slice(0, 10);
  // 2026-11-28 글 수집: materialId(글감 번호)가 있으면 화면이 보낸 sourceContext는 쓰지 않고, 서버가 본인·만료 전 글감을 다시 읽어 만든다(없으면 기존 경로 그대로).
  const hasMaterial = input?.materialId !== undefined && input?.materialId !== null && input?.materialId !== "";
  if (hasMaterial && !isUuid(input?.materialId)) return NextResponse.json({ code: "bad_source", error: "글감을 다시 선택해주세요." }, { status: 400 });
  const materialId = hasMaterial ? (input?.materialId as string) : null;
  // 2026-11-28 Master msg_735276860144: 글감 원고(새 쓰기 경로)만 — 다른 사이트 요청은 403, 화면이 확인한 회원(x-expected-member)이 없거나 다르면 409.
  // 서버 클라이언트·키 조회·AI 호출·저장보다 먼저 끝낸다. materialId가 없는 기존 생성 흐름에는 적용하지 않는다(회귀 금지).
  if (materialId && !sameOrigin(request)) return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 403 });
  if (materialId && expectedMemberBlocked(request, access.user.id, true)) return NextResponse.json({ code: "member_mismatch", error: MEMBER_MISMATCH_MESSAGE }, { status: 409 });
  const sourceContext = materialId ? undefined : input?.sourceContext?.trim().slice(0, 2_000) || undefined;
  if (!topic || topic.length > 300) return NextResponse.json({ error: "주제를 1~300자로 입력해주세요." }, { status: 400 });
  if (!strategies.has(strategy)) return NextResponse.json({ error: "지원하지 않는 글쓰기 전략입니다." }, { status: 400 });
  let persona;
  try { persona = resolveSeoPersona(input?.personaId, input?.customPersona); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "페르소나 설정이 올바르지 않습니다." }, { status: 400 }); }

  const supabase = await createClient();
  await purgeExpiredDrafts(supabase, access.user.id);
  // BLC-08a: 「자료부터 집필」 — researchId가 있을 때만. 승인·지문이 맞는 본인 자료의 남긴 근거만 쓴다(없으면 기존 경로 그대로).
  let grounding: DraftGrounding | undefined;
  let groundingRecord: Record<string, unknown> | undefined;
  if (input?.researchId !== undefined) {
    const researchId = typeof input.researchId === "string" ? input.researchId : "";
    const { data: research } = researchId ? await supabase.from("naver_blog_seo_research").select("id, keyword, sources, points, angle, approved_at, approval_hash")
      .eq("id", researchId).eq("user_id", access.user.id).maybeSingle() : { data: null };
    if (!research) return NextResponse.json({ error: "선택한 내 자료를 찾지 못했습니다. 자료가 30일이 지나 삭제됐을 수 있습니다." }, { status: 404 });
    if (!isApproved(research)) return NextResponse.json({ code: "RESEARCH_NOT_APPROVED", error: "근거를 승인한 뒤 바뀌었거나 아직 승인하지 않았습니다. 「자료부터 집필」에서 근거를 다시 승인해주세요." }, { status: 409 });
    const sourcesByN = new Map((research.sources as ResearchSource[]).map((source) => [source.n, source]));
    const points = (research.points as GroundPoint[]).filter((point) => point.kept).map((point) => ({ text: point.text, source: point.source, quote: point.quote, title: sourcesByN.get(point.source)?.title ?? "", link: sourcesByN.get(point.source)?.link ?? "" }));
    grounding = { keyword: research.keyword, angle: research.angle ?? undefined, points };
    groundingRecord = { researchId: research.id, keyword: research.keyword, approvalHash: research.approval_hash, approvedAt: research.approved_at, points };
  }
  // BLC-08b: 본인 문체 — styleId가 있을 때만. 승인·지문이 맞는 본인 문체만 쓴다(없으면 기존 경로 그대로).
  const styleStrength = readStyleStrength(input?.styleStrength); // D-1: 문체가 있을 때만 쓰임
  const structure = readNarrativeStructure(input?.structure); // D-2: 기본이면 지시문 변화 없음
  let style: { name: string; profile: StyleProfile; ending: StyleEnding | null } | undefined;
  let styleRecord: Record<string, unknown> | undefined;
  if (input?.styleId !== undefined) {
    const styleId = typeof input.styleId === "string" ? input.styleId : "";
    const { data: row } = styleId ? await supabase.from("naver_blog_seo_styles").select("id, name, profile, samples, posts, approved_at, approval_hash")
      .eq("id", styleId).eq("user_id", access.user.id).maybeSingle() : { data: null };
    if (!row) return NextResponse.json({ error: "선택한 내 문체를 찾지 못했습니다. 30일이 지나 삭제됐을 수 있습니다." }, { status: 404 });
    if (!isStyleApproved(row)) return NextResponse.json({ code: "STYLE_NOT_APPROVED", error: "내 문체를 승인한 뒤 바뀌었거나 아직 승인하지 않았습니다. 「내 문체」에서 다시 승인해주세요." }, { status: 409 });
    const ending = styleEnding(row);
    style = { name: row.name, profile: row.profile as StyleProfile, ending };
    styleRecord = { styleId: row.id, name: row.name, approvalHash: row.approval_hash, ending, strength: styleStrength };
  }
  // 2026-11-28 글 수집: 글감 원문 근거 — 남의 것·없는 것 404, 만료 410(관리자·시험 계정은 만료분도). 외부 AI 호출 전에 막는다.
  let material: Awaited<ReturnType<typeof loadCollected>> | null = null;
  const service = materialId ? createServiceClient() : null;
  if (materialId && service) {
    try { material = await loadCollected(service, access.user.id, materialId); }
    catch (error) {
      if (error instanceof SourceError) return NextResponse.json({ code: error.code, error: error.message }, { status: error.status });
      return NextResponse.json({ error: "글감을 확인하지 못했습니다. 잠시 뒤 다시 시도해주세요." }, { status: 503 });
    }
  }
  const apiKey = await resolveApiKey(supabase, access.user.id, provider);
  if (!apiKey) {
    const label = provider === "anthropic" ? "Claude" : provider === "gemini" ? "Gemini" : "OpenAI";
    return NextResponse.json({ code: "API_KEY_REQUIRED", error: `${label} API 키를 먼저 등록해주세요.` }, { status: 400 });
  }

  try {
    const model = resolveContentModel(provider, input?.model);
    const draft = await generateSeoDraft({ apiKey, provider, topic, keywords, strategy, persona, sourceContext: material ? material.material.slice(0, 2_000) : sourceContext, options, model, grounding, style, styleStrength, structure });
    if (input?.selectedTitle?.trim()) draft.title = input.selectedTitle.trim().slice(0, 150);
    const seoReport = { ...draft.seoReport, generatedModel: generatedModelRecord(provider, model), ...(groundingRecord ? { grounding: groundingRecord } : {}), ...(styleRecord ? { style: styleRecord } : {}), ...(structure !== "default" ? { structure } : {}), ...(material ? { source: material.bundle } : {}) };
    const { data: saved, error } = await supabase.from("naver_blog_seo_drafts")
      .insert({ user_id: access.user.id, topic, keywords, strategy, title: draft.title, body: draft.body, seo_report: seoReport, status: "ready" })
      .select("id, title, body, seo_report, created_at").single();
    if (error) return NextResponse.json({ error: "블로그(원문) 저장에 실패했습니다." }, { status: 500 });
    // 2026-11-28 글 수집: 저장에 성공한 뒤에만 글감을 「사용 완료」로 — 이미 사용 완료면 건너뛰고, 다른 탭에서 바뀌었으면(버전 다름) 건너뛴다. 실패해도 원고는 그대로.
    if (material && service) await markCollectedUsed(service, access.user.id, material.candidate).catch(() => false);
    return NextResponse.json({ draft: saved });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "AI 글 생성에 실패했습니다." }, { status: 502 });
  }
}
