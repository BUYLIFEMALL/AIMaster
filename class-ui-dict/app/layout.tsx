import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  title: "AIMaster 바이브코딩 디자인/UI사전",
  description: "화면 구성 요소 이름을 눌러 보며 익히고 AI 요청문을 만듭니다.",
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
