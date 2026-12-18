import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { findImageModel } from "@/lib/ai/models";
import { generateGeminiImage, GeminiImageError } from "@/lib/ai/geminiImage";
import { getNanoBananaConfig } from "@/lib/ai/nanoBananaModels";
import { getUserKey, KeyMissingError } from "@/lib/keys";
import { loadProject } from "@/lib/projectServer";
import { assertQuota, saveUserFile, signRefs } from "@/lib/userFiles";
import { errorResponse } from "../../ai/errors";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 300;

const ASPECTS = ["16:9", "4:3", "1:1", "3:4", "9:16"] as const;
// 이 프로그램 고유 사진 지시(다른 프로그램과 공유하지 않음 — 이미지 프롬프트 규칙).
const STYLE = "Photograph for a business website section. Clean composition with space for overlaid text, natural light, realistic. Absolutely no text, letters, numbers, logos or watermarks in the image. If people appear, depict Korean people.";

/** 회원 본인 OpenAI·Gemini 키로 그림을 만들어 회원 폴더에 저장한다(재시도 없음 — 이중 과금 방지). */
export async function POST(req: Request) {
  const a = await checkProgramAccessApi();
  if (!a.allowed) return NextResponse.json({ error: a.error }, { status: a.status });
  const b = (await req.json().catch(() => ({}))) as { projectId?: string; prompt?: string; model?: string; aspect?: string };
  const prompt = String(b.prompt ?? "").trim().slice(0, 800);
  if (prompt.length < 2) return NextResponse.json({ error: "어떤 사진이 필요한지 적어 주세요." }, { status: 400 });
  if (!(await loadProject(a.user.id, String(b.projectId ?? "")))) return NextResponse.json({ error: "프로젝트를 찾을 수 없습니다." }, { status: 404 });
  const aspect = (ASPECTS as readonly string[]).includes(String(b.aspect)) ? String(b.aspect) : "16:9";
  const model = findImageModel(b.model);
  try {
    await assertQuota(a.user.id, 3 * 1024 * 1024); // 만들기 전에 먼저 확인(꽉 찼으면 돈 쓰기 전에 멈춤)
    const key = await getUserKey(a.user.id, model.provider);
    if (!key) throw new KeyMissingError(model.provider, model.provider === "openai" ? "OpenAI" : "Gemini");
    let bytes: Uint8Array, type: string;
    if (model.provider === "gemini") {
      const cfg = getNanoBananaConfig(model.id);
      const r = await generateGeminiImage({ apiKey: key, modelName: cfg.modelName, prompt: `${prompt}\n\n${STYLE}`, aspectRatio: aspect, imageSize: "1K", temperature: cfg.temperature, retries: 0 });
      bytes = Buffer.from(r.base64, "base64"); type = r.mimeType || "image/png";
    } else {
      const size = aspect === "1:1" ? "1024x1024" : aspect === "3:4" || aspect === "9:16" ? "1024x1536" : "1536x1024";
      const res = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: model.id, prompt: `${prompt}\n\n${STYLE}`, n: 1, size, output_format: "webp", output_compression: 85 }),
        signal: AbortSignal.timeout(240_000),
      });
      const j = (await res.json().catch(() => ({}))) as { data?: { b64_json?: string }[]; error?: { message?: string } };
      if (!res.ok || !j.data?.[0]?.b64_json) {
        const msg = res.status === 401 ? "OpenAI 키가 올바르지 않습니다. 본인 키를 확인해 주세요." : res.status === 429 ? "OpenAI 사용 한도에 걸렸습니다. 결제·한도를 확인해 주세요." : res.status === 400 && /safety|moderation/i.test(j.error?.message ?? "") ? "이 내용으로는 사진을 만들 수 없습니다. 설명을 바꿔 주세요." : "OpenAI가 사진을 만들지 못했습니다.";
        return NextResponse.json({ error: msg }, { status: 502 });
      }
      bytes = Buffer.from(j.data[0].b64_json, "base64"); type = "image/webp";
    }
    const ref = await saveUserFile(a.user.id, String(b.projectId), bytes, type);
    const url = (await signRefs(a.user.id, [ref])).get(ref);
    return NextResponse.json({ ref, url, model: model.label });
  } catch (e) {
    if (e instanceof GeminiImageError) return NextResponse.json({ error: e.message, ...(e.keyProblem ? { needKey: "gemini" } : {}) }, { status: e.status || 502 });
    return errorResponse(e);
  }
}
