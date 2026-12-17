import { requireProgramAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { readFragment, fragmentIndex } from "@/lib/workflows";
import WorkflowShell from "@/components/workflows/workflow-shell";
import LoginBridge from "@/components/workflows/login-bridge";

// 로그인·권한 판정 결과가 캐시되면 다른 회원에게 잘못된 화면이 나가므로 매번 새로 판정한다.
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export default async function WorkflowsListPage() {
  const {
    data: { user: sessionUser },
  } = await createClient().auth.getUser();
  if (!sessionUser) return <LoginBridge returnTo="/" />;

  const user = await requireProgramAccess();
  const meta = fragmentIndex().list;
  const fragment = readFragment("list") ?? "";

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
