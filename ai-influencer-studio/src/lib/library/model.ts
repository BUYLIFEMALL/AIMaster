// 페르소나·소재의 순수 규칙 — 화면·서버 공용(2026-11-23, CC-SNS-01, 플랜 docs/PLAN_20261123_PERSONA_LIBRARY.md).
export const LIBRARY_KINDS = ["persona", "place", "prompt"] as const;
export type LibraryKind = (typeof LIBRARY_KINDS)[number];
export const KIND_NAME: Record<LibraryKind, string> = { persona: "캐릭터", place: "공간", prompt: "프롬프트" };

export const LIBRARY_MAX = 50;
export const NAME_MAX = 40;
export const NOTE_MAX = 600;

const LOOK_KEYS = ["gender", "ethnicity", "age", "hairStyle", "faceStyle"] as const;
/** 피부 텍스처 & 디테일 — 에디토리얼 패널처럼 여러 개(2026-11-28 주인님 「외형에 대한 옵션을 다 넣어」). */
export const SKIN_MAX = 30;
/** 표정·포즈·의상 — 캐릭터 기본값으로 저장·적용하되, 사용 중 고정(keepLook)하지는 않는다(사진마다 바꿀 수 있게). */
const SHOT_KEYS = ["expression", "pose", "outfit"] as const;
/** 표정·포즈·의상 직접 입력(2026-11-28 주인님 「에디토리얼 패널의 캐릭터 생성 옵션」) — 목록 선택보다 앞선다. */
export const SHOT_TEXT_KEYS = ["expressionText", "poseText", "outfitText"] as const;
export const SHOT_TEXT_MAX = 200;
export type Look = Partial<Record<(typeof LOOK_KEYS)[number] | (typeof SHOT_KEYS)[number] | (typeof SHOT_TEXT_KEYS)[number], string>> & {
  skin?: string[];
  /** 캐릭터 사진을 만든 이미지 모델(tier) — 카드 표시용 기록, 작업 모델은 바꾸지 않는다. */
  model?: string;
};

/** 피부 값 — 문자열 id만, 중복 없이, 최대 SKIN_MAX개. 그 밖이면 빈 배열. */
function readSkin(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const ids = value.filter((v): v is string => typeof v === "string" && !!v && v.length <= 40);
  return [...new Set(ids)].slice(0, SKIN_MAX);
}
export type LibraryInput = { kind: LibraryKind; name: string; note: string; look: Look };
export type LibraryItem = LibraryInput & { id: string; /** 사진 파일 이름 */ photo?: string; imageUrl?: string; updatedAt: number };

export function checkLibraryInput(raw: unknown): { ok: true; value: LibraryInput } | { ok: false; error: string } {
  const b = (raw && typeof raw === "object" ? raw : {}) as { kind?: unknown; name?: unknown; note?: unknown; look?: unknown; image?: unknown; id?: unknown };
  const kind = LIBRARY_KINDS.find((k) => k === b.kind);
  if (!kind) return { ok: false, error: "종류를 골라 주세요." };
  const name = typeof b.name === "string" ? b.name.trim() : "";
  if (!name || [...name].length > NAME_MAX) return { ok: false, error: `이름은 1~${NAME_MAX}자로 적어 주세요.` };
  const note = typeof b.note === "string" ? b.note.trim() : "";
  if ([...note].length > NOTE_MAX) return { ok: false, error: `설명은 ${NOTE_MAX}자 안으로 적어 주세요.` };
  if (kind === "prompt" && !note) return { ok: false, error: "프롬프트 내용을 적어 주세요." };
  const look: Look = {};
  if (kind === "persona" && b.look && typeof b.look === "object") {
    for (const key of [...LOOK_KEYS, ...SHOT_KEYS]) {
      const v = (b.look as Record<string, unknown>)[key];
      if (typeof v === "string" && v && v.length <= 40) look[key] = v;
    }
    const skin = readSkin((b.look as Record<string, unknown>).skin);
    if (skin.length) look.skin = skin;
    for (const key of SHOT_TEXT_KEYS) {
      const v = (b.look as Record<string, unknown>)[key];
      const text = typeof v === "string" ? v.trim() : "";
      if (text && [...text].length <= SHOT_TEXT_MAX) look[key] = text;
    }
    const model = (b.look as Record<string, unknown>).model;
    if (typeof model === "string" && /^[a-z0-9][a-z0-9.-]{0,39}$/.test(model)) look.model = model;
  }
  return { ok: true, value: { kind, name, note, look } };
}

/** 직접 입력·생성 모델 기록은 작업 설정에 넣지 않는다(작업 모델을 바꾸지 않게). 설명 문장 변환은 studioLook.ts. */
function configLook(look: Look): Look {
  const { expressionText: _e, poseText: _p, outfitText: _o, model: _m, ...rest } = look;
  return rest;
}

type Applied = Look & { personaId?: string; personaName?: string; personaNote?: string; personImage?: string; placeImage?: string; location?: string; storyContext?: string };

/** 「불러와서 사용」 — 고른 종류의 칸만 바꾼다 */
export function applyItem<T extends object>(config: T, item: { id: string; kind: LibraryKind; name: string; note: string; look?: Look }, image: string | null): T & Applied {
  const next: T & Applied = { ...config };
  if (item.kind === "persona") {
    Object.assign(next, configLook(item.look ?? {}), { personaId: item.id, personaName: item.name, personaNote: item.note, personImage: image ?? undefined });
  } else if (item.kind === "place") {
    Object.assign(next, { placeImage: image ?? undefined, location: item.note || item.name });
  } else {
    next.storyContext = item.note;
  }
  return next;
}

/** 페르소나를 쓰는 동안 랜덤·일과 기획이 외형을 덮어쓰지 않게 다시 얹는 값 */
export function keepLook(config: Look & { personaId?: string }): Look {
  const keep: Look = {};
  if (!config.personaId) return keep;
  for (const key of LOOK_KEYS) if (config[key]) keep[key] = config[key];
  if (config.skin?.length) keep.skin = [...config.skin];
  return keep;
}

const short = (v: unknown, max: number) => (typeof v === "string" ? [...v].slice(0, max).join("") : "");

export function identityBlock(config: { personaId?: string; personImage?: string; personaNote?: string }): string {
  if (!config.personaId) return "";
  const lines: string[] = [];
  if (config.personImage) {
    lines.push("- IMAGE 1 is the fixed reference of this virtual character. Keep exactly the same face identity, facial proportions, distinctive features and apparent age. Only outfit, pose, expression, lighting and scene may change.");
  }
  const note = short(config.personaNote, NOTE_MAX);
  if (note) lines.push(`- Character profile (for appearance and mood, never render as text): ${note}`);
  return lines.length ? `[CHARACTER CONSISTENCY]\n${lines.join("\n")}` : "";
}

export function personaCaptionLine(config: { personaName?: string; personaNote?: string }): string {
  const name = short(config.personaName, NAME_MAX);
  const note = short(config.personaNote, NOTE_MAX);
  if (!name && !note) return "";
  return `Character: ${name}${note ? `\nCharacter profile and tone of voice (stay consistent): ${note}` : ""}`;
}
