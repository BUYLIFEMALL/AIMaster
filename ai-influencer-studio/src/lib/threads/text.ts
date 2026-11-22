// 쓰레드 글 한도 — 화면·서버 공용. 공식 문서: 500자, 이모지는 UTF-8 바이트 수로 센다.
export const THREADS_MAX_TEXT = 500;
const EMOJI_PART = /[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u{FE0F}\u{200D}]/u;

export function threadsTextLength(text: string): number {
  let n = 0;
  for (const ch of text) n += EMOJI_PART.test(ch) ? new TextEncoder().encode(ch).length : 1;
  return n;
}
