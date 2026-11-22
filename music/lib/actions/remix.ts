"use server";

import { revalidatePath } from "next/cache";
import { requireProgramAccess, logProgramUsage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { resolveApiKey } from "@/lib/apiKeys";
import { generateRemixStyle } from "@/lib/ai/musicPrompts";
import {
  requestSunoRemix,
  requestSunoRemixMode,
  toSunoVocalGender,
  DEFAULT_SUNO_MODEL,
} from "@/lib/ai/suno";
import { markRemixFailed } from "@/lib/remixSync";
import { runRemixCallback } from "@/lib/remixCallbackWiring";
import { REMIX_CALLBACK_SELECT, remixManualEntry } from "@/lib/remixEntry";
import type { RemixMode, RemixStatus, VocalGender } from "@/types/database.types";
import { signStorageUrl, SUNO_FETCH_TTL_SECONDS } from "@/lib/storageSign";

export interface CreateRemixState {
  error?: string;
  needsApiKey?: string; // "openai" | "suno"
  sourceId?: string;
}

const MAX_REMIX_COUNT = 10;
const MAX_SOURCE_FILE_BYTES = 50 * 1024 * 1024; // 50MB — Suno가 받는 원곡 업로드 크기 여유

// docs.sunoapi.org 확인 결과, /generate/upload-cover는 customMode:true + instrumental:false일 때
// prompt가 필수 필드다(비워두면 요청 자체가 거부될 수 있음). 가사를 안 넣은 보컬 리믹스에서도
// 요청이 막히지 않도록, 가사가 없으면 "원곡의 감정/스토리를 유지하며 새 스타일로 불러달라"는
// 일반적인 지시문으로 대체한다. 처음엔 언어를 명시하지 않아서 보컬이 영어로 나오는 경향이
// 있었다(2026-08-17, 사용자 피드백) — 이제 사용자가 고른 언어(lang)를 지시문에 명시하고,
// "혼성"(듀엣)을 골랐으면 남녀가 번갈아 부르라는 지시도 함께 넣는다(style_description에도
// generateRemixStyle()이 이미 넣어주지만, 가사/prompt 레벨에서도 한 번 더 보강한다 — 곡 기획
// 흐름의 buildVocalCompositionNote()와 같은 이유).
function buildDefaultRemixPrompt(lang: string, vocalGender: VocalGender | null): string {
  const base = `Sing this song in ${lang}, in the new style described above, keeping the same emotional theme and story as the original.`;
  if (vocalGender === "혼성") {
    return `${base} Alternate between male and female vocals across different sections (verses and chorus), like a duet.`;
  }
  return base;
}

/** 사용자가 직접 가사를 입력했으면 그대로 쓰되, "혼성"이면 듀엣 지시를 짧게 덧붙인다. */
function buildRemixPrompt(userLyrics: string | null, lang: string, vocalGender: VocalGender | null): string {
  if (userLyrics) {
    if (vocalGender === "혼성") {
      return `${userLyrics}\n\n[Sing as a male and female duet, alternating vocals between sections.]`;
    }
    return userLyrics;
  }
  return buildDefaultRemixPrompt(lang, vocalGender);
}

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
  const user = await requireProgramAccess();
  const supabase = await createClient();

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
      .select("id, title, audio_url")
      .eq("id", sourceIdInput)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!existingSource) return { error: "리믹스 원본을 찾을 수 없습니다." };
    sourceRowId = existingSource.id;
    sourceAudioUrl = existingSource.audio_url;
    resolvedSourceTitle = existingSource.title;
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
    const file = formData.get("sourceFile");
    if (!(file instanceof File) || file.size === 0) {
      return { error: "리믹스할 원곡 오디오 파일을 업로드해주세요." };
    }
    if (file.size > MAX_SOURCE_FILE_BYTES) {
      return { error: "파일 용량이 너무 큽니다 (최대 50MB)." };
    }

    const ext = (file.name.split(".").pop() || "mp3").toLowerCase().replace(/[^a-z0-9]/g, "") || "mp3";
    const path = `${user.id}/remix-sources/${Date.now()}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await supabase.storage
      .from("music-audio")
      .upload(path, buffer, { contentType: file.type || "audio/mpeg", upsert: true });
    if (uploadError) return { error: `원곡 업로드에 실패했습니다: ${uploadError.message}` };

    const { data: publicUrlData } = supabase.storage.from("music-audio").getPublicUrl(path);
    sourceAudioUrl = publicUrlData.publicUrl;

    const { data: newSource, error: sourceInsertError } = await supabase
      .from("music_remix_sources")
      .insert({
        user_id: user.id,
        kind: "upload",
        title: resolvedSourceTitle ?? "제목 없음",
        audio_url: sourceAudioUrl,
      })
      .select("id")
      .single();
    if (sourceInsertError || !newSource) {
      return { error: sourceInsertError?.message ?? "리믹스 원본 생성에 실패했습니다." };
    }
    sourceRowId = newSource.id;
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

  try {
    const usedStyles: string[] = [];

    for (let i = 0; i < clampedCount; i++) {
      const styleResult = await generateRemixStyle(
        {
          desiredFeel,
          sourceDescription: resolvedSourceTitle ?? undefined,
          vocalGender,
          avoidStyles: usedStyles.length > 0 ? usedStyles : undefined,
        },
        openaiKey,
      );
      usedStyles.push(styleResult.styleDescription);

      const { data: remix, error: insertError } = await supabase
        .from("music_track_remixes")
        .insert({
          user_id: user.id,
          source_id: sourceRowId,
          source_audio_url: sourceAudioUrl,
          source_title: resolvedSourceTitle,
          desired_feel: desiredFeel,
          lyrics: instrumental || mode === "add_instrumental" ? null : lyrics,
          style_description: styleResult.styleDescription,
          style_weight: styleWeight,
          weirdness_constraint: weirdnessConstraint,
          audio_weight: audioWeight,
          vocal_gender: instrumental || mode === "add_instrumental" ? null : vocalGender,
          suno_model: DEFAULT_SUNO_MODEL,
          status: "generating",
          // 자동 연장(lib/remixSync.ts)은 스타일 커버에서만 — 다른 방식은 목표 길이를 비워 연장하지 않는다.
          target_duration_seconds: mode === "cover" ? durationSeconds : null,
          instrumental,
          lang,
          mode,
          second_source_id: second?.id ?? null,
          second_source_audio_url: second?.audioUrl ?? null,
        })
        .select("id")
        .single();
      if (insertError || !remix) {
        return { error: insertError?.message ?? "리믹스 요청 저장에 실패했습니다." };
      }

      // music-audio는 비공개 저장소라 Suno 서버가 원곡을 받아 갈 수 있게 24시간짜리 서명 주소로 넘긴다(lib/storageSign.ts).
      const sunoFetchUrl = await signStorageUrl(sourceAudioUrl, SUNO_FETCH_TTL_SECONDS);
      let taskId: string;
      try {
        if (mode === "cover") {
          taskId = await requestSunoRemix(
            {
              uploadUrl: sunoFetchUrl,
              title: `${resolvedSourceTitle ?? "리믹스"} Remix`,
              styleDescription: styleResult.styleDescription,
              prompt: instrumental ? undefined : buildRemixPrompt(lyrics, lang, vocalGender),
              instrumental,
              styleWeight: styleWeight ?? undefined,
              weirdnessConstraint: weirdnessConstraint ?? undefined,
              audioWeight: audioWeight ?? undefined,
              vocalGender: instrumental ? undefined : toSunoVocalGender(vocalGender),
              durationSeconds,
            },
            sunoKey,
          );
        } else {
          const uploadUrls = [sunoFetchUrl];
          if (second) uploadUrls.push(await signStorageUrl(second.audioUrl, SUNO_FETCH_TTL_SECONDS));
          taskId = await requestSunoRemixMode(
            {
              mode,
              uploadUrls,
              title: `${resolvedSourceTitle ?? "리믹스"} ${REMIX_TITLE_SUFFIX[mode]}`,
              style: styleResult.styleDescription,
              lyrics: mode === "add_instrumental" ? undefined : (lyrics ?? undefined),
              prompt: mode === "add_instrumental" ? undefined : buildDefaultRemixPrompt(lang, vocalGender),
              styleWeight: styleWeight ?? undefined,
              weirdnessConstraint: weirdnessConstraint ?? undefined,
              audioWeight: audioWeight ?? undefined,
              vocalGender: mode === "add_instrumental" ? undefined : toSunoVocalGender(vocalGender),
              durationSeconds: mode === "mashup" ? durationSeconds : undefined,
            },
            sunoKey,
          );
        }
      } catch (err) {
        // 요청이 거절되면 「생성 중」으로 남지 않게 실패로 표시한다(크레딧은 나가지 않음).
        await markRemixFailed(supabase, remix, err instanceof Error ? err.message : "Suno 요청이 실패했습니다.");
        throw err;
      }

      await supabase.from("music_track_remixes").update({ task_id: taskId }).eq("id", remix.id);
    }

    await logProgramUsage({
      userId: user.id,
      action: "create_remix",
      metadata: { count: clampedCount, sourceVariantId, instrumental, mode },
    });

    revalidatePath("/remix");
    revalidatePath(`/remix/${sourceRowId}`);
    return { sourceId: sourceRowId };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "리믹스 요청 중 오류가 발생했습니다." };
  }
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
