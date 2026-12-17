import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  title: "바이브코딩 3D 프롬프트",
  description: "손가락으로 돌려 보는 웹 3D 견본 13개와, 내 상품을 적어 넣으면 AI에게 줄 3D 프롬프트를 만들어 주는 사전입니다.",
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
