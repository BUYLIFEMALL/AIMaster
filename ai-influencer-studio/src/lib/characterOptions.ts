// 텍스트 → 캐릭터 외형 옵션 자동 선택(2026-11-28 주인님 「입력한 텍스트를 기반으로 옵션값을 자동으로 선택해주는 기능」).
// 순수 규칙만 둔다 — 서버 경로(/api/character-options)가 회원 본인 글 모델 키로 한 번 부르고, 답은 여기서 목록 값만 남긴다.
import { AGES, ETHNICITIES, EXPRESSIONS, FACE_STYLES, GENDERS, HAIR_STYLES, POSES, SKIN_TEXTURES, type OptionItem } from "@/data/influencer-options";
import { NOTE_MAX, SKIN_MAX, type Look } from "@/lib/library/model";
import { OUTFITS } from "@/lib/library/studioLook";

export const OPTION_FIELDS: ReadonlyArray<readonly [Exclude<keyof Look, "skin" | "model" | "expressionText" | "poseText" | "outfitText">, string, OptionItem[]]> = [
  ["gender", "gender", GENDERS],
  ["ethnicity", "nationality / ethnicity", ETHNICITIES],
  ["age", "age", AGES],
  ["hairStyle", "hairstyle", HAIR_STYLES],
  ["faceStyle", "facial mood", FACE_STYLES],
  ["expression", "facial expression", EXPRESSIONS],
  ["pose", "pose", POSES],
  ["outfit", "outfit", OUTFITS],
];
const SKIN_PICK_MAX = 4;

export function checkOptionsInput(raw: unknown): { ok: true; description: string } | { ok: false; error: string } {
  const b = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  const description = typeof b.description === "string" ? b.description.trim() : "";
  if (!description || [...description].length > NOTE_MAX) return { ok: false, error: `원하는 스타일을 1~${NOTE_MAX}자로 적어 주세요.` };
  return { ok: true, description };
}

const catalog = (options: OptionItem[]) => options.map((o) => `${o.id} = ${o.labelKo} / ${o.labelEn}`).join("\n");

/** 요청 — 칸마다 목록 id 또는 "" 하나, 피부는 목록 id 0~4개. 목록 밖 값은 형식에서부터 막는다. */
export function optionsRequest(description: string, model: string) {
  const properties: Record<string, unknown> = {};
  for (const [key, , options] of OPTION_FIELDS) properties[key] = { type: "string", enum: ["", ...options.map((o) => o.id)] };
  properties.skin = { type: "array", items: { type: "string", enum: SKIN_TEXTURES.map((o) => o.id) }, maxItems: SKIN_PICK_MAX };
  const lists = [...OPTION_FIELDS.map(([key, label, options]) => `<${key} label="${label}">\n${catalog(options)}\n</${key}>`),
    `<skin label="skin texture & detail (0-${SKIN_PICK_MAX})">\n${catalog(SKIN_TEXTURES)}\n</skin>`].join("\n");
  return {
    model,
    system: [
      "You map a short Korean or English request for a virtual influencer's appearance to preset option ids.",
      "Pick only ids from the lists. Use an empty string when the request says nothing that clearly fits a field; do not guess.",
      `For skin, pick 0-${SKIN_PICK_MAX} ids that the request implies. Return JSON only.`,
    ].join(" "),
    messages: [{ role: "user" as const, content: `${lists}\n\n<request>${description}</request>` }],
    output_config: { format: { type: "json_schema" as const, schema: { type: "object", properties, required: [...Object.keys(properties)], additionalProperties: false } } },
  };
}

/** 답에서 목록 id만 남긴다. 아무것도 못 고르면 null. */
export function readPickedOptions(text: string): Look | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const look: Look = {};
  for (const [key, , options] of OPTION_FIELDS) {
    const value = record[key];
    if (typeof value === "string" && options.some((o) => o.id === value)) look[key] = value;
  }
  if (Array.isArray(record.skin)) {
    const skin = [...new Set(record.skin.filter((id): id is string => typeof id === "string" && SKIN_TEXTURES.some((o) => o.id === id)))];
    if (skin.length) look.skin = skin.slice(0, Math.min(SKIN_PICK_MAX, SKIN_MAX));
  }
  return Object.keys(look).length ? look : null;
}
