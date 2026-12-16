import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

import { AIMASTER_CLASS } from "@/lib/feature-dict";
import { APP_URL } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: `${AIMASTER_CLASS.title} — ${AIMASTER_CLASS.brand} | AIMaster`,
  description: AIMASTER_CLASS.description,
  openGraph: {
    title: `${AIMASTER_CLASS.title} | ${AIMASTER_CLASS.brand}`,
    description: AIMASTER_CLASS.description,
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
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
