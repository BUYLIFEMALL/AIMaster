import { requireProgramAccess } from "@/lib/access";
import { featureCategories, featureItems, featureProblems, scenesById } from "@/lib/feature-dict";
import { parseFeatureId } from "@/lib/returnState";
import { createClient } from "@/lib/supabase/server";
import FeatureDictionary from "@/components/feature-dict/dictionary";
import LoginBridge from "@/components/feature-dict/login-bridge";

// 로그인·권한 판정 결과가 캐시되면 다른 회원에게 잘못된 화면이 나가므로 매번 새로 판정한다.
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

const KNOWN_IDS = featureItems.map((i) => i.id.toUpperCase());

export default async function FeatureDictPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const raw = parseFeatureId(searchParams.f);
  const featureId = raw && KNOWN_IDS.includes(raw) ? raw : null;

  // 비로그인: 서버가 바로 넘기지 않고 다리 화면이 위치 표시까지 담아 메인 로그인으로 보낸다.
  const {
    data: { user: sessionUser },
  } = await createClient().auth.getUser();
  if (!sessionUser) return <LoginBridge initialFeatureId={featureId} knownIds={KNOWN_IDS} />;

  // 로그인 뒤 판정(핸드폰·정지·권한)은 R3 와 같다.
  const user = await requireProgramAccess();
  return (
    <FeatureDictionary
      items={featureItems}
      categories={featureCategories}
      problems={featureProblems}
      scenes={scenesById}
      userEmail={user.email ?? ""}
      favoritesOwnerId={user.id}
      initialFeatureId={featureId}
    />
  );
}
