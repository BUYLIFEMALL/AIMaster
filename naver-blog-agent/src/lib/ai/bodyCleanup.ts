// AI 작성 결과의 형식 오류를 코드로 정리한다.
// - 줄바꿈이 「\n」 글자 그대로 들어간 경우 → 진짜 줄바꿈으로 바꾼다.
// - 본문 맨 앞의 마크다운 제목 줄(「# 제목」) → 제목은 따로 들어가므로 지운다.
// - 같은 빈 줄이 3줄 이상 이어지면 2줄로 줄인다.

// - (2026-11-24) 제목을 함께 주면, 맨 앞 줄이 제목과 같을 때 그 줄도 지운다(띄어쓰기·문장부호·굵게·따옴표 차이 무시).
//   제목 말고 다른 내용이 섞인 줄이나 둘째 줄 이후의 제목은 그대로 둔다.
const sameText = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

export function cleanGeneratedBody(text: string, title?: string): string {
  let body = String(text || "").replace(/\r\n/g, "\n");
  // 글자 그대로의 \n (백슬래시+n)만 바꾼다. 줄 전체가 \n 묶음이면 빈 줄로 남는다.
  body = body.replace(/\\n/g, "\n");
  // 맨 앞(빈 줄 제외) 마크다운 제목 줄 제거. [SECTION ...] 같은 구조 태그는 건드리지 않는다.
  body = body.replace(/^\s*#{1,6}[ \t]+[^\n]*\n?/, "");
  // 맨 앞 줄이 제목을 그대로 되풀이한 것이면 지운다
  const want = sameText(String(title || ""));
  if (want) {
    body = body.replace(/^\s*/, "");
    const end = body.indexOf("\n");
    const first = end === -1 ? body : body.slice(0, end);
    if (sameText(first) === want) body = end === -1 ? "" : body.slice(end + 1);
  }
  // 줄 끝 공백 정리 + 빈 줄 과다 정리
  body = body.split("\n").map((line) => line.replace(/[ \t]+$/g, "")).join("\n");
  body = body.replace(/\n{3,}/g, "\n\n");
  return body.trim();
}
