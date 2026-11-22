"use server";
// 원스톱 쇼츠를 상품에 붙이기 — 받는 화면(/products/video-inbox)의 「붙이기」(POST). MOV-20261119-01 계약 A6 3-2.
// 화면이 넘기는 값은 주소의 항목 번호(item)·영상 번호(video) 두 개뿐이다. 상품 번호·제목·공개 범위는
// 이 안에서 회원 세션으로 원스톱 행을 **처음부터 다시** 읽어 꺼낸다(GET 화면을 띄운 뒤 바뀐 기록은 여기서 다시 판정).
// 관리자 키 연결을 쓰지 않는다 — 회원 세션이어야 원스톱 행(본인 것만)·상품(본인 것만)이 DB 권한 정책으로도 막힌다.
import { requireProgramAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { checkInboxQuery } from "@/lib/productVideo";
import { readProjectVideo, saveProductVideo } from "@/lib/productVideoStore";

export interface AttachVideoActionResult { ok: boolean; duplicate: boolean; error: string; productId?: string }

export async function attachProductVideoAction(item: string, video: string): Promise<AttachVideoActionResult> {
  const user = await requireProgramAccess();
  const fail = (error: string): AttachVideoActionResult => ({ ok: false, duplicate: false, error });
  const q = checkInboxQuery(item, video);
  if ("error" in q) return fail(q.error);
  const supabase = await createClient();
  const found = await readProjectVideo(supabase, user.id, q.item, q.video);
  if ("error" in found) return fail(found.error);
  const saved = await saveProductVideo(supabase, user.id, found.raw);
  if (!saved.ok) return fail(saved.error);
  return { ok: true, duplicate: saved.duplicate, error: "", productId: found.input.productId };
}
