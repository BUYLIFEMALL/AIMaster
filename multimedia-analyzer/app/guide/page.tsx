import type { Metadata } from "next";
import { AppShell } from "@/components/app/app-shell";
import { Guide } from "@/components/app/guide";
import { PATHS } from "@/lib/app-paths";
import { requireMember } from "@/lib/auth/render";
import { appConfig } from "@/lib/config/app";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: `사용매뉴얼 · ${appConfig.name}`, robots: { index: false, follow: false } };

export default async function Page() {
  const account = await requireMember(PATHS.guide);
  return <AppShell account={account} path={PATHS.guide}>
    <Guide />
  </AppShell>;
}
