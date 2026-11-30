import { DraftsView } from "@/components/stock/DraftsView";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// S4 시황 초안(합성). 권한 확인은 (workspace)/layout.tsx의 requireProgramAccess()가 한다.
export default function DraftsPage() {
  return <DraftsView />;
}
