import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  title: "이미지 변환 스튜디오 | AIMaster",
  description: "여러 이미지를 WebP·PNG·JPEG·AVIF로 일괄 변환하고, 고품질로 확대·축소하며, 콜라주로 합치는 브라우저 안에서만 동작하는 도구",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#0b0f17] text-slate-100 selection:bg-violet-500/30 selection:text-violet-200">
        {children}
        <Script src="https://www.buylife.xyz/storage-widget.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
