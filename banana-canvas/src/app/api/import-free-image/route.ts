import { NextResponse, type NextRequest } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { json } from "@/lib/aiRoute";
import { readResaveBody } from "@/lib/bnc/resaveReceiver";
import { MAX_IMPORT_B64, saveImportedImage } from "@/lib/bnc/importSave";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// 2026-11-25: AI 무료 이미지 자동화 「🍌 바나나 캔버스로」 — 회원이 누른 그림 1장을 본인 바나나 기록(작업 종류 `import`)으로 저장.
// 이 경로는 무료 이미지 주소만 CORS로 허용한다(공용 resave-receiver 사본의 허용 주소는 변환 스튜디오 하나라 그대로 둔다).
// 본문 읽기·형식 판별은 공용 readResaveBody, 저장 규칙은 /api/import-result와 같은 saveImportedImage. AI 호출 없음.
const FREE_IMAGE_ORIGIN = "https://free-image-studio.buylife.xyz";

function cors(origin: string | null): Record<string, string> {
  return origin === FREE_IMAGE_ORIGIN
    ? { "Access-Control-Allow-Origin": FREE_IMAGE_ORIGIN, "Access-Control-Allow-Credentials": "true", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", Vary: "Origin" }
    : {};
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: cors(request.headers.get("origin")) });
}

export async function POST(request: NextRequest) {
  const res = await importPost(request);
  for (const [k, v] of Object.entries(cors(request.headers.get("origin")))) res.headers.set(k, v);
  return res;
}

async function importPost(request: NextRequest) {
  // 무료 이미지 화면에서 온 요청만(다른 사이트가 회원 쿠키로 기록을 채우지 못하게)
  if (request.headers.get("origin") !== FREE_IMAGE_ORIGIN) return json({ error: "AI 무료 이미지 화면에서만 보낼 수 있습니다." }, 403);
  const access = await checkProgramAccessApi();
  if (!access.allowed) return json({ error: access.error }, access.status);
  const r = readResaveBody(await request.text(), MAX_IMPORT_B64);
  if (!r.ok) return json({ error: r.error }, r.status);
  const saved = await saveImportedImage(access.user.id, r, { title: r.label ? `${r.label} · 무료 이미지` : "무료 이미지에서 가져옴", importedFrom: "free-image-studio" });
  return "error" in saved ? json({ error: saved.error }, saved.status) : json({ id: saved.id });
}
