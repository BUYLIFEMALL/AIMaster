import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { callJson } from "@/lib/ai/llm";
import { getBlockCode } from "@/lib/blockSource";
import { allBlocks, applyOverrides, extractTexts, MAIN_PAGE, pageBlocks } from "@/lib/project";
import { loadProject, saveProjectDoc } from "@/lib/projectServer";
import { errorResponse } from "../errors";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 300;

const TONES: Record<string, string> = {
  friendly: "친근하고 따뜻한 말투", pro: "믿음을 주는 전문적인 말투", emotional: "감성적이고 이야기하듯", concise: "짧고 핵심만", premium: "고급스럽고 품격 있게",
};
const SCHEMA = { type: "object", properties: { items: { type: "array", items: { type: "object", properties: { id: { type: "integer" }, t: { type: "string" } }, required: ["id", "t"], additionalProperties: false } } }, required: ["items"], additionalProperties: false };

/** 페이지 전체(uid 없음) 또는 블록 하나의 글을 회원 업종·말투에 맞게 다시 쓴다(회원 본인 키). */
export async function POST(req: Request) {
  const a = await checkProgramAccessApi();
  if (!a.allowed) return NextResponse.json({ error: a.error }, { status: a.status });
  const b = (await req.json().catch(() => ({}))) as { projectId?: string; uid?: string; page?: string; tone?: string; brief?: string; model?: string };
  const p = await loadProject(a.user.id, String(b.projectId ?? ""));
  if (!p) return NextResponse.json({ error: "프로젝트를 찾을 수 없습니다." }, { status: 404 });
  const brief = String(b.brief ?? "").trim().slice(0, 1500);
  if (brief.length < 4) return NextResponse.json({ error: "업종·회사 이름·하는 일을 한두 문장으로 적어 주세요." }, { status: 400 });
  // 블록 하나(uid) 또는 지금 보고 있는 페이지(page, 헤더·푸터 포함)의 블록
  const page = typeof b.page === "string" && b.page ? b.page : MAIN_PAGE;
  const targets = b.uid ? allBlocks(p.doc).filter((x) => x.uid === b.uid) : pageBlocks(p.doc, page) ?? [];
  const items: { id: number; t: string }[] = [];
  const where: { blk: (typeof targets)[number]; i: number }[] = [];
  for (const blk of targets) {
    // 캔버스에서 고친 블록은 편집본 글을, 아니면 원본 글(+번호 덮어쓰기)을 쓴다.
    const code = blk.html ? null : await getBlockCode(blk.blockId);
    if (!blk.html && !code) continue;
    extractTexts(blk.html ?? code!.html).forEach((orig, i) => {
      const cur = blk.html ? orig : blk.texts?.[String(i)] ?? orig;
      if (!cur || items.length >= 700) return;
      where.push({ blk, i });
      items.push({ id: items.length, t: cur });
    });
  }
  if (!items.length) return NextResponse.json({ error: "바꿀 글이 없습니다." }, { status: 400 });
  const year = new Date().getFullYear();
  const system = `당신은 한국어 홈페이지 문구 작가입니다. 받은 items는 홈페이지 블록에서 순서대로 뽑은 글 조각입니다.
회원의 사업 설명에 맞게 각 조각을 ${TONES[b.tone ?? ""] ?? TONES.friendly}로 새로 쓰세요.
규칙: id와 조각 수는 그대로(합치거나 나누지 말 것). 메뉴·버튼처럼 짧은 조각은 짧게, 긴 설명은 비슷한 길이로. 원래 회사·상품 이름, 예시 문구는 회원 사업에 맞는 내용으로 바꿀 것.
날짜·연도는 ${year}년 기준. 전화번호·주소·이메일은 회원 설명에 있으면 그것을, 없으면 원래 형식의 예시를 그대로 둘 것. 사실이 아닌 수상 경력·수치를 지어내지 말 것.
영어로만 된 꾸밈 문구(예: 큰 영문 제목)는 영어로 두되 회원 사업에 맞게 바꿀 것. 인물이 나오면 한국인 기준으로.`;
  try {
    const { data } = await callJson<{ items: { id: number; t: string }[] }>(a.user.id, String(b.model ?? ""), { system, user: JSON.stringify({ business: brief, items }), schema: SCHEMA, maxTokens: 32000 });
    let changed = 0;
    for (const it of data.items ?? []) {
      const w = where[it.id];
      if (!w || typeof it.t !== "string" || !it.t.trim()) continue;
      w.blk.texts = { ...(w.blk.texts ?? {}), [String(w.i)]: it.t.trim().slice(0, 4000) };
      changed++;
    }
    // 편집본 블록은 바뀐 글을 편집본 HTML에 바로 넣는다(번호 덮어쓰기는 편집본에 쓰이지 않음).
    for (const blk of targets) if (blk.html && blk.texts) { blk.html = applyOverrides(blk.html, blk.texts); delete blk.texts; }
    const err = await saveProjectDoc(a.user.id, p.id, p.doc);
    if (err) return NextResponse.json({ error: err }, { status: 500 });
    return NextResponse.json({ ok: true, changed, total: items.length });
  } catch (e) {
    return errorResponse(e);
  }
}
