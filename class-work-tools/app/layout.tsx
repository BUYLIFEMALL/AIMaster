import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  title: "바이브코딩 업무 도구 프롬프트",
  description: "회의 타이머·견적 계산기·명단 대조기처럼 바로 쓰는 업무 도구 105가지와, 내 상황에 맞게 다시 만들 AI 프롬프트를 모은 사전입니다.",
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
