import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseObjRef } from "@/lib/project";

// 회원 파일: 비공개 저장소 하나(homepage-builder-user)를 회원 폴더 <user_id>/ 로 나눠 쓴다.
// 경로에 회원 번호가 있으면 메인 사이트가 그 회원 사용량으로 합산한다 → 회원 용량 하나를 모든 프로그램이 같이 쓴다.
export const USER_BUCKET = "homepage-builder-user";
export const STORAGE_PAGE = "https://www.buylife.xyz/storage";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class QuotaError extends Error {
  constructor(public usedBytes: number, public quotaBytes: number) {
    super(`저장공간이 가득 찼습니다(${mb(usedBytes)} / ${mb(quotaBytes)}). 저장공간을 늘리거나 안 쓰는 자료를 정리한 뒤 다시 시도해 주세요.`);
  }
}
const mb = (b: number) => (b >= 1024 ** 3 ? `${(b / 1024 ** 3).toFixed(1)}GB` : `${Math.round(b / 1024 ** 2)}MB`);

/** 새로 저장하기 전에 회원 용량을 확인한다. 꽉 찼으면 새 저장만 막는다(기존 자료는 그대로). */
export async function assertQuota(userId: string, addBytes: number): Promise<void> {
  const admin = createAdminClient();
  const { data: pol } = await admin.rpc("member_storage_policy", { uid: userId });
  const quota = (Array.isArray(pol) ? pol[0] : pol)?.quota_bytes as number | null | undefined;
  if (quota === null || quota === undefined) return; // 관리자·시험 계정 등 한도 없음
  const { data: use } = await admin.from("member_storage_usage").select("bytes").eq("user_id", userId).maybeSingle();
  const used = Number(use?.bytes ?? 0);
  if (used + addBytes > Number(quota)) throw new QuotaError(used, Number(quota));
}

export function newFileName(ext: string): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
}

/** 회원 폴더에 파일을 올리고 프로젝트에 넣을 참조(obj:…)를 돌려준다. */
export async function saveUserFile(userId: string, projectId: string, data: Uint8Array, contentType: string): Promise<string> {
  await assertQuota(userId, data.length);
  const ext = contentType.includes("png") ? "png" : contentType.includes("jpeg") ? "jpg" : contentType.includes("gif") ? "gif" : contentType.includes("svg") ? "svg" : "webp";
  const path = `${userId}/${projectId}/${newFileName(ext)}`;
  const { error } = await createAdminClient().storage.from(USER_BUCKET).upload(path, data, { contentType, upsert: false });
  if (error) throw new Error("파일을 저장하지 못했습니다.");
  return `obj:${USER_BUCKET}/${path}`;
}

/** 참조가 이 회원 것인지(경로 첫 폴더 = 회원 번호). 다른 회원 파일은 절대 열지 않는다. */
export function ownsRef(userId: string, ref: string): boolean {
  const o = parseObjRef(ref);
  return !!o && o.path.split("/")[0] === userId && !o.path.includes("..");
}

/** 회원 파일 참조들을 잠시 쓸 수 있는 주소로 바꾼다(비공개는 서명 주소, 공개 저장소는 공개 주소). */
export async function signRefs(userId: string, refs: string[], seconds = 3600): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const byBucket = new Map<string, string[]>();
  for (const r of new Set(refs)) {
    if (!ownsRef(userId, r)) continue;
    const o = parseObjRef(r)!;
    byBucket.set(o.bucket, [...(byBucket.get(o.bucket) ?? []), o.path]);
  }
  const admin = createAdminClient();
  const { data: buckets } = await admin.storage.listBuckets();
  const isPublic = new Map((buckets ?? []).map((b) => [b.id, b.public]));
  for (const [bucket, paths] of byBucket) {
    if (isPublic.get(bucket)) {
      for (const p of paths) out.set(`obj:${bucket}/${p}`, admin.storage.from(bucket).getPublicUrl(p).data.publicUrl);
      continue;
    }
    const { data } = await admin.storage.from(bucket).createSignedUrls(paths, seconds);
    for (const s of data ?? []) if (s.signedUrl && s.path) out.set(`obj:${bucket}/${s.path}`, s.signedUrl);
  }
  return out;
}

export type MyFile = { ref: string; name: string; bucket: string; createdAt: string | null };

/** 이 회원이 AIMaster 여러 프로그램에서 만든 본인 그림 목록(회원 번호로 시작하는 폴더만). */
export async function listMyImages(userId: string, limit = 120): Promise<MyFile[]> {
  if (!UUID.test(userId)) return [];
  const admin = createAdminClient();
  const { data: buckets } = await admin.storage.listBuckets();
  const files: MyFile[] = [];
  async function walk(bucket: string, prefix: string, depth: number) {
    if (files.length >= limit || depth > 3) return;
    const { data } = await admin.storage.from(bucket).list(prefix, { limit: 100, sortBy: { column: "created_at", order: "desc" } });
    for (const it of data ?? []) {
      if (files.length >= limit) return;
      const path = `${prefix}/${it.name}`;
      if (!it.id) { await walk(bucket, path, depth + 1); continue; }
      const mime = (it.metadata as { mimetype?: string } | null)?.mimetype ?? "";
      if (!mime.startsWith("image/") && !/\.(webp|png|jpe?g|gif)$/i.test(it.name)) continue;
      files.push({ ref: `obj:${bucket}/${path}`, name: it.name, bucket, createdAt: it.created_at ?? null });
    }
  }
  const ordered = [USER_BUCKET, ...(buckets ?? []).map((b) => b.id).filter((id) => id !== USER_BUCKET && !id.startsWith("homepage-builder-"))];
  for (const b of ordered) await walk(b, userId, 0);
  return files;
}

/** 일반 회원의 30일 지난 파일 정리(retention_exempt 회원 제외 — 연장 회원은 메인 중앙 정리가 맡음). */
export async function cleanupExpired(days = 30): Promise<{ removed: number }> {
  const admin = createAdminClient();
  const cutoff = Date.now() - days * 86_400_000;
  const { data: folders } = await admin.storage.from(USER_BUCKET).list("", { limit: 1000 });
  let removed = 0;
  for (const f of folders ?? []) {
    if (!UUID.test(f.name)) continue;
    const { data: prof } = await admin.from("profiles").select("retention_exempt").eq("id", f.name).maybeSingle();
    if (prof?.retention_exempt) continue;
    const { data: projects } = await admin.storage.from(USER_BUCKET).list(f.name, { limit: 1000 });
    for (const p of projects ?? []) {
      const { data: items } = await admin.storage.from(USER_BUCKET).list(`${f.name}/${p.name}`, { limit: 1000 });
      const old = (items ?? []).filter((i) => i.id && i.created_at && Date.parse(i.created_at) < cutoff).map((i) => `${f.name}/${p.name}/${i.name}`);
      if (old.length) { await admin.storage.from(USER_BUCKET).remove(old); removed += old.length; }
    }
  }
  return { removed };
}

/** 화면 진입 정리: 이 회원의 30일 지난 파일만 지운다(retention_exempt 회원은 건너뜀). */
export async function cleanupUser(userId: string, days = 30): Promise<number> {
  if (!UUID.test(userId)) return 0;
  const admin = createAdminClient();
  const { data: prof } = await admin.from("profiles").select("retention_exempt").eq("id", userId).maybeSingle();
  if (prof?.retention_exempt) return 0;
  const cutoff = Date.now() - days * 86_400_000;
  const { data: projects } = await admin.storage.from(USER_BUCKET).list(userId, { limit: 1000 });
  let removed = 0;
  for (const p of projects ?? []) {
    const { data: items } = await admin.storage.from(USER_BUCKET).list(`${userId}/${p.name}`, { limit: 1000 });
    const old = (items ?? []).filter((i) => i.id && i.created_at && Date.parse(i.created_at) < cutoff).map((i) => `${userId}/${p.name}/${i.name}`);
    if (old.length) { await admin.storage.from(USER_BUCKET).remove(old); removed += old.length; }
  }
  return removed;
}
