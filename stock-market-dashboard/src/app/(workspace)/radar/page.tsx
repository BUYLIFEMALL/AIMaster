import { RadarView } from "@/components/stock/RadarView";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// S1 관심종목 조건 레이더(합성). 권한 확인은 (workspace)/layout.tsx의 requireProgramAccess()가 한다.
export default function RadarPage() {
  return <RadarView />;
}
