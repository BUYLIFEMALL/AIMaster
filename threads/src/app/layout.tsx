import type { Metadata } from "next";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";
import { IS_STANDALONE } from "@/lib/deployment";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Threads 포스팅 자동화",
  description: "Threads 게시글 작성, 즉시 게시, 예약 게시를 관리하는 마케팅 자동화 웹",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ko"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#f1f5f9] text-slate-900">
        {children}
        {!IS_STANDALONE && (
          <Script src="https://www.buylife.xyz/storage-widget.js" strategy="afterInteractive" />
        )}
      </body>
    </html>
  );
}
