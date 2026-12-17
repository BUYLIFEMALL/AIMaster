import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

import { WORKFLOWS_META } from "@/lib/workflows";
import { APP_URL } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: `${WORKFLOWS_META.title} — ${WORKFLOWS_META.brand} | AIMaster`,
  description: WORKFLOWS_META.description,
  openGraph: {
    title: `${WORKFLOWS_META.title} | ${WORKFLOWS_META.brand}`,
    description: WORKFLOWS_META.description,
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        {/* 원본 화면 스타일(그대로 이식) */}
        <link rel="stylesheet" href="/wf/wf.css" />
      </head>
      <body>
        {children}
        {/* 공용 저장공간 위젯(루트 CLAUDE.md 「저장공간 위젯」 규칙) */}
        <Script
          src="https://www.buylife.xyz/storage-widget.js"
          data-position="bottom-right"
          data-hide-attr="data-aimaster-storage-hide"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
