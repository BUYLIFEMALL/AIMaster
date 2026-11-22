"use client";

import { createClient } from "@/lib/supabase/client";
import { isAnimatedWebp } from "@/lib/gifHandoff";
import { precheckCustomSectionUploadAction, precheckMemberUploadAction } from "@/lib/actions/images";

const PRECHECK_FAILED = "업로드 준비를 확인하지 못했습니다. 새로고침한 뒤 다시 시도해 주세요.";

// 판정을 부르고 결과를 화면 안내 한 줄로(저장공간이 가득 차면 저장공간 보기 주소를 함께).
// 서버 동작은 네트워크 오류면 거부되고 5xx·배포 교체·redirect면 값 없이 끝난다 — 둘 다 예외 대신 안내로 돌려준다.
async function precheckMessage(
  run: () => Promise<{ error?: string; upgradeUrl?: string } | undefined>,
): Promise<string | null> {
  const pre = await run().catch(() => undefined);
  if (!pre) return PRECHECK_FAILED;
  if (!pre.error) return null;
  return pre.upgradeUrl ? `${pre.error} (저장공간 보기: ${pre.upgradeUrl})` : pre.error;
}

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
// v1.28: 섹션 이미지는 움직이는 GIF도 받는다(GIF 자동화에서 보내기·직접 올리기). 상품 사진(AI 분석용)은 그대로.
const SECTION_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export interface UploadImageDirectResult {
  url?: string;
  error?: string;
}

/**
 * 이미지 파일을 브라우저에서 Supabase Storage로 직접 업로드한다(서버 액션을 거치지 않음).
 * Vercel 서버리스 함수 요청 본문 크기 제한을 우회하기 위한 패턴 — insta_auto_poster/threads와 동일
 * (lib/uploadImageClient.ts 참고). Storage 버킷 RLS가 "{auth.uid()}/파일명" 경로에만 쓰기를
 * 허용하므로 본인 폴더 밖에는 못 쓴다.
 */
export async function uploadImageDirect(file: File): Promise<UploadImageDirectResult> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return { error: "JPG, PNG, WEBP 형식의 이미지만 업로드할 수 있습니다." };
  }
  if (file.size > MAX_FILE_SIZE) {
    return { error: "파일 용량은 10MB 이하만 업로드할 수 있습니다." };
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "로그인이 필요합니다." };
  }

  // 올리기 전 판정(권한·저장공간) — 막히면 파일을 올리지 않는다(ECOM-DETAIL-UPLOAD-QUOTA-REST)
  const blocked = await precheckMessage(() => precheckMemberUploadAction(file.size));
  if (blocked) return { error: blocked };

  const ext = file.type.split("/")[1] ?? "jpg";
  const path = `${user.id}/products/${crypto.randomUUID()}.${ext}`;

  const { error } = await supabase.storage
    .from("shop-detail-images")
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) {
    return { error: error.message };
  }

  const { data } = supabase.storage.from("shop-detail-images").getPublicUrl(path);
  return { url: data.publicUrl };
}

/**
 * 상품 상세페이지의 특정 섹션에 직접 보유한 이미지를 올린다(AI 생성이 아님).
 * `.../custom/`에 저장해서 `.../generated/`(나노바나나 생성)와 경로로 구분한다.
 */
export async function uploadCustomSectionImage(
  productId: string,
  sectionKey: string,
  file: File,
): Promise<UploadImageDirectResult> {
  if (!SECTION_MIME_TYPES.has(file.type)) {
    return { error: "JPG, PNG, WEBP, GIF 형식의 이미지만 업로드할 수 있습니다." };
  }
  if (file.size > MAX_FILE_SIZE) {
    return { error: "파일 용량은 10MB 이하만 업로드할 수 있습니다." };
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "로그인이 필요합니다." };
  }

  // 올리기 전 판정(권한·본인 상품·저장공간) — 막히면 파일을 올리지 않는다(ECOM-DETAIL-CUSTOM-IMAGE-QUOTA)
  const blocked = await precheckMessage(() => precheckCustomSectionUploadAction(productId, file.size));
  if (blocked) return { error: blocked };

  const ext = file.type.split("/")[1] ?? "jpg";
  // 2026-11-15: 움직이는 WebP는 이름 끝을 -anim.webp로 — 화면·ZIP이 주소만 보고 GIF처럼 원본을 지킨다(isAnimatedImageUrl)
  let anim = "";
  if (file.type === "image/webp") {
    const head = new Uint8Array(await file.slice(0, 32).arrayBuffer());
    if (isAnimatedWebp(head)) anim = "-anim";
  }
  const path = `${user.id}/products/${productId}/custom/${sectionKey}-${Date.now()}${anim}.${ext}`;

  const { error } = await supabase.storage
    .from("shop-detail-images")
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) {
    return { error: error.message };
  }

  const { data } = supabase.storage.from("shop-detail-images").getPublicUrl(path);
  return { url: data.publicUrl };
}

const MAX_SPEC_DOC_SIZE = 10 * 1024 * 1024;

/**
 * v1.16: 상품 사양서 PDF를 본인 폴더(`<회원id>/products/docs/`)에 올린다. 서버 액션 본문 한도(1MB)를
 * 넘기 쉬워 이미지와 같은 방식으로 브라우저가 직접 올리고, 분석 때 서버가 내려받아 Gemini에 문서로 넘긴다.
 * 30일 정리 작업이 상품에 연결되지 않은 이 폴더 파일을 함께 지운다.
 */
export async function uploadSpecDocument(file: File): Promise<UploadImageDirectResult> {
  if (file.type !== "application/pdf") {
    return { error: "PDF 파일만 올릴 수 있습니다. TXT·MD는 내용이 바로 입력칸에 들어갑니다." };
  }
  if (file.size > MAX_SPEC_DOC_SIZE) {
    return { error: "사양서 PDF는 10MB 이하만 올릴 수 있습니다." };
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "로그인이 필요합니다." };
  }

  // 올리기 전 판정(권한·저장공간) — 막히면 파일을 올리지 않는다(ECOM-DETAIL-UPLOAD-QUOTA-REST)
  const blocked = await precheckMessage(() => precheckMemberUploadAction(file.size));
  if (blocked) return { error: blocked };

  const path = `${user.id}/products/docs/${crypto.randomUUID()}.pdf`;
  const { error } = await supabase.storage
    .from("shop-detail-images")
    .upload(path, file, { contentType: "application/pdf", upsert: false });
  if (error) {
    return { error: error.message };
  }

  const { data } = supabase.storage.from("shop-detail-images").getPublicUrl(path);
  return { url: data.publicUrl };
}
