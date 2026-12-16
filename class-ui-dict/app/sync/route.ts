// 옛 주소 전용 동기화 화면(R4). 새 주소에서는 middleware 가 / 로 보낸다.
import { renderPage } from "@/lib/render";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const runtime = "nodejs";

export const GET = () => renderPage({ kind: "list" });
