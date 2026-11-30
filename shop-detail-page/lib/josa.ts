// 이름표 뒤에 붙는 목적격 조사(을/를)를 받침에 맞춰 고른다. 순수 함수, 서버·브라우저 공용.
// S-26-E3-2(2026-11-30, eBiz): 「✅ 글을(를) 복사했습니다」 같은 병기 대신 「글을」「HTML 코드를」로.

// 숫자를 한국어로 읽을 때 받침이 있는지(0 영, 1 일, 3 삼, 6 육, 7 칠, 8 팔 → 받침 있음).
const DIGIT_HAS_FINAL: Record<string, boolean> = {
  "0": true, "1": true, "2": false, "3": true, "4": false,
  "5": false, "6": true, "7": true, "8": true, "9": false,
};

/** 마지막 글자의 받침 여부. 판단할 수 없으면 null(영문 등). */
export function hasFinalConsonant(word: string): boolean | null {
  const s = word.replace(/[\s)\]}」』"'.,!?·…]+$/u, "");
  const last = s.slice(-1);
  if (!last) return null;
  const code = last.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
  if (last in DIGIT_HAS_FINAL) return DIGIT_HAS_FINAL[last];
  return null;
}

/** 「글」→「글을」, 「HTML 코드」→「HTML 코드를」. 판단할 수 없으면 「을(를)」을 그대로 붙인다. */
export function withObjectParticle(word: string): string {
  const f = hasFinalConsonant(word);
  if (f === null) return `${word}을(를)`;
  return `${word}${f ? "을" : "를"}`;
}
