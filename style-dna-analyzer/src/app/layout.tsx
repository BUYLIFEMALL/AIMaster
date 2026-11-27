import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import { brandTitle, MAIN_SITE_URL } from "@/lib/deployment";

export const metadata: Metadata = {
  title: brandTitle("이미지 스타일 분석기"),
  description: "이미지 한 장의 카메라·조명·색감·스타일을 정밀 분석해 재현용 마스터 프롬프트로 만들어 주는 이미지 스타일 분석기",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-gray-50/50">
        {children}
        {MAIN_SITE_URL && (
          <Script src={`${MAIN_SITE_URL.replace(/\/$/, "")}/storage-widget.js`} strategy="afterInteractive" />
        )}
      </body>
    </html>
  );
}
