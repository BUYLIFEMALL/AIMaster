// v1.19(2026-11-23 실측): 음악(SUNO) v1.62까지 만든 리믹스는 우리 영어 지시문이 가사로 들어갔다.
// 그런 옛 곡의 시간 가사에서 지시문 줄만 뺀다. 시험(node --test)이 이 파일을 바로 읽으므로 다른 파일을 불러오지 않는다.
const SENTENCES = [
  /sing this song in .{1,20}?,? in the new style described above,? keeping the same emotional theme and story as the original/g,
  /alternate between male and female vocals across different sections \(?verses and chorus\)?,? like a duet/g,
  /continue this remix naturally into a new section that fits the same style and mood as before,? written in [^.,]{1,20}/g,
  /keep alternating between male and female vocals as a duet/g,
];

function isInstructionOnly(text: string): boolean {
  let rest = text.toLowerCase().replace(/\s+/g, " ");
  const before = rest;
  for (const re of SENTENCES) rest = rest.replace(re, " ");
  return rest !== before && !/[\p{L}\p{N}]/u.test(rest);
}

/** 지시문만으로 된 줄을 뺀다(전문이 맞을 때만 — 비슷한 실제 가사는 그대로) */
export function withoutRemixInstructions<T extends { text: string }>(lines: T[]): T[] {
  return lines.filter((l) => !isInstructionOnly(l.text));
}
