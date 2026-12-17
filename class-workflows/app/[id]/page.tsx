import { notFound } from "next/navigation";
import { requireProgramAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { readFragment, fragmentIndex, KNOWN_CASE_IDS } from "@/lib/workflows";
import WorkflowShell from "@/components/workflows/workflow-shell";
import LoginBridge from "@/components/workflows/login-bridge";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

const CASE_PATH = /^w-\d{3}$/;

export default async function WorkflowDetailPage({ params }: { params: { id: string } }) {
  const id = (params.id || "").toLowerCase();
  if (!CASE_PATH.test(id) || !KNOWN_CASE_IDS.includes(id.toUpperCase())) notFound();

  const {
    data: { user: sessionUser },
  } = await createClient().auth.getUser();
  if (!sessionUser) return <LoginBridge returnTo={`/${id}`} />;

  const user = await requireProgramAccess();
  const meta = fragmentIndex()[id];
  const fragment = readFragment(id);
  if (!meta || !fragment) notFound();

  return (
    <WorkflowShell
      fragment={fragment}
      page={meta.page}
      ai={meta.ai}
      inqmode={meta.inqmode}
      userEmail={user.email ?? ""}
    />
  );
}
