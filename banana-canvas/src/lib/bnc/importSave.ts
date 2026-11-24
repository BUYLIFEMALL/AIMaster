import "server-only";
import sharp from "sharp";
import { createAdminClient } from "@/lib/supabase/admin";
import { outPath } from "@/lib/bnc/paths";
import { MAX_HISTORY, type OutputItem } from "@/lib/bnc/types";
import { remove, upload } from "@/lib/files";

// 다른 프로그램에서 보낸 그림 1장을 회원 본인 결과 기록(작업 종류 `import`)으로 저장한다.
// /api/import-result(이미지 변환 스튜디오)와 같은 저장 규칙 — 실제 형식 확인(sharp)·본인 경로·기록 최대 MAX_HISTORY건 정리.
// 2026-11-25 무료 이미지 → 바나나 캔버스 보내기(/api/import-free-image)에서 쓴다. AI 호출 없음.

/** base64 한도(Vercel 요청 본문 4.5MB 이하, 약 2.2MB 그림) — /api/import-result와 같다 */
export const MAX_IMPORT_B64 = 3_000_000;

export async function saveImportedImage(
  userId: string,
  img: { bytes: Buffer; ext: string; mime: string },
  meta: { title: string; importedFrom: string },
): Promise<{ id: string } | { error: string; status: number }> {
  const size = await sharp(img.bytes).metadata().catch(() => null);
  if (!size?.width || !size.height) return { error: "JPEG·PNG·WebP 그림만 저장할 수 있습니다.", status: 400 };

  const path = outPath(userId, crypto.randomUUID(), img.ext);
  if (!(await upload(path, img.bytes, img.mime))) return { error: "그림을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.", status: 500 };
  const outputs: OutputItem[] = [{ path, mime: img.mime, w: size.width, h: size.height }];
  const admin = createAdminClient();
  const { data: row, error } = await admin
    .from("banana_canvas_results")
    .insert({ user_id: userId, kind: "import", title: meta.title, options: { importedFrom: meta.importedFrom, format: img.ext }, outputs, model_used: "" })
    .select("id")
    .single();
  if (error || !row) {
    await remove([path]);
    return { error: "기록을 저장하지 못했습니다. 다시 시도해 주세요.", status: 500 };
  }

  // 기록은 최대 MAX_HISTORY건: 즐겨찾기가 아닌 오래된 것부터 정리(파일 포함) — /api/run과 같은 규칙
  const { data: old } = await admin
    .from("banana_canvas_results").select("id, outputs").eq("user_id", userId).eq("favorite", false)
    .order("created_at", { ascending: false }).range(MAX_HISTORY, MAX_HISTORY + 100);
  if (old?.length) {
    await admin.from("banana_canvas_results").delete().eq("user_id", userId).in("id", old.map((r) => r.id as string));
    await remove(old.flatMap((r) => ((r.outputs as OutputItem[]) ?? []).map((o) => o.path)));
  }
  return { id: row.id as string };
}
