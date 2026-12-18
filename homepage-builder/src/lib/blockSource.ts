import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { createAdminClient } from "@/lib/supabase/admin";

/** 블록 코드(html·css·js). 흔적 삭제 사본(blocks/<id>.json)과 같은 모양이다. */
export type BlockCode = { id: string; templateId: number; name: string; title: string | string[]; html: string; css: string; js: string };

export const BLOCK_BUCKET = "homepage-builder-blocks"; // 비공개: 서버만 읽는다
export const ASSET_BUCKET = "homepage-builder-assets"; // 공개: 이미지·영상·썸네일

const cache = new Map<number, BlockCode>();

/**
 * 블록 코드를 읽는다.
 * - 내 PC 개발: HB_SOURCE(흔적 삭제 사본 폴더)가 있으면 파일로 읽는다.
 * - 운영: 비공개 버킷에서 서버 키로 받는다(블록 코드는 외부에 공개 주소로 노출하지 않는다).
 */
export async function getBlockCode(id: number): Promise<BlockCode | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  const hit = cache.get(id);
  if (hit) return hit;
  let code: BlockCode | null = null;
  const local = process.env.HB_SOURCE?.trim();
  if (local) {
    try {
      code = JSON.parse(await fs.readFile(path.join(local, "blocks", `${id}.json`), "utf8")) as BlockCode;
    } catch {
      code = null;
    }
  } else {
    const { data, error } = await createAdminClient().storage.from(BLOCK_BUCKET).download(`${id}.json`);
    if (!error && data) code = JSON.parse(await data.text()) as BlockCode;
  }
  if (code) cache.set(id, code);
  return code;
}

/** 썸네일·블록 이미지가 있는 주소의 앞부분. 개발은 /local-assets, 운영은 공개 버킷 주소. */
export function assetBase(): string {
  if (process.env.HB_SOURCE?.trim()) return "/local-assets";
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  return `${url}/storage/v1/object/public/${ASSET_BUCKET}`;
}
