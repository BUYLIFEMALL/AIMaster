import type { Metadata } from "next";
import { AppShell } from "@/components/app/app-shell";
import { AudioStudio } from "@/components/admin/audio-original/audio-studio";
import { PATHS } from "@/lib/app-paths";
import { requireMember } from "@/lib/auth/render";
import { appConfig } from "@/lib/config/app";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: `오디오 분석 · ${appConfig.name}`, robots: { index: false, follow: false } };

export default async function Page() {
  const account = await requireMember(PATHS.audio);
  return <AppShell account={account} path={PATHS.audio} theme="audio">
    <h1 className="sr-only">오디오 분석</h1>
    <AudioStudio embedded />
  </AppShell>;
}
