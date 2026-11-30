import { ScreenerView } from "@/components/stock/ScreenerView";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// S1 관심종목 조건 검색(합성, D10: 「레이더」→「검색」). 권한 확인은 (workspace)/layout.tsx의 requireProgramAccess()가 한다.
export default function ScreenerPage() {
  return <ScreenerView />;
}
