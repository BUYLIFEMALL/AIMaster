import "server-only";
// 상품에 쇼츠(유튜브) 참조 저장·읽기 — 서버 내부 함수. MOV-20261119-01.
// **공개 서버 동작("use server")이 아니다.** 브라우저가 직접 부를 수 없다. 부르는 곳은 받는 화면(app/(dashboard)/products/video-inbox),
// 붙이기 서버 동작(lib/actions/productVideos.ts), 상품 화면 목록(components/products/ProductVideos.tsx)뿐이고,
// 모두 로그인·이용 권한을 확인한 뒤 회원 세션의 DB 연결과 회원 번호를 넘긴다.
// 순서와 판정은 lib/productVideo.ts attachVideo(다시 검사 → 본인 상품 확인 → 저장). 관리자 키 연결을 넘기지 말 것 —
// 회원 세션이어야 DB 권한 정책(본인 행·본인 상품·원스톱 본인 행)이 한 번 더 막는다.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import {
  attachVideo, pickProjectVideo, INBOX_NOT_FOUND, NOT_OWN_PRODUCT,
  type AttachResult, type ProjectVideoRaw, type VideoInput, type VideoStore,
} from "@/lib/productVideo";

type Db = SupabaseClient<Database>;
// 원스톱 표(shorts_onestop_items)는 이 앱 DB 타입에 없어 그 한 번만 느슨하게 읽는다
type Loose = { from: (table: string) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any

async function ownProductLabel(supabase: Db, uid: string, productId: string): Promise<string | null> {
  const { data } = await supabase.from("shop_products").select("id, product_label, name").eq("id", productId).eq("user_id", uid).maybeSingle();
  return data ? data.product_label || data.name || "상품" : null;
}

export async function saveProductVideo(supabase: SupabaseClient<Database>, userId: string, raw: unknown): Promise<AttachResult> {
  const store: VideoStore = {
    ownProductLabel: (uid, productId) => ownProductLabel(supabase, uid, productId),
    async insert(uid, v) {
      // 같은 상품·같은 영상이 이미 있으면 아무것도 바꾸지 않는다(on conflict do nothing) → 돌아온 줄이 없으면 중복
      const { data, error } = await supabase.from("shop_product_videos").upsert({
        user_id: uid, product_id: v.productId, video_id: v.videoId, title: v.title, privacy: v.privacy,
        publish_at: v.publishAt, uploaded_at: v.uploadedAt, source_item_id: v.sourceItemId,
      }, { onConflict: "user_id,product_id,video_id", ignoreDuplicates: true }).select("id");
      if (error) return error.code === "42501" ? "denied" : { error: error.message };
      return data && data.length ? "inserted" : "duplicate";
    },
  };
  try {
    return await attachVideo(store, userId, raw);
  } catch {
    return { ok: false, duplicate: false, error: "저장 중 오류가 났습니다. 잠시 뒤 다시 보내 주세요." };
  }
}

export interface ProjectVideoFound { raw: ProjectVideoRaw; input: VideoInput; productLabel: string }

/**
 * 원스톱 프로젝트 행을 **회원 세션으로** 다시 읽어 붙일 값을 꺼낸다(계약 3-2의 3~6번 + 본인 상품 확인).
 * 남의 항목·없는 항목·지운 항목은 같은 문구. 받는 화면(GET)과 붙이기(POST)가 매번 처음부터 부른다.
 */
export async function readProjectVideo(supabase: Db, userId: string, itemId: string, videoId: string): Promise<ProjectVideoFound | { error: string }> {
  try {
    const { data, error } = await (supabase as unknown as Loose)
      .from("shorts_onestop_items").select("data").eq("id", itemId).eq("user_id", userId).eq("kind", "project").maybeSingle();
    if (error || !data) return { error: INBOX_NOT_FOUND };
    const picked = pickProjectVideo(itemId, (data as { data: unknown }).data, videoId);
    if ("error" in picked) return picked;
    const productLabel = await ownProductLabel(supabase, userId, picked.input.productId);
    if (productLabel === null) return { error: NOT_OWN_PRODUCT };
    return { ...picked, productLabel };
  } catch {
    return { error: INBOX_NOT_FOUND };
  }
}

export interface ProductVideoRow { id: string; video_id: string; title: string; privacy: string; publish_at: string | null; created_at: string }

/** 상품에 붙은 영상 목록(본인 행만). 표가 아직 없는 DB나 오류면 빈 목록 — 상품 화면이 깨지지 않게 */
export async function listProductVideos(supabase: Db, userId: string, productId: string): Promise<ProductVideoRow[]> {
  try {
    const { data, error } = await supabase.from("shop_product_videos")
      .select("id, video_id, title, privacy, publish_at, created_at")
      .eq("product_id", productId).eq("user_id", userId).order("created_at", { ascending: false }).limit(20);
    return error || !data ? [] : data;
  } catch {
    return [];
  }
}
