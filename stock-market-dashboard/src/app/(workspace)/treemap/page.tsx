import { TreemapView } from "@/components/stock/TreemapView";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// S3 업종 트리맵(합성). 권한 확인은 (workspace)/layout.tsx의 requireProgramAccess()가 한다.
export default function TreemapPage() {
  return <TreemapView />;
}
