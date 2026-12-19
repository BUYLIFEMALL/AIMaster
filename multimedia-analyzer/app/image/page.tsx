import type { Metadata } from "next";
import { AppShell } from "@/components/app/app-shell";
import { AdminStyleDnaWorkflow } from "@/components/admin/admin-style-dna-workflow";
import { PATHS } from "@/lib/app-paths";
import { requireMember } from "@/lib/auth/render";
import { appConfig } from "@/lib/config/app";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: `이미지 분석 · ${appConfig.name}`, robots: { index: false, follow: false } };

export default async function Page() {
  const account = await requireMember(PATHS.image);
  return <AppShell account={account} path={PATHS.image} theme="image">
    <AdminStyleDnaWorkflow layout="embedded" account={account} />
  </AppShell>;
}
