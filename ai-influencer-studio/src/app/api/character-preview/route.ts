import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { getUserGeminiApiKey, getUserHostedApiKey, getUserOpenAIApiKey } from "@/lib/apiKeys";
import { limitResponseBody, needKeyMessage, PRECHECK_READ_TIMEOUT_MS, PRECHECK_TIMEOUT_MS } from "@/lib/assets/generation";
import { generateInfluencerImage } from "@/lib/gemini";
import { GeminiImageError } from "@/lib/geminiImage";
import { HostedImageError } from "@/lib/hostedImage";
import { checkImageSelection } from "@/lib/imageModels";
import { AGES, ASPECT_RATIO_OPTIONS, ETHNICITIES, EXPRESSIONS, FACE_STYLES, GENDERS, HAIR_STYLES, POSES, QUALITY_OPTIONS, SKIN_TEXTURES, type OptionItem } from "@/data/influencer-options";
import { NOTE_MAX, SHOT_TEXT_KEYS, SHOT_TEXT_MAX, SKIN_MAX } from "@/lib/library/model";
import { OUTFITS } from "@/lib/library/studioLook";
import { OpenAIImageError } from "@/lib/openaiImage";
import { JSON_BODY_MAX_BYTES, PER_IMAGE_MAX_BYTES, parseImageDataUrl, readJsonBodyLimited, referenceErrorMessage, REQUEST_ABORTED_MESSAGE } from "@/lib/referenceImage";
import { checkStorageQuota } from "@/lib/storage/storageQuota";
import { createAdminClient } from "@/lib/supabase/admin";
import type { InfluencerConfig } from "@/types/influencer";

export const maxDuration = 300;

async function checkPreviewQuota(userId: string, signal: AbortSignal) {
  const admin = createAdminClient();
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(PRECHECK_TIMEOUT_MS)]);
  let answered = false;
  // 미리보기를 저장 가능한 기준 사진(최대 1MiB)으로 줄이므로 그 크기를 먼저 확인한다.
  const quota = await checkStorageQuota({
    rpc: async (fn, args) => {
      const result = await admin.rpc(fn, args).abortSignal(deadline);
      answered = !result.error && Array.isArray(result.data) && typeof result.data[0]?.allowed === "boolean";
      return result;
    },
  }, userId, PER_IMAGE_MAX_BYTES);
  // 공용 저장 검사는 조회 실패에 허용으로 응답한다. 유료 호출은 확인된 결과가 있어야 시작한다.
  return answered && !deadline.aborted ? quota : null;
}

// 캐릭터를 정의하는 기존 사전 옵션(2026-11-28 주인님 「성별부터 캐릭터를 정의하는 사전 옵션을 다 살리고」).
const LOOK_OPTIONS: ReadonlyArray<readonly [string, string, OptionItem[]]> = [
  ["gender", "Gender", GENDERS],
  ["ethnicity", "Nationality / ethnicity", ETHNICITIES],
  ["age", "Age", AGES],
  ["hairStyle", "Hairstyle", HAIR_STYLES],
  ["faceStyle", "Facial mood", FACE_STYLES],
  ["expression", "Expression", EXPRESSIONS],
  ["pose", "Pose", POSES],
  ["outfit", "Outfit", OUTFITS],
];
/** 표정·포즈·의상 직접 입력 — 목록 선택보다 앞선다(2026-11-28 주인님 「캐릭터 생성에 관련된 옵션을 넣어」). */
const TEXT_LABELS: Record<(typeof SHOT_TEXT_KEYS)[number], string> = { expressionText: "Expression", poseText: "Pose", outfitText: "Outfit" };

/** 고른 옵션을 목록 값으로만 받는다. 모르는 칸·목록 밖 값은 거절(null). */
function readLook(value: unknown): string[] | null {
  if (value === undefined) return [];
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (Object.keys(record).some((key) => key !== "skin" && !(SHOT_TEXT_KEYS as readonly string[]).includes(key) && !LOOK_OPTIONS.some(([name]) => name === key))) return null;
  const lines: string[] = [];
  for (const [name, label, options] of LOOK_OPTIONS) {
    const picked = record[name];
    if (picked === undefined || picked === "") continue;
    const option = typeof picked === "string" ? options.find((item) => item.id === picked) : undefined;
    if (!option) return null;
    lines.push(`- ${label}: ${option.labelEn}${option.detail ? ` (${option.detail})` : ""}`);
  }
  // 피부 텍스처 & 디테일(여러 개) — 목록 id만, 중복 없이, SKIN_MAX개까지.
  if (record.skin !== undefined) {
    const skin = record.skin;
    if (!Array.isArray(skin) || skin.length > SKIN_MAX || new Set(skin).size !== skin.length) return null;
    const picked = skin.map((id) => SKIN_TEXTURES.find((item) => typeof id === "string" && item.id === id));
    if (picked.some((item) => !item)) return null;
    if (picked.length) lines.push(`- Skin texture: ${picked.map((item) => item!.detail || item!.labelEn).join(", ")}`);
  }
  for (const key of SHOT_TEXT_KEYS) {
    const value = record[key];
    if (value === undefined) continue;
    if (typeof value !== "string" || [...value].length > SHOT_TEXT_MAX) return null;
    const text = value.trim();
    if (text) lines.push(`- ${TEXT_LABELS[key]} (member's own words, use instead of the list choice): ${text}`);
  }
  return lines;
}

/** 캐릭터 등록에 쓸 미리보기 한 장. 저장은 사용자가 확인한 뒤 기존 라이브러리에서 처리한다. */
export async function POST(req: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });

  const body = await readJsonBodyLimited(req, JSON_BODY_MAX_BYTES, {
    signal: AbortSignal.any([req.signal, AbortSignal.timeout(PRECHECK_READ_TIMEOUT_MS)]),
  });
  if (!body.ok || !body.value || typeof body.value !== "object" || Array.isArray(body.value)) {
    return NextResponse.json({ error: "보낸 내용이 올바르지 않거나 너무 큽니다." }, { status: body.ok ? 400 : body.status });
  }

  const { mode, description, referenceImage, imageModel, look, aspectRatio, quality } = body.value as Record<string, unknown>;
  // 출력 설정(2026-11-28 주인님 「출력 설정 필요」) — 보내지 않으면 기존 3:4·1K, 목록 밖 값은 거절. 모델별 지원은 아래 checkImageSelection.
  const ratio = aspectRatio === undefined ? "3:4" : ASPECT_RATIO_OPTIONS.find((o) => o.id === aspectRatio)?.id;
  const size = quality === undefined ? "1K" : QUALITY_OPTIONS.find((o) => o.id === quality)?.id;
  if (!ratio || !size) return NextResponse.json({ error: "출력 비율·화질을 목록에서 다시 골라 주세요." }, { status: 400 });
  const note = typeof description === "string" ? description.trim() : "";
  if (mode !== "description" && mode !== "reference") {
    return NextResponse.json({ error: "캐릭터 생성 방식을 골라 주세요." }, { status: 400 });
  }
  if ((description !== undefined && typeof description !== "string") || [...note].length > NOTE_MAX) {
    return NextResponse.json({ error: `설명은 ${NOTE_MAX}자 안으로 적어 주세요.` }, { status: 400 });
  }
  const lookLines = readLook(look);
  if (!lookLines) return NextResponse.json({ error: "캐릭터 옵션 값이 올바르지 않습니다. 목록에서 다시 골라 주세요." }, { status: 400 });

  if (mode === "description") {
    if ((!note && !lookLines.length) || referenceImage !== undefined) {
      return NextResponse.json({ error: "캐릭터 옵션을 고르거나 직접 설명을 적어 주세요." }, { status: 400 });
    }
  } else {
    if (!referenceImage) return NextResponse.json({ error: "참고 이미지를 올려 주세요." }, { status: 400 });
    const parsed = parseImageDataUrl(referenceImage);
    if (!parsed.ok) return NextResponse.json({ error: referenceErrorMessage(parsed.code, "personImage") }, { status: 400 });
  }

  const config = { imageModel: imageModel ?? "", quality: size, aspectRatio: ratio, personImage: referenceImage };
  const selection = checkImageSelection(config);
  if (!selection.ok) return NextResponse.json({ error: selection.message, code: selection.code }, { status: 400 });

  const lookRecord = (look ?? {}) as Record<string, unknown>;
  const posePicked = [lookRecord.pose, lookRecord.poseText].some((v) => typeof v === "string" && !!v.trim());
  const prompt = [
    posePicked
      ? "Create one realistic portrait that can serve as the visual reference for a virtual character, framed wide enough to show the selected pose."
      : "Create one realistic, front-facing head-and-shoulders portrait that can serve as the visual reference for a virtual character.",
    "Use a plain background and soft lighting. Keep the face clearly visible and unobstructed. No text, logo, collage or multiple views.",
    mode === "reference"
      ? "Use the supplied image as the primary reference for facial features, proportions, apparent age and hairstyle. Follow the description for any requested adjustments."
      : "Design the character from the supplied description, using its appearance details to define the face and hairstyle.",
    lookLines.length ? `Character options:\n${lookLines.join("\n")}` : "",
    note ? `Character description:\n${note}` : "",
  ].filter(Boolean).join("\n");

  const { provider } = selection;
  const userId = access.user.id;
  const aborted = () => NextResponse.json({ error: REQUEST_ABORTED_MESSAGE }, { status: 400 });
  if (req.signal.aborted) return aborted();
  const apiKey = await (provider === "gemini" ? getUserGeminiApiKey(userId)
    : provider === "openai" ? getUserOpenAIApiKey(userId) : getUserHostedApiKey(userId, provider));
  if (req.signal.aborted) return aborted();
  if (!apiKey) {
    return NextResponse.json({ error: needKeyMessage(provider), code: `${provider.toUpperCase()}_KEY_REQUIRED`, needApiKey: true }, { status: 400 });
  }

  const quota = await checkPreviewQuota(userId, req.signal).catch(() => null);
  if (req.signal.aborted) return aborted();
  if (!quota) {
    return NextResponse.json({ error: "저장공간을 확인하지 못해 미리보기를 생성하지 않았습니다. 잠시 뒤 다시 시도해 주세요.", code: "STORAGE_CHECK_UNAVAILABLE" }, { status: 503 });
  }
  if (!quota.allowed) {
    return NextResponse.json({ error: quota.message ?? "저장공간이 부족해 미리보기를 생성하지 않았습니다.", code: "STORAGE_LIMIT", upgradeUrl: quota.upgradeUrl }, { status: 507 });
  }

  try {
    const imageUrl = await generateInfluencerImage(apiKey, config as InfluencerConfig, { prompt, signal: req.signal });
    const result = limitResponseBody({ status: 200, body: { imageUrl } });
    return NextResponse.json(result.body, { status: result.status });
  } catch (err) {
    if (err instanceof GeminiImageError) {
      return NextResponse.json({ error: err.message, needApiKey: err.keyProblem }, { status: err.status });
    }
    if (err instanceof OpenAIImageError || err instanceof HostedImageError) {
      const needApiKey = err.code === "INVALID_KEY";
      return NextResponse.json({ error: err.message, needApiKey }, { status: needApiKey ? 401 : 502 });
    }
    return NextResponse.json({ error: "캐릭터 미리보기를 만들지 못했습니다." }, { status: 502 });
  }
}
