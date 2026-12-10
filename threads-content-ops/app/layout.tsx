import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import { brandTitle } from "@/threads-content-ops/lib/deployment";

export const metadata: Metadata = {
  title: brandTitle("Threads 콘텐츠 운영 자동화"),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <main className="min-h-screen">{children}</main>
        <Script
          id="aimaster-storage-widget"
          src="https://www.buylife.xyz/storage-widget.js"
          data-position="bottom-right"
          data-hide-attr="data-aimaster-storage-hide"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
