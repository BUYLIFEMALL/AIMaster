import { requireProgramAccess } from "@/lib/access";
import { JobsScreen } from "@/components/studio/JobsScreen";

// 작업 대기열 — 갤러리와 같은 기록·동작을 줄 목록(대기·진행 / 끝난 작업)으로 보여 준다(무료음악 /queue 와 같은 구성).
export default async function Page() {
  const user = await requireProgramAccess();
  return <JobsScreen memberId={user.id} mode="queue" />;
}
