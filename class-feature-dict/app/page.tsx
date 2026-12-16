import { requireProgramAccess } from "@/lib/access";
import { featureCategories, featureItems, featureProblems, scenesById } from "@/lib/feature-dict";
import FeatureDictionary from "@/components/feature-dict/dictionary";

// 로그인·권한 판정 결과가 캐시되면 다른 회원에게 잘못된 화면이 나가므로 매번 새로 판정한다.
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export default async function FeatureDictPage() {
  const user = await requireProgramAccess();
  return (
    <FeatureDictionary
      items={featureItems}
      categories={featureCategories}
      problems={featureProblems}
      scenes={scenesById}
      userEmail={user.email ?? ""}
    />
  );
}
