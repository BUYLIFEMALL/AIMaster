import { requireProgramAccess } from "@/lib/access";
import { PromptBoard } from "@/components/studio/PromptBoard";

export default async function Page() {
  // 회원 번호를 넘겨 「이미지 생성에 넣기」가 그 회원의 이미지 생성 칸에만 적히게 한다.
  const user = await requireProgramAccess();
  return <PromptBoard memberId={user.id} />;
}
