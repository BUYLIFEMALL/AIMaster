import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { callJson } from "@/lib/ai/llm";
import { getKinds, getTemplate, getTemplates } from "@/lib/catalog";
import { createAdminClient } from "@/lib/supabase/admin";
import { MAX_PROJECTS, newUid, sanitizeDoc, type ProjectBlock } from "@/lib/project";
import { errorResponse } from "../errors";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 300;

const SKIP_KINDS = new Set(["헤더", "푸터", "404에러", "빈블록", "로그인", "플로팅메뉴", "퀵메뉴"]);

/** 주제·대상·목표로 섹션 구성을 정하고, 어울리는 스타일 템플릿에서 블록을 골라 새 프로젝트를 만든다. */
export async function POST(req: Request) {
  const a = await checkProgramAccessApi();
  if (!a.allowed) return NextResponse.json({ error: a.error }, { status: a.status });
  const b = (await req.json().catch(() => ({}))) as { topic?: string; audience?: string; goal?: string; model?: string };
  const topic = String(b.topic ?? "").trim().slice(0, 300);
  if (topic.length < 2) return NextResponse.json({ error: "주제(업종·회사 이름)를 적어 주세요." }, { status: 400 });
  const admin = createAdminClient();
  const { count } = await admin.from("homepage_builder_projects").select("id", { count: "exact", head: true }).eq("user_id", a.user.id);
  if ((count ?? 0) >= MAX_PROJECTS) return NextResponse.json({ error: `프로젝트는 ${MAX_PROJECTS}개까지 만들 수 있습니다.` }, { status: 400 });
  const kinds = getKinds().map((k) => k.kind).filter((k) => !SKIP_KINDS.has(k));
  const templates = getTemplates().map((t) => ({ id: t.id, name: t.name, about: t.description.slice(0, 80), kinds: [...new Set(t.blocks.map((x) => x.kind))].join(",") }));
  const schema = { type: "object", properties: { title: { type: "string" }, templateId: { type: "integer" }, sections: { type: "array", items: { type: "object", properties: { kind: { type: "string", enum: kinds }, purpose: { type: "string" } }, required: ["kind", "purpose"], additionalProperties: false } } }, required: ["title", "templateId", "sections"], additionalProperties: false };
  const system = `당신은 홈페이지 기획자입니다. 회원의 주제·대상·목표에 맞는 한 페이지 홈페이지를 기획하세요.
1) templates 가운데 분위기·업종이 가장 어울리는 스타일 템플릿 하나(templateId) 2) 위에서 아래 순서의 섹션 5~9개(kind는 주어진 종류만, 헤더·푸터는 자동으로 붙으니 넣지 말 것, 첫 섹션은 보통 메인비주얼) 3) 사이트 제목(title, 회사·서비스 이름).
purpose에는 그 섹션에서 전할 내용을 한 문장으로.`;
  try {
    const { data } = await callJson<{ title: string; templateId: number; sections: { kind: string; purpose: string }[] }>(a.user.id, String(b.model ?? ""), {
      system, user: JSON.stringify({ topic, audience: String(b.audience ?? "").slice(0, 200), goal: String(b.goal ?? "").slice(0, 200), templates }), schema, maxTokens: 8000,
    });
    const t = getTemplate(Number(data.templateId)) ?? getTemplates()[0];
    const used = new Set<number>();
    const blocks: ProjectBlock[] = [];
    const header = t.blocks.find((x) => x.area === "header");
    if (header) blocks.push({ uid: newUid(), blockId: header.id, area: "header" });
    for (const s of (data.sections ?? []).slice(0, 10)) {
      const pick = t.blocks.find((x) => x.area === "content" && x.kind === s.kind && !used.has(x.id))
        ?? getTemplates().flatMap((o) => o.blocks).find((x) => x.area === "content" && x.kind === s.kind && !used.has(x.id));
      if (!pick) continue;
      used.add(pick.id);
      blocks.push({ uid: newUid(), blockId: pick.id, area: "content" });
    }
    const footer = t.blocks.find((x) => x.area === "footer");
    if (footer) blocks.push({ uid: newUid(), blockId: footer.id, area: "footer" });
    const title = String(data.title || topic).slice(0, 80);
    const doc = sanitizeDoc({ title, blocks })!;
    const { data: row, error } = await admin.from("homepage_builder_projects").insert({ user_id: a.user.id, name: title, doc }).select("id").single();
    if (error || !row) return NextResponse.json({ error: "프로젝트를 만들지 못했습니다." }, { status: 500 });
    const brief = [`주제: ${topic}`, b.audience ? `대상: ${b.audience}` : "", b.goal ? `목표: ${b.goal}` : "", `섹션: ${(data.sections ?? []).map((s) => `${s.kind}(${s.purpose})`).join(" / ")}`].filter(Boolean).join("\n");
    return NextResponse.json({ id: row.id, template: t.name, brief });
  } catch (e) {
    return errorResponse(e);
  }
}
