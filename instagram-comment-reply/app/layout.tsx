import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  title: "INSTA 댓글·DM 자동화",
  description: "내 인스타그램 게시물에 달린 댓글을 AI가 읽고 자연스러운 답글(원하는 링크 포함)을 초안으로 만들어, 검토 후 게시해드립니다.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="antialiased bg-ig-bg text-ig-text min-h-screen">
        {children}
        <Script src="https://www.buylife.xyz/storage-widget.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
