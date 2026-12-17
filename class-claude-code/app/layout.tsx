import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  title: "Claude Code(클로드 코드) 바이블",
  description: "클로드 코드를 비개발자 눈높이로 정리한 공부자료입니다. 설치·터미널·슬래시 명령·권한·서브에이전트·MCP·비용과 치트시트·자주 묻는 질문을 공식 문서 출처와 함께 담았습니다.",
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
