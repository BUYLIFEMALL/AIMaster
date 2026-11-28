import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { retentionCutoff } from "@/lib/retention";
import { addCleanupCount, logCleanupUsage, type CleanupCounts } from "@/lib/cleanupUsageLog";
import { exemptInFilter, loadRetentionExemptIds } from "@/lib/retentionExempt";
import { remixCleanupTargets } from "@/lib/remixCleanup";
import { ORPHAN_BATCH, claimedDir, isOrphanCandidate, isUuid, unreferencedPaths, uploadDir } from "@/lib/remixUpload";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// 생성 콘텐츠 30일 자동 삭제(2026-10-21, lib/retention.ts). Vercel cron(vercel.json, 매일 새벽 3시 KST)이 부른다.
// 곡(트랙)·음원·커버·MR·WAV, 리믹스·리믹스 원곡을 생성일 기준 30일이 지나면 지운다(유예 마감 전에는 아무것도 안 함).
// 저장소 파일은 Storage API로 먼저 지우고 행을 지운다(행이 지워지면 파일 위치를 알 수 없어서).
// 정밀 기획 보관함(music_studio_projects)은 DB 예약 작업(pg_cron)이 따로 지운다.
// 관리자·시험 계정(profiles.retention_exempt)은 네 단계 모두에서 제외한다(2026-11-01 승인, docs/PLAN_20261031_RETENTION_EXEMPT_ACCOUNTS.md). 목록을 못 읽으면 아무것도 지우지 않는다.
const BUCKET = "music-audio";
const PREFIX = `${(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "")}/storage/v1/object/public/${BUCKET}/`;
const BATCH = 100;

function pathOf(url: unknown): string | null {
  if (typeof url !== "string" || !url.startsWith(PREFIX)) return null;
  return decodeURIComponent(url.slice(PREFIX.length).split("?")[0]) || null;
}

type Db = ReturnType<typeof createAdminClient>;

async function removeFiles(db: Db, urls: unknown[]): Promise<number> {
  const paths = Array.from(new Set(urls.map(pathOf).filter((p): p is string => !!p)));
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await db.storage.from(BUCKET).remove(paths.slice(i, i + 100));
    if (error) throw new Error(`storage remove failed: ${error.message}`);
  }
  return paths.length;
}

// 곡·변주 폴더({user}/{track id}/, {user}/{variant id}/)에 남은 파일을 모두 지운다(2026-10-21).
// 행이 가리키지 않게 된 파일(예: 「이 커버로 바꾸기」로 바뀐 예전 cover.jpg)도 함께 정리하기 위해서다.
// 폴더 이름이 곡·변주의 고유 번호라 다른 곡의 파일을 지우지 않는다.
async function removeFolders(db: Db, prefixes: string[]): Promise<number> {
  let count = 0;
  for (const prefix of prefixes) {
    const { data } = await db.storage.from(BUCKET).list(prefix, { limit: 1000 });
    const paths = (data ?? []).filter((f: { id: string | null }) => f.id).map((f: { name: string }) => `${prefix}/${f.name}`);
    if (paths.length) {
      const { error } = await db.storage.from(BUCKET).remove(paths);
      if (error) throw new Error(`storage remove failed: ${error.message}`);
      count += paths.length;
    }
  }
  return count;
}

type StorageFile = { name: string; id?: string | null; created_at?: string | null };

/** 5단계 — 회원 폴더마다 원래 경로·claimed 경로의 오래된 uuid 파일 중 원곡 행이 가리키지 않는 것만 지운다 */
async function removeOrphanUploads(db: Db, exemptIds: Set<string>): Promise<number> {
  const bucket = db.storage.from(BUCKET);
  const { data: userDirs, error: dirErr } = await bucket.list("", { limit: 1000 });
  if (dirErr) return 0;
  const now = Date.now();
  let removed = 0;
  for (const dir of (userDirs ?? []) as StorageFile[]) {
    if (removed >= ORPHAN_BATCH) break;
    if (dir.id || !isUuid(dir.name) || exemptIds.has(dir.name)) continue;
    const dirs = [uploadDir(dir.name), claimedDir(dir.name)];
    const listings = await Promise.all(dirs.map((p) => bucket.list(p, { limit: 1000 })));
    if (listings.some((l: { error: unknown }) => l.error)) continue;
    const candidates = dirs.flatMap((p, i) =>
      ((listings[i].data ?? []) as StorageFile[]).filter((f) => isOrphanCandidate(f, now)).map((f) => `${p}/${f.name}`),
    );
    if (!candidates.length) continue;
    const { data: refs, error: refErr } = await db
      .from("music_remix_sources")
      .select("audio_url")
      .eq("user_id", dir.name)
      .like("audio_url", "%/remix-sources/%")
      .limit(1000);
    if (refErr) continue;
    const rows = (refs ?? []) as { audio_url: unknown }[];
    const targets = unreferencedPaths(candidates, rows.map((r) => r.audio_url), rows.length >= 1000).slice(0, ORPHAN_BATCH - removed);
    if (!targets.length) continue;
    const { error: rmErr } = await bucket.remove(targets);
    if (!rmErr) removed += targets.length;
  }
  return removed;
}

export async function GET(request: NextRequest) {
  // 비밀값이 비어 있으면 「Bearer undefined」로 통과되는 사고를 막는다(docs/ERROR_LESSONS.md 2026-10-20).
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const cutoff = retentionCutoff();
  if (!cutoff) return NextResponse.json({ ok: true, skipped: "grace period" });
  const iso = cutoff.toISOString();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = createAdminClient() as any;
  const result = { tracks: 0, plannings: 0, remixes: 0, sources: 0, files: 0 };
  const exemptIds = await loadRetentionExemptIds(db);
  const exempt = exemptInFilter(exemptIds);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const notExempt = (q: any) => (exempt ? q.not("user_id", "in", exempt) : q);

  // 1) 곡(트랙): 음원·커버·MR·WAV 파일 → 트랙 행(변형·MR·WAV는 함께 지워짐)
  // 「생성 중」도 지운다(2026-11-03): 생성은 몇 분이면 끝나므로 30일 지난 「생성 중」은 멈춘 행이다(9월 곡 2개가 그대로 남아 있었음).
  const { data: tracks, error: tracksErr } = await notExempt(db
    .from("music_tracks")
    .select(
      "id, user_id, music_track_media(urls), music_track_variants!track_id(id, audio_url, image_url, music_track_mr(instrumental_url, vocal_url, stems), music_track_wav(wav_url))",
    )
    .lte("created_at", iso)
    .limit(BATCH));
  if (tracksErr) throw new Error(`track select failed: ${tracksErr.message}`);
  if (tracks?.length) {
    const urls: unknown[] = [];
    for (const t of tracks) {
      // Suno 커버 이미지·뮤직비디오(v1.31)
      for (const m of t.music_track_media ?? []) urls.push(...(m.urls ?? []));
      for (const v of t.music_track_variants ?? []) {
        urls.push(v.audio_url, v.image_url);
        for (const m of v.music_track_mr ?? []) urls.push(m.instrumental_url, m.vocal_url, ...Object.values(m.stems ?? {}));
        for (const w of v.music_track_wav ?? []) urls.push(w.wav_url);
      }
    }
    result.files += await removeFiles(db, urls);
    const folders: string[] = [];
    for (const t of tracks) {
      folders.push(`${t.user_id}/${t.id}`);
      for (const v of t.music_track_variants ?? []) folders.push(`${t.user_id}/${v.id}`);
    }
    result.files += await removeFolders(db, folders);
    const { error } = await db.from("music_tracks").delete().in("id", tracks.map((t: { id: string }) => t.id));
    if (error) throw new Error(`track delete failed: ${error.message}`);
    result.tracks = tracks.length;
    // 30일 정리 기록 — 회원별 지운 곡 수(공용 기준 코드 cleanup-usage-log 사본, 기록 실패해도 정리는 계속)
    const counts: CleanupCounts = new Map();
    for (const t of tracks as { user_id: string }[]) addCleanupCount(counts, t.user_id, "tracks");
    await logCleanupUsage(db, "music-automation", counts);
  }

  // 2) 곡이 하나도 남지 않은 30일 지난 기획
  const { data: plannings, error: planningsErr } = await notExempt(db
    .from("music_plannings")
    .select("id, music_tracks(id)")
    .lte("created_at", iso)
    .limit(BATCH));
  if (planningsErr) throw new Error(`planning select failed: ${planningsErr.message}`);
  const emptyPlannings = (plannings ?? []).filter((p: { music_tracks: unknown[] }) => !p.music_tracks?.length);
  if (emptyPlannings.length) {
    await db.from("music_plannings").delete().in("id", emptyPlannings.map((p: { id: string }) => p.id));
    result.plannings = emptyPlannings.length;
  }

  // 3) 리믹스: 결과 음원·커버 + 리믹스 폴더 {user}/remix/{remix}/ 전체(2026-11-22, 이전 hop·토큰 경로·미확인 업로드 파일) → 리믹스 행(결과 행은 함께 지워짐)
  const { data: remixes, error: remixesErr } = await notExempt(db
    .from("music_track_remixes")
    .select("id, user_id, music_track_remix_variants(audio_url, image_url)")
    .lte("created_at", iso)
    .limit(BATCH));
  if (remixesErr) throw new Error(`remix select failed: ${remixesErr.message}`);
  if (remixes?.length) {
    const { urls, folders } = remixCleanupTargets(remixes);
    result.files += await removeFiles(db, urls);
    result.files += await removeFolders(db, folders);
    await db.from("music_track_remixes").delete().in("id", remixes.map((r: { id: string }) => r.id));
    result.remixes = remixes.length;
  }

  // 4) 리믹스가 남지 않은 30일 지난 리믹스 원곡(직접 올린 원곡 파일만 지움 — 내 곡에서 고른 원곡은 그 곡이 지울 때 함께 지워짐)
  // 원곡↔리믹스 연결이 두 개(source_id·second_source_id, v1.37 0019)라 이름을 붙여 따로 받는다 — 하나로 받으면 조회가 PGRST201로 실패해 이 단계가 통째로 건너뛰어졌다(2026-11-03 발견).
  const { data: sources, error: sourcesErr } = await notExempt(db
    .from("music_remix_sources")
    .select("id, audio_url, main:music_track_remixes!source_id(id), second:music_track_remixes!second_source_id(id)")
    .lte("created_at", iso)
    .limit(BATCH));
  if (sourcesErr) throw new Error(`remix source select failed: ${sourcesErr.message}`);
  const emptySources = (sources ?? []).filter((s: { main: unknown[]; second: unknown[] }) => !s.main?.length && !s.second?.length);
  if (emptySources.length) {
    result.files += await removeFiles(
      db,
      emptySources.map((s: { audio_url: string }) => s.audio_url).filter((u: string) => u?.includes("/remix-sources/")),
    );
    await db.from("music_remix_sources").delete().in("id", emptySources.map((s: { id: string }) => s.id));
    result.sources = emptySources.length;
  }

  // 5) 행 없는 올리기 파일(2026-11-28, MUSIC-REMIX-UPLOAD-413): 서명 업로드 뒤 창을 닫았거나 완료가 원곡 행 저장 전에 끊긴 파일.
  // 지우는 조건(셋 다 증명될 때만): 예외 회원 아님 · 이름이 `{uuid}.{허용 확장자}`이고 24시간 지남 · 그 파일을 가리키는 원곡 행 없음.
  // 예전 방식 파일(`{시각}.{ext}`)·폴더·진행 중(24시간 안)·행이 가리키는 파일은 건드리지 않는다. 목록·행을 못 읽으면 그 회원은 건너뛴다(삭제 0).
  // 판정: lib/remixUpload.ts isOrphanCandidate·unreferencedPaths
  const uploads = await removeOrphanUploads(db, exemptIds);

  return NextResponse.json({ ok: true, cutoff: iso, ...result, uploads });
}
