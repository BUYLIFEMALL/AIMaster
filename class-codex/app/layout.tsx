import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  title: "Codex(코덱스) 바이블",
  description: "OpenAI 코덱스(Codex)를 비개발자 눈높이로 정리한 공부자료입니다. 설치·모델과 추론 깊이·권한과 샌드박스·AGENTS.md·슬래시 명령·확장·비용, 클로드 코드와의 비교와 치트시트·자주 묻는 질문을 공식 문서 출처와 함께 담았습니다.",
  authors: [{ name: "BUYLIFE" }],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        {children}
        {/* 로그인 화면용. 로그인 뒤 화면(/, /guide, /u/*)은 HTML을 직접 돌려주므로 content/shell.html 에 같은 위젯이 따로 한 번 들어 있다 */}
        <Script src="https://www.buylife.xyz/storage-widget.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
