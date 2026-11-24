// AI 작성 결과의 형식 오류를 코드로 정리한다.
// - 줄바꿈이 「\n」 글자 그대로 들어간 경우 → 진짜 줄바꿈으로 바꾼다.
// - 본문 맨 앞의 마크다운 제목 줄(「# 제목」) → 제목은 따로 들어가므로 지운다.
// - 같은 빈 줄이 3줄 이상 이어지면 2줄로 줄인다.

// - (2026-11-24) 제목을 함께 주면, 맨 앞 줄이 제목을 되풀이한 것일 때 그 줄도 지운다.
//   같다고 보는 차이: 띄어쓰기·대소문자·전각, 바깥을 감싼 굵게(**·__)·따옴표·괄호, 문장 끝 . ! ? … ~.
//   문장 안쪽 기호·소수점·이모지는 그대로 비교한다(C++/C#, 1.2/12, 부산🏖️/부산🚉은 다른 줄 — Master msg_ef3d3eb90576·Mac msg_760ff5051673 반례).
//   지우지 않는 경우: 제목이 4글자 미만, 바로 다음 줄도 제목과 같음(두 번 정리돼도 두 줄이 사라지지 않게),
//   지우면 본문이 비는 경우(제목만 돌려준 응답 — 빈 원고는 확장 입력 단계에서 따로 막힘), 다른 내용이 섞인 줄, 둘째 줄 이후의 제목.
const WRAP_OPEN = /^(?:\*\*|__|\*|_|["'“”‘’「」『』《》〈〉()[\]])+/u;
const WRAP_CLOSE = /(?:\*\*|__|\*|_|["'“”‘’「」『』《》〈〉()[\]])+$/u;
const END_MARKS = /[.!?。…~]+$/u;
const MIN_TITLE_CHARS = 4;

function titleKey(s: string): string {
  let t = s.normalize("NFKC").trim();
  let prev = "";
  while (t !== prev) {
    prev = t;
    t = t.replace(END_MARKS, "").replace(WRAP_OPEN, "").replace(WRAP_CLOSE, "").trim();
  }
  return t.replace(/\s+/g, "").toLowerCase();
}

export function cleanGeneratedBody(text: string, title?: string): string {
  let body = String(text || "").replace(/\r\n/g, "\n");
  // 글자 그대로의 \n (백슬래시+n)만 바꾼다. 줄 전체가 \n 묶음이면 빈 줄로 남는다.
  body = body.replace(/\\n/g, "\n");
  const hasTitle = String(title || "").trim() !== "";
  if (!hasTitle) {
    // 제목 없이 부르는 기존 호출: 맨 앞(빈 줄 제외) 마크다운 제목 줄 제거(원래 동작 그대로). [SECTION ...] 같은 구조 태그는 건드리지 않는다.
    body = body.replace(/^\s*#{1,6}[ \t]+[^\n]*\n?/, "");
  } else {
    // 제목을 넘긴 호출: 맨 앞 줄이 마크다운(# …)이든 일반 줄이든, 제목을 되풀이한 것일 때만 같은 보호 규칙으로 지운다.
    // 독립 소제목은 남고, 두 번 정리해도 결과가 같다(2026-11-24 Master msg_a3a33894603e · Mac msg_e0dc4f386a2b).
    const want = titleKey(String(title));
    const lineKey = (line: string) => titleKey(line.replace(/^\s*#{1,6}[ \t]+/, ""));
    if ([...want].length >= MIN_TITLE_CHARS) {
      const lines = body.replace(/^\s*/, "").split("\n");
      const next = lines.slice(1).find((line) => line.trim() !== "");
      const rest = lines.slice(1).join("\n");
      if (lineKey(lines[0]) === want && (next === undefined || lineKey(next) !== want) && rest.trim() !== "") {
        body = rest;
      }
    }
  }
  // 줄 끝 공백 정리 + 빈 줄 과다 정리
  body = body.split("\n").map((line) => line.replace(/[ \t]+$/g, "")).join("\n");
  body = body.replace(/\n{3,}/g, "\n\n");
  return body.trim();
}
