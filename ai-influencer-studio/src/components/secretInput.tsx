import type { CSSProperties } from "react";

// 키 입력 칸 공통 속성 — 2026-11-23. type="password"면 브라우저가 로그인 비밀번호를 채워 넣어 키로 저장될 수 있다.
// 글자는 가리되 비밀번호 칸으로 취급되지 않게 한다.
export const SECRET_INPUT = {
  type: "text",
  autoComplete: "off",
  spellCheck: false,
  "data-1p-ignore": "true",
  "data-lpignore": "true",
  style: { WebkitTextSecurity: "disc" } as CSSProperties,
} as const;
