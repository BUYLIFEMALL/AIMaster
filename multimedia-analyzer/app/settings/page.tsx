import type { Metadata } from "next";
import { AppShell } from "@/components/app/app-shell";
import { IntegrationSettings } from "@/components/app/integration-settings";
import { PATHS } from "@/lib/app-paths";
import { requireMember } from "@/lib/auth/render";
import { appConfig } from "@/lib/config/app";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: `API키등록·플랫폼연동 · ${appConfig.name}`, robots: { index: false, follow: false } };

export default async function Page() {
  const account = await requireMember(PATHS.settings);
  return <AppShell account={account} path={PATHS.settings}>
    <IntegrationSettings />
  </AppShell>;
}
