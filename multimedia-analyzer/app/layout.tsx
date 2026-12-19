import type { Metadata } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import { ToastProvider } from "@/components/ui/interactive";
import { appConfig } from "@/lib/config/app";
import "./globals.css";

const pretendard = localFont({ src: "../public/fonts/PretendardVariable.woff2", weight: "45 920", display: "swap", variable: "--font-pretendard" });

export const metadata: Metadata = {
  title: appConfig.name,
  icons: { icon: { url: appConfig.brandMark, type: "image/svg+xml" } },
  description: "이미지·오디오·유튜브 쇼츠를 분석해 다시 쓸 수 있는 프롬프트와 대본으로 바꿔 주는 자동화 프로그램",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko" className={pretendard.variable}><body>
    <ToastProvider>{children}</ToastProvider>
    <Script src="https://www.buylife.xyz/storage-widget.js" strategy="afterInteractive" />
  </body></html>;
}
