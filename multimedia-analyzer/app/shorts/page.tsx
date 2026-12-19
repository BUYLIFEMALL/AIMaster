import type { Metadata } from "next";
import { AppShell } from "@/components/app/app-shell";
import { ShortsStudio } from "@/components/admin/shorts-original/shorts-studio";
import { ShortsTabGuard } from "@/components/admin/shorts-original/shorts-tab-guard";
import { PATHS } from "@/lib/app-paths";
import { requireMember } from "@/lib/auth/render";
import { appConfig } from "@/lib/config/app";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: `영상 분석 · ${appConfig.name}`, robots: { index: false, follow: false } };

export default async function Page() {
  const account = await requireMember(PATHS.shorts);
  return <AppShell account={account} path={PATHS.shorts} theme="video" guard={<ShortsTabGuard />}>
    <h1 className="sr-only">영상 분석</h1>
    <ShortsStudio layout="embedded" account={account} />
  </AppShell>;
}
