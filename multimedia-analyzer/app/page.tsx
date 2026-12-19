import { AppShell } from "@/components/app/app-shell";
import { Home } from "@/components/app/home";
import { PATHS } from "@/lib/app-paths";
import { requireMember } from "@/lib/auth/render";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export default async function Page() {
  const account = await requireMember(PATHS.home);
  return <AppShell account={account} path={PATHS.home}><Home /></AppShell>;
}
