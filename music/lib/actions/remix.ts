"use server";

import { revalidatePath } from "next/cache";
import { requireProgramAccess, logProgramUsage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { resolveApiKey } from "@/lib/apiKeys";
import { generateLyrics, generateRemixStyle } from "@/lib/ai/musicPrompts";
import { pickSourceDuration } from "@/lib/remixSourceDuration";
import { planRemixLyrics, styleWithDuet, type RemixSourceSong } from "@/lib/remixLyricsSource";
import {
  requestSunoRemix,
  requestSunoRemixMode,
  toSunoVocalGender,
} from "@/lib/ai/suno";
import { markRemixFailed } from "@/lib/remixSync";
import { pickRemixModel } from "@/lib/remixModel";
import { runRemixCallback } from "@/lib/remixCallbackWiring";
import { REMIX_CALLBACK_SELECT, remixManualEntry } from "@/lib/remixEntry";
import type { RemixMode, RemixStatus, VocalGender } from "@/types/database.types";
import { signStorageUrl, SUNO_FETCH_TTL_SECONDS } from "@/lib/storageSign";
import { randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkStorageQuota } from "@/lib/storage/storageQuota";
import {
  DUPLICATE_NOTICE,
  IN_PROGRESS_NOTICE,
  checkQuotaAfterUpload,
  checkUploadRequest,
  claimedDir,
  createSubmitDeadline,
  finalizeUpload,
  parseUploadPath,
  requestingMarker,
  runGuardedSunoStep,
  submitNotice,
  unknownMarker,
  uploadDir,
  uploadPathFor,
  withStepTimeout,
} from "@/lib/remixUpload";

export interface CreateRemixState {
  error?: string;
  needsApiKey?: string; // "openai" | "suno"
  sourceId?: string;
  /** 업로드 제출: 부분 접수·결과 확인 필요·이미 접수됨 안내(화면은 자동 이동 대신 이 문구와 링크를 보여 준다) */
  notice?: string;
  /** 원곡 번호를 아직 모를 때(다른 요청이 처리 중) 리믹스 목록으로 안내 */
  goToList?: boolean;
  storageFull?: boolean;
  upgradeUrl?: string;
}

const REMIX_BUCKET = "music-audio";
// 공용 사본 lib/storage/storageQuota.ts는 rpc만 쓰는 간단한 형식을 받는다 — 타입이 지정된 관리자 클라이언트를 그 형식으로 넘긴다(사본은 고치지 않음)
const quotaClient = (c: ReturnType<typeof createAdminClient>) => c as unknown as Parameters<typeof checkStorageQuota>[0];

const MAX_REMIX_COUNT = 10;

// v1.63(2026-11-23): 리믹스 계열의 prompt·lyrics는 그대로 불리는 「가사」다(매시업 실측·공식 문서).
// 가사가 비면 지시문이 아니라 원곡 저장 가사 또는 새로 쓴 가사를 보낸다 — 판단은 lib/remixLyricsSource.ts.

// Suno "duration" 파라미터(V5_5+customMode에서만 적용, 10~360초)를 안 넣으면 원곡이 3분짜리여도
// 결과가 33초로 아주 짧게 나오는 문제를 실사용 테스트로 발견했다(2026-08-17, lib/ai/suno.ts 주석
// 참고) — 항상 명시적으로 넘긴다. 기존 곡을 재사용하면 그 곡의 실제 길이를, 새로 업로드한
// 파일이면(길이를 아직 모르므로) 기본 3분을 쓴다.
const MIN_REMIX_DURATION_SECONDS = 10;
const MAX_REMIX_DURATION_SECONDS = 360;
const DEFAULT_REMIX_DURATION_SECONDS = 180;

function clampDuration(seconds: number | null | undefined): number {
  if (!seconds || Number.isNaN(seconds)) return DEFAULT_REMIX_DURATION_SECONDS;
  return Math.min(Math.max(Math.round(seconds), MIN_REMIX_DURATION_SECONDS), MAX_REMIX_DURATION_SECONDS);
}

/**
 * n8n(Make.com) 시나리오 41(리믹스) 대응: 업로드한(또는 이미 생성한 곡에서 재사용한) 원곡
 * 오디오를 "원하는 느낌"에 맞춰 count(1~10)개의 새 스타일로 리믹스한다. count가 2 이상이면
 * generateTracksAction의 대량생성과 동일한 방식으로, 이번 배치에서 이미 나온 스타일과
 * 겹치지 않게 매번 새로 GPT 스타일을 만든다.
 *
 * 원본 소스는 셋 중 하나다(music_remix_sources로 그룹화 — 2026-08-20):
 * - sourceId가 있으면: 이미 만들어둔 리믹스 원본 그룹에 새 시도를 추가하는 경우(재업로드/재선택 불필요).
 * - sourceVariantId가 있으면: 완성곡 카드의 "이 곡으로 리믹스" 버튼으로 넘어온 경우 —
 *   해당 트랙에 대한 소스 그룹이 이미 있으면 재사용, 없으면 새로 만든다(같은 곡을 여러 번
 *   리믹스해도 소스 그룹은 하나로 유지되어야 "원곡 → 리믹스 목록" 구조가 성립함).
 * - 둘 다 없으면: 사용자가 새로 업로드한 오디오 파일을 본인 Storage 경로에 저장하고, 그 파일을
 *   나타내는 새 소스 그룹(kind='upload')을 만든다.
 */
export async function createRemixAction(formData: FormData): Promise<CreateRemixState> {
  // 업로드 가지의 제출 마감(270초)은 액션 시작부터 센다 — 페이지 maxDuration 300초 안(app/(dashboard)/remix/new/page.tsx)
  const deadline = createSubmitDeadline(Date.now());
  const user = await requireProgramAccess();
  const supabase = await createClient();
  const uploadedPath = String(formData.get("uploadedPath") ?? "").trim() || null;
  // 업로드 가지만 마감·요청 직전 표시·결과 불명 구분을 쓴다. 내 곡·MR·원곡 묶음 가지는 지금과 같다.
  let guarded = false;

  const desiredFeel = String(formData.get("desiredFeel") ?? "").trim();
  if (!desiredFeel) return { error: "원하는 느낌/분위기를 입력해주세요." };

  const sourceTitle = String(formData.get("sourceTitle") ?? "").trim() || null;
  const lyrics = String(formData.get("lyrics") ?? "").trim() || null;
  const vocalGenderRaw = String(formData.get("vocalGender") ?? "").trim();
  const vocalGender = (vocalGenderRaw || null) as VocalGender | null;
  const lang = String(formData.get("lang") ?? "").trim() || "한국어";
  const styleWeight = clamp01(formData.get("styleWeight"));
  const weirdnessConstraint = clamp01(formData.get("weirdnessConstraint"));
  const audioWeight = clamp01(formData.get("audioWeight"));
  const clampedCount = Math.min(Math.max(Math.round(Number(formData.get("count")) || 1), 1), MAX_REMIX_COUNT);

  const modeRaw = String(formData.get("mode") ?? "cover");
  const mode: RemixMode = (REMIX_MODES as readonly string[]).includes(modeRaw) ? (modeRaw as RemixMode) : "cover";
  // 반주 추가는 결과가 원곡 목소리 + 새 반주라 「연주곡」 선택이 의미 없다. 보컬 추가·매시업은 노래로 만든다.
  const instrumental = mode === "cover" && formData.get("instrumental") === "on";
  // 2026-11-29 리믹스 모델 선택(V6·V6 Wild·V6 Mini) — 모르는 값·매시업은 V6(lib/remixModel.ts). 자동 연장은 저장된 suno_model을 그대로 쓴다.
  const sunoModel = pickRemixModel(String(formData.get("sunoModel") ?? ""), mode);
  const sourceIdInput = String(formData.get("sourceId") ?? "").trim() || null;
  const sourceVariantId = String(formData.get("sourceVariantId") ?? "").trim() || null;
  const sourceMrId = String(formData.get("sourceMrId") ?? "").trim() || null;
  const mrPart = String(formData.get("mrPart") ?? "") === "vocal" ? "vocal" : "instrumental";
  const secondVariantId = String(formData.get("secondVariantId") ?? "").trim() || null;
  if (mode === "mashup" && !secondVariantId) return { error: "매시업할 두 번째 곡을 골라주세요." };
  let sourceAudioUrl: string;
  let resolvedSourceTitle = sourceTitle;
  let durationSeconds = DEFAULT_REMIX_DURATION_SECONDS;
  let sourceRowId: string;

  if (sourceIdInput) {
    const { data: existingSource } = await supabase
      .from("music_remix_sources")
      .select("id, title, audio_url, track_id")
      .eq("id", sourceIdInput)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!existingSource) return { error: "리믹스 원본을 찾을 수 없습니다." };
    sourceRowId = existingSource.id;
    sourceAudioUrl = existingSource.audio_url;
    resolvedSourceTitle = existingSource.title;
    if (existingSource.track_id) {
      const { data: sourceVariants } = await supabase
        .from("music_track_variants")
        .select("id, audio_url, duration_seconds")
        .eq("track_id", existingSource.track_id)
        .eq("user_id", user.id);
      durationSeconds = clampDuration(pickSourceDuration(existingSource.audio_url, sourceVariants ?? []));
    }
  } else if (sourceVariantId) {
    const resolved = await sourceFromVariant(supabase, user.id, sourceVariantId, resolvedSourceTitle);
    if ("error" in resolved) return { error: resolved.error };
    sourceRowId = resolved.id;
    sourceAudioUrl = resolved.audioUrl;
    resolvedSourceTitle = resolved.title;
    durationSeconds = clampDuration(resolved.durationSeconds);
  } else if (sourceMrId) {
    // 곡 카드 MR 결과의 「이 반주로 보컬 추가」·「이 보컬로 반주 추가」 — 분리된 파일을 원곡으로 등록한다(kind 'mr').
    const { data: mr } = await supabase
      .from("music_track_mr")
      .select("id, variant_id, status, instrumental_url, vocal_url")
      .eq("id", sourceMrId)
      .eq("user_id", user.id)
      .maybeSingle();
    const mrUrl = mrPart === "vocal" ? mr?.vocal_url : mr?.instrumental_url;
    if (!mr || mr.status !== "completed" || !mrUrl) return { error: "MR 결과 파일을 찾을 수 없습니다." };
    const { data: variant } = await supabase
      .from("music_track_variants")
      .select("track_id, duration_seconds")
      .eq("id", mr.variant_id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!resolvedSourceTitle && variant) {
      const { data: track } = await supabase.from("music_tracks").select("title").eq("id", variant.track_id).maybeSingle();
      resolvedSourceTitle = `${track?.title ?? "제목 없음"} (${mrPart === "vocal" ? "보컬" : "반주"})`;
    }
    durationSeconds = clampDuration(variant?.duration_seconds);
    sourceAudioUrl = mrUrl;
    const { data: reusedSource } = await supabase
      .from("music_remix_sources")
      .select("id")
      .eq("user_id", user.id)
      .eq("kind", "mr")
      .eq("audio_url", mrUrl)
      .maybeSingle();
    if (reusedSource) {
      sourceRowId = reusedSource.id;
    } else {
      const { data: newSource, error: sourceInsertError } = await supabase
        .from("music_remix_sources")
        .insert({
          user_id: user.id,
          kind: "mr",
          track_id: variant?.track_id ?? null,
          title: resolvedSourceTitle ?? "제목 없음",
          audio_url: mrUrl,
        })
        .select("id")
        .single();
      if (sourceInsertError || !newSource) {
        return { error: sourceInsertError?.message ?? "리믹스 원본 생성에 실패했습니다." };
      }
      sourceRowId = newSource.id;
    }
  } else {
    // 2026-11-28 서명 업로드(MUSIC-REMIX-UPLOAD-413): 파일은 브라우저가 저장소에 바로 올리고, 여기에는 경로만 온다.
    // 파일을 FormData로 보내는 옛 화면은 1MB를 넘으면 413이라 받지 않는다(새로고침 안내).
    if (formData.get("sourceFile") instanceof File) return { error: "화면이 예전 판입니다. 새로고침한 뒤 파일을 다시 올려 주세요." };
    const parsed = parseUploadPath(user.id, uploadedPath);
    if (!parsed) return { error: "리믹스할 원곡 오디오 파일을 올려 주세요." };
    // 키가 없으면 잡기·원곡 행 전에 멈춘다(파일은 회원 폴더에 남고 정리 5단계가 24시간 뒤 지운다)
    if (!(await resolveApiKey(supabase, user.id, "openai"))) return { needsApiKey: "openai" };
    if (!(await resolveApiKey(supabase, user.id, "suno"))) return { needsApiKey: "suno" };

    const admin = createAdminClient();
    const bucket = admin.storage.from(REMIX_BUCKET);
    const urlOf = (p: string) => bucket.getPublicUrl(p).data.publicUrl; // DB에는 지금처럼 공개 주소 형식(= 파일 위치)
    const findFile = async (dir: string, name: string) => {
      const { data, error } = await bucket.list(dir, { search: name, limit: 10 });
      if (error) throw new Error("올린 파일을 확인하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
      return (data ?? []).find((f) => f.name === name && f.id) ?? null;
    };
    const fileName = (p: string) => p.slice(p.lastIndexOf("/") + 1);
    let outcome;
    try {
      outcome = await finalizeUpload(
        {
          findSourceByPath: async (claimed) => {
            const { data, error } = await supabase
              .from("music_remix_sources")
              .select("id")
              .eq("user_id", user.id)
              .eq("kind", "upload")
              .eq("audio_url", urlOf(claimed))
              .limit(1)
              .maybeSingle();
            if (error) throw new Error("접수 기록을 확인하지 못했습니다. 잠시 뒤 리믹스 목록에서 확인해 주세요.");
            return data ?? null;
          },
          statOriginal: async (p) => {
            const f = await findFile(uploadDir(user.id), fileName(p));
            return f ? ((f.metadata as { size?: unknown; mimetype?: unknown } | null) ?? {}) : null;
          },
          claimedExists: async (c) => !!(await findFile(claimedDir(user.id), fileName(c))),
          removeOriginal: async (p) => {
            await bucket.remove([p]);
          },
          // 이미 올라간 파일을 두 번 더하지 않게: 먼저 이 회원을 다시 세고(성공하면 크기 0을 더함), 못 세면 크기를 더해 엄격하게(lib/remixUpload.ts)
          checkQuota: async (bytes) =>
            (
              await checkQuotaAfterUpload(
                {
                  remeasure: async () => !(await quotaClient(admin).rpc("member_storage_measure", { uid: user.id })).error,
                  check: (addBytes) => checkStorageQuota(quotaClient(admin), user.id, addBytes),
                },
                bytes,
              )
            ).result,
          move: async (from, to) => !(await bucket.move(from, to)).error,
          insertSource: async (claimed) => {
            const { data, error } = await supabase
              .from("music_remix_sources")
              .insert({ user_id: user.id, kind: "upload", title: resolvedSourceTitle ?? "제목 없음", audio_url: urlOf(claimed) })
              .select("id")
              .single();
            return error || !data ? { error: error?.message ?? "리믹스 원본 생성에 실패했습니다." } : { id: data.id };
          },
        },
        user.id,
        parsed.id,
        parsed.ext,
      );
    } catch (err) {
      return { error: err instanceof Error ? err.message : "올린 파일을 확인하지 못했습니다.", goToList: true };
    }
    if (outcome.kind === "duplicate") return { sourceId: outcome.sourceId, notice: DUPLICATE_NOTICE };
    if (outcome.kind === "in_progress") return { notice: IN_PROGRESS_NOTICE, goToList: true };
    if (outcome.kind === "rejected") return { error: outcome.error, storageFull: outcome.storageFull, upgradeUrl: outcome.upgradeUrl };
    // 이 요청이 파일을 잡았다 — 이 요청 하나만 아래에서 Suno를 부른다
    sourceRowId = outcome.sourceId;
    sourceAudioUrl = urlOf(outcome.claimedPath);
    guarded = true;
  }

  const openaiKey = await resolveApiKey(supabase, user.id, "openai");
  if (!openaiKey) return { needsApiKey: "openai" };
  const sunoKey = await resolveApiKey(supabase, user.id, "suno");
  if (!sunoKey) return { needsApiKey: "suno" };

  let second: { id: string; audioUrl: string } | null = null;
  if (mode === "mashup" && secondVariantId) {
    const resolved = await sourceFromVariant(supabase, user.id, secondVariantId, null);
    if ("error" in resolved) return { error: resolved.error };
    if (resolved.audioUrl === sourceAudioUrl) return { error: "매시업은 서로 다른 두 곡을 골라주세요." };
    second = { id: resolved.id, audioUrl: resolved.audioUrl };
  }

  // 가사를 비웠을 때만 원곡(내 곡·MR) 가사를 찾는다. 매시업은 첫 번째 곡.
  let sourceSong: RemixSourceSong | null = null;
  if (!lyrics && !instrumental && mode !== "add_instrumental") {
    const found = await loadSourceSong(supabase, user.id, sourceRowId);
    if ("error" in found) return { error: found.error };
    sourceSong = found.song;
  }
  const lyricsPlan = planRemixLyrics({ mode, instrumental, memberLyrics: lyrics, lang, source: sourceSong });

  try {
    let songLyrics: string | null = lyricsPlan.kind === "lyrics" ? lyricsPlan.lyrics : null;
    const usedStyles: string[] = [];
    // 업로드 가지 집계(부분 접수·결과 불명·거절·시간 부족). 다른 가지는 쓰지 않는다.
    const tally = { requested: 0, unknown: 0, stopped: false, failedError: null as string | null, prepError: null as string | null };
    // 스타일·가사 준비도 전체 마감 안에서 — 남은 시간 40초 미만이면 시작하지 않고, 시간 제한을 넘기면 그 개수부터 멈춘다(Suno 요청 전이라 요금 없음)
    const prep = <T,>(work: Promise<T>): Promise<T> => (guarded ? withStepTimeout(work, deadline.stepTimeoutMs()) : work);

    for (let i = 0; i < clampedCount; i++) {
      if (guarded && !deadline.canStart()) {
        tally.stopped = true;
        break;
      }
      let styleResult: Awaited<ReturnType<typeof generateRemixStyle>>;
      try {
        styleResult = await prep(
          generateRemixStyle(
            {
              desiredFeel,
              sourceDescription: resolvedSourceTitle ?? undefined,
              vocalGender,
              avoidStyles: usedStyles.length > 0 ? usedStyles : undefined,
            },
            openaiKey,
          ),
        );
      } catch (err) {
        if (!guarded) throw err;
        tally.prepError = err instanceof Error ? err.message : "스타일을 만들지 못했습니다.";
        tally.stopped = true;
        break;
      }
      usedStyles.push(styleResult.styleDescription);
      const style = styleWithDuet(styleResult.styleDescription, instrumental || mode === "add_instrumental" ? null : vocalGender);
      // 새 작사는 한 번만(세트로 여러 개 만들어도 같은 가사). 실패하면 Suno를 부르기 전에 멈춘다.
      if (lyricsPlan.kind === "generate" && !songLyrics) {
        if (guarded && !deadline.canStart()) {
          tally.stopped = true;
          break;
        }
        try {
          songLyrics = await prep(
            generateLyrics(
              { title: resolvedSourceTitle ?? "리믹스", description: desiredFeel, lang, styleDescription: style, vocalGender },
              openaiKey,
            ),
          );
        } catch (err) {
          if (!guarded) throw err;
          tally.prepError = err instanceof Error ? err.message : "가사를 만들지 못했습니다.";
          tally.stopped = true;
          break;
        }
        if (!songLyrics.trim()) return { error: "가사를 만들지 못했습니다. 가사를 직접 넣거나 잠시 후 다시 시도해주세요." };
      }

      const remixRow = {
        user_id: user.id,
        source_id: sourceRowId,
        source_audio_url: sourceAudioUrl,
        source_title: resolvedSourceTitle,
        desired_feel: desiredFeel,
        lyrics: songLyrics, // 실제로 Suno에 보낸 가사(자동 연장·가사 영상이 쓴다)
        style_description: style,
        style_weight: styleWeight,
        weirdness_constraint: weirdnessConstraint,
        audio_weight: audioWeight,
        vocal_gender: instrumental || mode === "add_instrumental" ? null : vocalGender,
        suno_model: sunoModel,
        status: "generating" as const,
        // 자동 연장(lib/remixSaveFlow.ts)은 스타일 커버에서만 — 다른 방식은 목표 길이를 비워 연장하지 않는다.
        target_duration_seconds: mode === "cover" ? durationSeconds : null,
        instrumental,
        lang,
        mode,
        second_source_id: second?.id ?? null,
        second_source_audio_url: second?.audioUrl ?? null,
      };

      // music-audio는 비공개 저장소라 Suno 서버가 원곡을 받아 갈 수 있게 24시간짜리 서명 주소로 넘긴다(lib/storageSign.ts).
      // 2026-11-28 Mac 검수 보완: 서명(유료 아님)과 Suno 요청(유료)을 나눈다 — 업로드 가지는 서명이 끝난 뒤 마감을 다시 확인하고서만 요청한다.
      const prepareSuno = async (): Promise<string[]> => {
        const urls = [await signStorageUrl(sourceAudioUrl, SUNO_FETCH_TTL_SECONDS)];
        if (mode !== "cover" && second) urls.push(await signStorageUrl(second.audioUrl, SUNO_FETCH_TTL_SECONDS));
        return urls;
      };
      const callSuno = async (signedUrls: string[]): Promise<string> => {
        const sunoFetchUrl = signedUrls[0];
        if (mode === "cover") {
          return requestSunoRemix(
            {
              uploadUrl: sunoFetchUrl,
              title: `${resolvedSourceTitle ?? "리믹스"} Remix`,
              styleDescription: style,
              prompt: songLyrics ?? undefined,
              instrumental,
              styleWeight: styleWeight ?? undefined,
              weirdnessConstraint: weirdnessConstraint ?? undefined,
              audioWeight: audioWeight ?? undefined,
              vocalGender: instrumental ? undefined : toSunoVocalGender(vocalGender),
              durationSeconds,
              model: sunoModel,
            },
            sunoKey,
          );
        }
        const uploadUrls = signedUrls;
        return requestSunoRemixMode(
          {
            mode,
            uploadUrls,
            title: `${resolvedSourceTitle ?? "리믹스"} ${REMIX_TITLE_SUFFIX[mode]}`,
            style,
            lyrics: songLyrics ?? undefined,
            styleWeight: styleWeight ?? undefined,
            weirdnessConstraint: weirdnessConstraint ?? undefined,
            audioWeight: audioWeight ?? undefined,
            vocalGender: mode === "add_instrumental" ? undefined : toSunoVocalGender(vocalGender),
            durationSeconds: mode === "mashup" ? durationSeconds : undefined,
            model: sunoModel,
          },
          sunoKey,
        );
      };

      if (!guarded) {
        // 내 곡·MR·원곡 묶음 가지 — 지금과 같다
        const { data: remix, error: insertError } = await supabase.from("music_track_remixes").insert(remixRow).select("id").single();
        if (insertError || !remix) {
          return { error: insertError?.message ?? "리믹스 요청 저장에 실패했습니다." };
        }
        let taskId: string;
        try {
          taskId = await callSuno(await prepareSuno());
        } catch (err) {
          // 요청이 거절되면 「생성 중」으로 남지 않게 실패로 표시한다(크레딧은 나가지 않음).
          await markRemixFailed(supabase, remix, err instanceof Error ? err.message : "Suno 요청이 실패했습니다.");
          throw err;
        }
        await supabase.from("music_track_remixes").update({ task_id: taskId }).eq("id", remix.id);
        continue;
      }

      // 업로드 가지: 요청 직전 표시 → 마감 재확인 → 시간 제한 안 요청 → 접수/거절/결과 불명(결과 불명은 다시 보내지 않음)
      const step = await runGuardedSunoStep({
        deadline,
        insertRow: async () => {
          const { data, error } = await supabase
            .from("music_track_remixes")
            .insert({ ...remixRow, error_message: requestingMarker() })
            .select("id")
            .single();
          return error || !data ? { error: error?.message ?? "리믹스 요청 저장에 실패했습니다." } : { id: data.id };
        },
        discardRow: async (id) => {
          const { data } = await supabase.from("music_track_remixes").delete().eq("id", id).eq("user_id", user.id).select("id");
          if (!data?.length) await markRemixFailed(supabase, { id }, "시간이 부족해 요청하지 않았습니다(요금 없음).");
        },
        prepare: prepareSuno,
        request: callSuno,
        accept: async (id, taskId) =>
          !(await supabase.from("music_track_remixes").update({ task_id: taskId, error_message: null }).eq("id", id).eq("user_id", user.id)).error,
        markUnknown: async (id) => {
          await supabase.from("music_track_remixes").update({ error_message: unknownMarker() }).eq("id", id).eq("user_id", user.id);
        },
        markFailed: (id, message) => markRemixFailed(supabase, { id }, message),
      });
      if (step.result === "requested") {
        tally.requested++;
        continue;
      }
      if (step.result === "unknown") tally.unknown++;
      else if (step.result === "failed") tally.failedError = step.error ?? "Suno 요청이 실패했습니다.";
      else tally.stopped = true;
      break; // 결과 불명·거절·시간 부족이면 남은 개수는 보내지 않는다
    }

    await logProgramUsage({
      userId: user.id,
      action: "create_remix",
      metadata: { count: clampedCount, sourceVariantId, instrumental, mode, ...(guarded ? { upload: true, requested: tally.requested, unknown: tally.unknown, stopped: tally.stopped } : {}) },
    });

    revalidatePath("/remix");
    revalidatePath(`/remix/${sourceRowId}`);
    if (guarded) {
      const notice = submitNotice({ total: clampedCount, requested: tally.requested, stopped: tally.stopped, unknown: tally.unknown, failedError: tally.failedError });
      if (notice) return { sourceId: sourceRowId, notice: tally.prepError ? `${notice} (준비 단계: ${tally.prepError})` : notice };
    }
    return { sourceId: sourceRowId };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "리믹스 요청 중 오류가 발생했습니다." };
  }
}

export interface StartRemixUploadState {
  error?: string;
  needsApiKey?: string;
  storageFull?: boolean;
  upgradeUrl?: string;
  path?: string;
  token?: string;
  contentType?: string;
}

/**
 * 2026-11-28 서명 업로드 1단계: 권한·키·신고 형식/크기·회원 용량을 확인하고 일회용 업로드 주소를 준다.
 * 경로는 서버가 만든다(`{회원}/remix-sources/{uuid}.{확장자}`). 파일은 브라우저가 저장소에 바로 올린다(서버 요청 본문 1MB와 무관).
 */
export async function startRemixUploadAction(input: { name: string; size: number; type?: string }): Promise<StartRemixUploadState> {
  const user = await requireProgramAccess();
  const supabase = await createClient();
  const checked = checkUploadRequest({ name: String(input?.name ?? ""), size: Number(input?.size), type: input?.type ?? "" });
  if (!checked.ok) return { error: checked.error };
  // 키가 없으면 파일을 만들기 전에 멈춘다
  if (!(await resolveApiKey(supabase, user.id, "openai"))) return { needsApiKey: "openai" };
  if (!(await resolveApiKey(supabase, user.id, "suno"))) return { needsApiKey: "suno" };
  const admin = createAdminClient();
  const quota = await checkStorageQuota(quotaClient(admin), user.id, Number(input.size));
  if (!quota.allowed) return { error: quota.message ?? "저장공간이 가득 찼습니다.", storageFull: true, upgradeUrl: quota.upgradeUrl };
  const path = uploadPathFor(user.id, randomUUID(), checked.ext);
  const { data, error } = await admin.storage.from(REMIX_BUCKET).createSignedUploadUrl(path);
  if (error || !data) return { error: "업로드 주소를 만들지 못했습니다. 잠시 뒤 다시 시도해 주세요." };
  return { path, token: data.token, contentType: checked.contentType };
}

/**
 * 업로드 실패·업로드 전 검사 실패 때만 화면이 부른다(리믹스 시작을 보낸 뒤에는 부르지 않는다 — 동작 규칙).
 * 잡히지 않은 원래 경로만 지운다. 원곡 행은 claimed 경로만 가리키므로 연결된 파일은 이 함수로 지워질 수 없다.
 */
export async function cancelRemixUploadAction(path: string): Promise<{ ok: boolean }> {
  const user = await requireProgramAccess();
  const parsed = parseUploadPath(user.id, path);
  if (!parsed) return { ok: false };
  const admin = createAdminClient();
  await admin.storage.from(REMIX_BUCKET).remove([uploadPathFor(user.id, parsed.id, parsed.ext)]);
  return { ok: true };
}

const REMIX_MODES = ["cover", "add_vocals", "add_instrumental", "mashup"] as const;
const REMIX_TITLE_SUFFIX: Record<Exclude<RemixMode, "cover">, string> = {
  add_vocals: "Vocal",
  add_instrumental: "Band",
  mashup: "Mashup",
};

type ServerSupabase = Awaited<ReturnType<typeof createClient>>;

/** 내 곡 변주 → 그 곡의 리믹스 원곡 그룹(kind 'track', 곡마다 하나를 재사용 — 「원곡 → 리믹스 목록」 구조 유지). */
async function sourceFromVariant(
  supabase: ServerSupabase,
  userId: string,
  variantId: string,
  titleOverride: string | null,
): Promise<{ id: string; audioUrl: string; title: string | null; durationSeconds: number | null } | { error: string }> {
  const { data: variant } = await supabase
    .from("music_track_variants")
    .select("id, audio_url, track_id, duration_seconds")
    .eq("id", variantId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!variant) return { error: "리믹스할 원곡을 찾을 수 없습니다." };

  let title = titleOverride;
  if (!title) {
    const { data: track } = await supabase.from("music_tracks").select("title").eq("id", variant.track_id).maybeSingle();
    title = track?.title ?? null;
  }

  const { data: reusedSource } = await supabase
    .from("music_remix_sources")
    .select("id")
    .eq("user_id", userId)
    .eq("track_id", variant.track_id)
    .eq("kind", "track")
    .maybeSingle();
  if (reusedSource) {
    return { id: reusedSource.id, audioUrl: variant.audio_url, title, durationSeconds: variant.duration_seconds };
  }
  const { data: newSource, error } = await supabase
    .from("music_remix_sources")
    .insert({ user_id: userId, kind: "track", track_id: variant.track_id, title: title ?? "제목 없음", audio_url: variant.audio_url })
    .select("id")
    .single();
  if (error || !newSource) return { error: error?.message ?? "리믹스 원본 생성에 실패했습니다." };
  return { id: newSource.id, audioUrl: variant.audio_url, title, durationSeconds: variant.duration_seconds };
}

/** 리믹스 원곡 묶음이 내 곡(또는 그 곡의 MR)이면 그 곡의 저장 가사·언어. 올린 파일이면 null. */
async function loadSourceSong(
  supabase: ServerSupabase,
  userId: string,
  sourceRowId: string,
): Promise<{ song: RemixSourceSong | null } | { error: string }> {
  const failed = { error: "원곡 가사를 불러오지 못했습니다. 가사를 직접 넣거나 잠시 후 다시 시도해주세요." };
  const { data: source, error: sourceError } = await supabase
    .from("music_remix_sources")
    .select("track_id")
    .eq("id", sourceRowId)
    .eq("user_id", userId)
    .maybeSingle();
  if (sourceError) return failed;
  if (!source?.track_id) return { song: null };
  const { data: track, error: trackError } = await supabase
    .from("music_tracks")
    .select("mode, prompt_text, planning_id")
    .eq("id", source.track_id)
    .eq("user_id", userId)
    .maybeSingle();
  if (trackError) return failed;
  if (!track) return { song: null };
  const { data: planning, error: planningError } = await supabase
    .from("music_plannings")
    .select("lang")
    .eq("id", track.planning_id)
    .eq("user_id", userId)
    .maybeSingle();
  if (planningError) return failed;
  return { song: { mode: track.mode, lyrics: track.prompt_text, lang: planning?.lang ?? null } };
}

function clamp01(value: FormDataEntryValue | null): number | null {
  if (value == null || value === "") return null;
  const num = Number(value);
  if (Number.isNaN(num)) return null;
  return Math.min(Math.max(num, 0), 1);
}

export interface SyncRemixStatusState {
  error?: string;
  status?: RemixStatus;
}

/** 웹훅이 도달하지 못했을 때 대비한 수동 동기화 — /generate/upload-cover도 같은 record-info로 조회된다. */
export async function syncRemixStatusAction(remixId: string): Promise<SyncRemixStatusState> {
  const user = await requireProgramAccess();
  const supabase = await createClient();
  // 2026-11-22 본 연결(리믹스 가사 보존 6단계): 웹훅과 같은 핵심 — 잡기 잠금·CAS 승격으로 웹훅과 겹쳐도 한 번만 저장(lib/remixEntry.ts).
  return (await remixManualEntry(
    {
      findOwn: async (id) =>
        ((await supabase.from("music_track_remixes").select(REMIX_CALLBACK_SELECT).eq("id", id).eq("user_id", user.id).maybeSingle()).data as Record<string, unknown> | null) ?? null,
      getKey: () => resolveApiKey(supabase, user.id, "suno"),
      run: (remix, key) => runRemixCallback(supabase, key, remix, null),
      revalidate: () => revalidatePath("/remix"),
    },
    remixId,
  )) as SyncRemixStatusState;
}

export interface DeleteRemixState {
  error?: string;
}

/** 리믹스 카드를 삭제한다 (완료/실패 상태만 — 생성 중인 건 웹훅 도착 후 정리하도록 막는다). */
export async function deleteRemixAction(remixId: string): Promise<DeleteRemixState> {
  const user = await requireProgramAccess();
  const supabase = await createClient();

  const { data: remix, error: remixError } = await supabase
    .from("music_track_remixes")
    .select("id, status")
    .eq("id", remixId)
    .eq("user_id", user.id)
    .single();
  if (remixError || !remix) return { error: "리믹스를 찾을 수 없습니다." };
  if (remix.status === "generating") {
    return { error: "생성 중인 리믹스는 삭제할 수 없습니다. 완료되거나 실패한 뒤 삭제해주세요." };
  }

  const { error: deleteError } = await supabase.from("music_track_remixes").delete().eq("id", remixId).eq("user_id", user.id);
  if (deleteError) return { error: deleteError.message };

  revalidatePath("/remix");
  return {};
}
