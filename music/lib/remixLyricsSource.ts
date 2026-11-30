// v1.63(2026-11-23 실측·공식 문서): 리믹스 계열(커버·매시업·보컬 추가·연장)의 prompt·lyrics는 「부를 가사」다.
// 지시문을 넣으면 그대로 노래가 되므로, 무엇을 가사로 보낼지 여기 한 곳에서 정한다. 분위기·듀엣 같은 지시는 style에만.
// 우선순위: 회원 입력 → 같은 언어인 내 원곡의 저장 가사 → 회원 OpenAI 키로 새로 작사.
import { isInstructionEcho, isSuspectLanguage, remixInstructionCandidates, truncateCodePoints, REMIX_LYRICS_MAX } from "./remixLyrics";

export interface RemixSourceSong {
  mode: string; // music_tracks.mode — vocal일 때만 prompt_text가 가사
  lyrics: string | null;
  lang: string | null; // 그 곡 기획의 언어
}

export interface RemixLyricsRequest {
  mode: string;
  instrumental: boolean;
  memberLyrics: string | null;
  lang: string;
  source: RemixSourceSong | null;
}

export type RemixLyricsPlan =
  | { kind: "none" } // 부를 가사가 없는 방식
  | { kind: "lyrics"; from: "member" | "source"; lyrics: string }
  | { kind: "generate" };

function singable(text: string | null, lang: string): string | null {
  const t = text?.trim();
  if (!t) return null;
  // 예전 리믹스에 남은 우리 지시문은 가사로 쓰지 않는다
  if (isInstructionEcho(t, remixInstructionCandidates(lang, null))) return null;
  return truncateCodePoints(t, REMIX_LYRICS_MAX);
}

export function planRemixLyrics(r: RemixLyricsRequest): RemixLyricsPlan {
  if (r.instrumental || r.mode === "add_instrumental") return { kind: "none" };
  const member = singable(r.memberLyrics, r.lang);
  if (member) return { kind: "lyrics", from: "member", lyrics: member };
  if (r.source?.mode === "vocal" && r.source.lang === r.lang) {
    const own = singable(r.source.lyrics, r.lang);
    if (own) return { kind: "lyrics", from: "source", lyrics: own };
  }
  return { kind: "generate" };
}

/** 듀엣 지시는 가사 칸이 아니라 스타일 앞쪽에(스타일은 1,000자에서 잘림) */
export function styleWithDuet(style: string, vocalGender: string | null): string {
  return vocalGender === "혼성" ? `Male and female duet with alternating vocals. ${style}` : style;
}

export const EXTEND_LYRICS_TIMEOUT_MS = 45_000;

export interface ExtendLyricsDeps {
  /** 회원 본인 OpenAI 키 */
  getKey(): Promise<string | null>;
  generate(input: { title: string; lyrics: string; lang: string; styleDescription: string }, key: string): Promise<string>;
  timeoutMs?: number;
}

/**
 * 자동 연장에서 이어 부를 새 구간 가사. 만들 수 없으면 null — 호출부는 유료 연장을 요청하지 않고 저장된 곡으로 완료한다.
 * 저장 흐름 중(영속 표시 뒤)에 불리므로 예외를 던지지 않고, 시간 제한을 둔다(멈추면 「저장 확인 필요」로 남기 때문).
 */
export async function prepareExtendLyrics(
  remix: { source_title: string | null; style_description: string | null; lang: string; lyrics: string | null },
  deps: ExtendLyricsDeps,
): Promise<string | null> {
  const lyrics = singable(remix.lyrics, remix.lang);
  if (!lyrics) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const key = await deps.getKey();
    if (!key) return null;
    const made = await Promise.race([
      deps.generate({ title: remix.source_title ?? "리믹스", lyrics, lang: remix.lang, styleDescription: remix.style_description ?? "" }, key),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), deps.timeoutMs ?? EXTEND_LYRICS_TIMEOUT_MS);
      }),
    ]);
    const out = singable(made, remix.lang);
    // 새로 만든 가사에만: 한국어 선택인데 한글 없이 영어만 오면 쓰지 않는다(유료 연장 안 함 — 저장된 곡으로 완료). 회원 입력·원곡 가사는 위에서 그대로.
    if (out && isSuspectLanguage(remix.lang, out)) return null;
    return out;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
