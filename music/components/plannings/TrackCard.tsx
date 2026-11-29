"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { regenerateMusicAction, syncTrackStatusAction, extendTrackAction, deleteTrackAction } from "@/lib/actions/tracks";
import { createMrAction } from "@/lib/actions/mr";
import { createWavAction, syncWavStatusAction } from "@/lib/actions/wav";
import { ApiKeyRequiredModal } from "@/components/settings/ApiKeyRequiredModal";
import { ImageLightbox } from "@/components/plannings/ImageLightbox";
import { TagChips } from "@/components/plannings/TagChips";
import { GenrePicker } from "@/components/plannings/GenrePicker";
import {
  LANG_OPTIONS,
  VOCAL_GENDER_OPTIONS,
  GENRE_MAX_SELECT,
  MOOD_OPTIONS,
  MOOD_MAX_SELECT,
  INSTRUMENT_OPTIONS,
  INSTRUMENT_MAX_SELECT,
  VOCAL_TONE_OPTIONS,
  VOCAL_TONE_MAX_SELECT,
  TEMPO_OPTIONS,
  TEMPO_MAX_SELECT,
} from "@/lib/constants";
import type { TrackMode, TrackStatus, VocalGender, MrStatus, WavStatus } from "@/types/database.types";
import { RetentionBadge } from "@/components/RetentionBadge";
import { PcSaveButton } from "@/components/plannings/PcSaveButton";
import { TimedLyricsButton } from "./TimedLyricsButton";
import { PersonaButton } from "./PersonaButton";
import { ReplaceSectionButton } from "./ReplaceSectionButton";
import { TemporaryStorageNotice } from "@/components/StorageNotice";
import { SunoCoverPanel, SunoVideoButton, type MediaItem } from "./SunoMedia";
import { fmtTime } from "@/lib/replaceRange";
import { WaveformAudio } from "@/components/WaveformAudio";

// 악기별 분리 트랙 이름표(lib/ai/suno.ts SUNO_STEMS와 같은 순서 — 서버 전용 파일이라 여기 따로 둔다).
const SUNO_STEM_LABELS = [
  { key: "vocal", label: "리드 보컬" },
  { key: "backing_vocals", label: "백보컬" },
  { key: "drums", label: "드럼" },
  { key: "bass", label: "베이스" },
  { key: "guitar", label: "기타" },
  { key: "keyboard", label: "키보드" },
  { key: "percussion", label: "퍼커션" },
  { key: "strings", label: "현악기" },
  { key: "synth", label: "신스" },
  { key: "fx", label: "효과음(FX)" },
  { key: "brass", label: "금관악기" },
  { key: "woodwinds", label: "목관악기" },
];

export interface MrResult {
  id: string;
  status: MrStatus;
  instrumental_url: string | null;
  vocal_url: string | null;
  error_message: string | null;
  // 2026-10-21 V6 1차 ②: separate_vocal(MR) | split_stem(악기별 12트랙). 예전 행은 type이 없을 수 있다.
  type?: "separate_vocal" | "split_stem" | null;
  stems?: Record<string, string> | null;
}

export interface WavResult {
  id: string;
  status: WavStatus;
  wav_url: string | null;
  error_message: string | null;
}

export interface TrackVariant {
  id: string;
  audio_url: string;
  image_url: string | null;
  duration_seconds: number | null;
  suno_audio_id: string | null;
  music_track_mr: MrResult[];
  music_track_wav: WavResult[];
}

export interface TrackCardData {
  id: string;
  mode: TrackMode;
  title: string;
  prompt_text: string;
  vocal_gender: VocalGender | null;
  status: TrackStatus;
  error_message: string | null;
  created_at: string;
  extended_from_variant_id: string | null;
  replaced_from_variant_id?: string | null;
  replace_start_s?: number | null;
  replace_end_s?: number | null;
  music_track_variants: TrackVariant[];
  music_track_media?: MediaItem[];
}

const STATUS_LABEL: Record<TrackStatus, { label: string; className: string }> = {
  generating: { label: "생성 중...", className: "bg-amber-500/15 text-amber-400 border border-amber-500/30 animate-pulse" },
  completed: { label: "완료", className: "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30" },
  failed: { label: "실패", className: "bg-rose-500/15 text-rose-400 border border-rose-500/30" },
};

const VOCAL_GENDER_LABEL: Record<VocalGender, string> = {
  남성: "남성",
  여성: "여성",
  혼성: "듀엣",
};

const COUNT_OPTIONS = Array.from({ length: 10 }, (_, i) => i + 1); // 1~10
const PROVIDER_LABELS: Record<string, string> = { openai: "OpenAI", suno: "Suno" };

/** 트랙 카드 제목("🎤 보컬버전(남성)" 등) — 실제 생성 당시 성별을 트랙 자신에 스냅샷해뒀으므로
 * 기획을 나중에 수정해도 이미 생성된 카드의 라벨은 바뀌지 않는다. */
function trackTitleLabel(
  track: Pick<TrackCardData, "mode" | "vocal_gender" | "extended_from_variant_id" | "replaced_from_variant_id" | "replace_start_s" | "replace_end_s">,
): string {
  const prefix = track.extended_from_variant_id
    ? "🔁 연장본 · "
    : track.replace_start_s != null && track.replace_end_s != null
      ? `✂️ 구간 수정본(${fmtTime(Number(track.replace_start_s))}~${fmtTime(Number(track.replace_end_s))}) · `
      : "";
  if (track.mode === "instrumental") return `${prefix}🎹 BGM(배경음악)`;
  const label = track.vocal_gender ? `${VOCAL_GENDER_LABEL[track.vocal_gender]}곡` : "가사 포함";
  return `${prefix}🎤 보컬버전(${label})`;
}

/** planningLang: 기획의 언어 — 트랙 자신은 언어를 따로 저장하지 않아서 기본값으로 쓴다. */
export function TrackCard({
  track,
  planningLang,
  personaByVariant = {},
  personas = [],
}: {
  track: TrackCardData;
  planningLang: string;
  personaByVariant?: Record<string, string>;
  personas?: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [lyrics, setLyrics] = useState(track.prompt_text);
  const [vocalGender, setVocalGender] = useState<VocalGender | "">(track.vocal_gender ?? "");
  const [lang, setLang] = useState(planningLang);
  const [count, setCount] = useState(1);
  const [genreTags, setGenreTags] = useState<string[]>([]);
  const [moodTags, setMoodTags] = useState<string[]>([]);
  const [instrumentTags, setInstrumentTags] = useState<string[]>([]);
  const [vocalToneTags, setVocalToneTags] = useState<string[]>([]);
  const [tempoTags, setTempoTags] = useState<string[]>([]);
  const [showTagOptions, setShowTagOptions] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [missingProvider, setMissingProvider] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [extendingVariantId, setExtendingVariantId] = useState<string | null>(null);
  const [extendError, setExtendError] = useState<string | null>(null);
  const [mrPendingVariantId, setMrPendingVariantId] = useState<string | null>(null);
  const [mrPendingType, setMrPendingType] = useState<"separate_vocal" | "split_stem">("separate_vocal");
  const [mrError, setMrError] = useState<string | null>(null);
  const [wavPendingVariantId, setWavPendingVariantId] = useState<string | null>(null);
  const [wavSyncingId, setWavSyncingId] = useState<string | null>(null);
  const [wavError, setWavError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  /** 실패한 트랙 카드 삭제 — 자체 재시도 방법이 없는 죽은 카드를 치운다. */
  async function handleDelete() {
    setDeleteError(null);
    setIsDeleting(true);
    try {
      const result = await deleteTrackAction(track.id);
      if (result.error) {
        setDeleteError(result.error);
        setIsDeleting(false);
      } else {
        router.refresh();
      }
    } catch {
      setIsDeleting(false);
    }
  }

  /** "곡 연장" — 선택한 variant(오디오)를 Suno가 이어서 늘린다. 결과는 새 트랙 카드로 추가된다. */
  async function handleExtend(variantId: string) {
    setExtendError(null);
    setExtendingVariantId(variantId);
    try {
      const result = await extendTrackAction(variantId);
      if (result.needsApiKey) {
        setMissingProvider(result.needsApiKey);
      } else if (result.error) {
        setExtendError(result.error);
      } else {
        router.refresh();
      }
    } finally {
      setExtendingVariantId(null);
    }
  }

  /**
   * "MR(보컬제거) 만들기" — 선택한 variant(오디오)에서 보컬을 제거한 반주만 만든다.
   * 이 기능은 Suno에 상태 조회 API가 없어서(웹훅 전용) 로컬 개발 환경에서는 결과를 확인할
   * 수 없다 — 배포 환경에서 웹훅이 도착하면 AutoRefresh가 자동으로 화면을 갱신한다.
   */
  async function handleCreateMr(variantId: string, type: "separate_vocal" | "split_stem" = "separate_vocal") {
    setMrError(null);
    setMrPendingVariantId(variantId);
    setMrPendingType(type);
    try {
      const result = await createMrAction(variantId, type);
      if (result.needsApiKey) {
        setMissingProvider(result.needsApiKey);
      } else if (result.error) {
        setMrError(result.error);
      } else {
        router.refresh();
      }
    } finally {
      setMrPendingVariantId(null);
    }
  }

  /** "WAV로 변환" — 선택한 variant(오디오)를 고음질 WAV로 변환한다. */
  async function handleCreateWav(variantId: string) {
    setWavError(null);
    setWavPendingVariantId(variantId);
    try {
      const result = await createWavAction(variantId);
      if (result.needsApiKey) {
        setMissingProvider(result.needsApiKey);
      } else if (result.error) {
        setWavError(result.error);
      } else {
        router.refresh();
      }
    } finally {
      setWavPendingVariantId(null);
    }
  }

  /** WAV 변환은 상태 조회가 되는 API라 곡 생성과 동일하게 수동 동기화 버튼을 제공한다. */
  async function handleSyncWav(wavId: string) {
    setWavError(null);
    setWavSyncingId(wavId);
    try {
      const result = await syncWavStatusAction(wavId);
      if (result.error) {
        setWavError(result.error);
      } else if (result.status && result.status !== "generating") {
        router.refresh();
      } else {
        setWavError("아직 변환이 끝나지 않았습니다. 잠시 후 다시 확인해주세요.");
      }
    } finally {
      setWavSyncingId(null);
    }
  }

  /**
   * 웹훅이 도달하지 못했을 때(로컬 개발 환경은 항상 그렇고, 배포 환경에서도 드물게 콜백이
   * 유실될 수 있다) 대비한 수동 동기화 — Suno에 직접 완료 여부를 물어본다.
   */
  async function handleSyncStatus() {
    setSyncError(null);
    setIsSyncing(true);
    try {
      const result = await syncTrackStatusAction(track.id);
      if (result.error) {
        setSyncError(result.error);
      } else if (result.status && result.status !== "generating") {
        router.refresh();
      } else {
        setSyncError("아직 Suno에서 생성이 끝나지 않았습니다. 잠시 후 다시 확인해주세요.");
      }
    } finally {
      setIsSyncing(false);
    }
  }

  function toggleGenre(value: string) {
    setGenreTags((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]));
  }
  function toggleMood(value: string) {
    setMoodTags((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]));
  }
  function toggleInstrument(value: string) {
    setInstrumentTags((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]));
  }
  function toggleVocalTone(value: string) {
    setVocalToneTags((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]));
  }
  function toggleTempo(value: string) {
    setTempoTags((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]));
  }

  const selectedTagCount =
    genreTags.length + moodTags.length + instrumentTags.length + vocalToneTags.length + tempoTags.length;
  const hasTagOverride = selectedTagCount > 0;

  async function handleRegenerate() {
    setError(null);
    setIsPending(true);
    try {
      const result = await regenerateMusicAction(track.id, {
        lyrics,
        vocalGender: vocalGender || null,
        lang,
        count,
        genre: genreTags,
        mood: moodTags,
        instruments: instrumentTags,
        vocalTone: vocalToneTags,
        tempo: tempoTags,
      });
      if (result.needsApiKey) {
        setMissingProvider(result.needsApiKey);
      } else if (result.error) {
        setError(result.error);
      } else {
        router.refresh();
      }
    } finally {
      setIsPending(false);
    }
  }

  const badge = STATUS_LABEL[track.status];

  return (
    <>
      <div className="rounded-2xl border border-[#272732] bg-[#14141b] p-5 sm:p-6 shadow-xl shadow-black/40 hover:border-[#383848] transition-colors">
        <div className="flex items-center justify-between mb-4 gap-2">
          <p className="font-bold text-base text-white flex items-center gap-2">
            <span>🎵</span>
            <span>{trackTitleLabel(track)}</span>
          </p>
          <span className="flex items-center gap-1.5 shrink-0">
            {track.status !== "generating" && <RetentionBadge createdAt={track.created_at} />}
            <span className={`px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${badge.className}`}>{badge.label}</span>
          </span>
        </div>

        {track.status === "failed" && track.error_message && (
          <p className="mb-4 text-xs text-rose-300 bg-rose-950/40 border border-rose-500/30 rounded-xl px-4 py-2.5">
            ⚠️ {track.error_message}
          </p>
        )}

        {track.status === "generating" && (
          <div className="mb-4">
            <button
              type="button"
              onClick={handleSyncStatus}
              disabled={isSyncing}
              className="text-xs font-bold text-orange-400 hover:text-orange-300 disabled:opacity-60 transition-colors flex items-center gap-1.5"
            >
              <span>{isSyncing ? "⚡ Suno 상태 조회 중..." : "🔄 지금 상태 새로고침 (Suno 직접 조회)"}</span>
            </button>
            {syncError && <p className="mt-1.5 text-xs text-rose-400">{syncError}</p>}
          </div>
        )}

        {track.music_track_variants.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 mb-5">
            {track.music_track_variants.map((variant, index) => {
              const mrRows = variant.music_track_mr.filter((m) => m.type !== "split_stem");
              const stemRows = variant.music_track_mr.filter((m) => m.type === "split_stem");
              const latestMr = mrRows.length > 0 ? mrRows[mrRows.length - 1] : null;
              const latestStem = stemRows.length > 0 ? stemRows[stemRows.length - 1] : null;
              const latestWav =
                variant.music_track_wav.length > 0 ? variant.music_track_wav[variant.music_track_wav.length - 1] : null;
              return (
                <div key={variant.id} className="rounded-xl border border-[#272738] bg-[#1a1926] p-3.5 space-y-3 shadow-sm">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-orange-400">변주곡 #{index + 1}</span>
                    {variant.duration_seconds && (
                      <span className="text-[11px] text-zinc-400 font-mono">{variant.duration_seconds}초</span>
                    )}
                  </div>
                  {variant.image_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={variant.image_url}
                      alt={`${track.title} 커버 ${index + 1}`}
                      className="w-full rounded-xl aspect-square object-cover cursor-zoom-in ring-1 ring-[#343448] hover:ring-orange-500/40 transition-all"
                      onClick={() => setLightboxUrl(variant.image_url)}
                    />
                  )}
                  {/* 2026-11-29 파형 재생 바 — 기본 재생기·id(구간 다시 만들기가 현재 위치를 읽음)는 그대로 */}
                  {/* 2026-11-29 「이어 듣기」 → 화면 아래 미니 플레이어(docs/PLAN_20261129_MINI_PLAYER.md) */}
                  <WaveformAudio
                    id={`audio-${variant.id}`}
                    src={variant.audio_url}
                    peaksKey={variant.id}
                    track={variant.audio_url ? { title: track.title, subtitle: `변주곡 #${index + 1}` } : undefined}
                  />
                  <TemporaryStorageNotice kind="variant" id={variant.id} urls={[variant.audio_url, variant.image_url]} />
                  {/* v1.46 내 PC로 저장(MP3·FLAC + 스트리밍 기준 음량) — AIMaster 내 PC 고속 변환 */}
                  {variant.audio_url && <PcSaveButton url={variant.audio_url} title={`${track.title}${index > 0 ? ` (${index + 1})` : ""}`} />}
                  {variant.suno_audio_id && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleExtend(variant.id)}
                        disabled={extendingVariantId !== null}
                        className="px-3 py-1.5 rounded-full text-xs font-bold border border-[#2d2d3e] bg-[#20202e] text-zinc-300 hover:text-white hover:border-orange-500/40 hover:bg-[#28283a] disabled:opacity-50 transition-all flex items-center gap-1"
                      >
                        <span>🔁</span>
                        <span>{extendingVariantId === variant.id ? "연장 중..." : "곡 연장하기"}</span>
                      </button>
                      <Link
                        href={`/remix/new?fromVariantId=${variant.id}`}
                        className="px-3 py-1.5 rounded-full text-xs font-bold border border-[#2d2d3e] bg-[#20202e] text-zinc-300 hover:text-white hover:border-orange-500/40 hover:bg-[#28283a] transition-all flex items-center gap-1"
                      >
                        <span>🎛️</span>
                        <span>리믹스하기</span>
                      </Link>
                      {track.mode === "vocal" && (
                        // v1.22 AI 가사영상 자동화로 이 변주를 넘긴다 — 음악·커버·Suno 시간 가사를 그쪽에서 자동으로 가져온다
                        <a
                          href={`https://lyric-video-studio.buylife.xyz/source?suno=${variant.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1.5 rounded-full text-xs font-bold border border-violet-500/40 bg-violet-950/40 text-violet-200 hover:text-white hover:border-violet-400/60 hover:bg-violet-900/40 transition-all flex items-center gap-1"
                        >
                          <span>🎬</span>
                          <span>가사 영상 만들기 →</span>
                        </a>
                      )}
                      {track.mode === "vocal" && <TimedLyricsButton variantId={variant.id} title={track.title} />}
                      <ReplaceSectionButton
                        variantId={variant.id}
                        durationSeconds={variant.duration_seconds}
                        isVocal={track.mode === "vocal"}
                        lyrics={track.prompt_text}
                        personas={personas}
                      />
                      <SunoVideoButton variantId={variant.id} media={track.music_track_media ?? []} />
                      {track.mode === "vocal" && (
                        <PersonaButton
                          variantId={variant.id}
                          title={track.title}
                          durationSeconds={variant.duration_seconds}
                          savedName={personaByVariant[variant.id] ?? null}
                        />
                      )}
                      {!latestMr && (
                        <button
                          type="button"
                          onClick={() => handleCreateMr(variant.id)}
                          disabled={mrPendingVariantId !== null}
                          className="px-3 py-1.5 rounded-full text-xs font-bold border border-[#2d2d3e] bg-[#20202e] text-zinc-300 hover:text-white hover:border-orange-500/40 hover:bg-[#28283a] disabled:opacity-50 transition-all flex items-center gap-1"
                        >
                          <span>🎧</span>
                          <span>{mrPendingVariantId === variant.id && mrPendingType === "separate_vocal" ? "MR 분리 중..." : "MR(보컬제거)"}</span>
                        </button>
                      )}
                      {latestMr?.status === "failed" && (
                        <button
                          type="button"
                          onClick={() => handleCreateMr(variant.id)}
                          disabled={mrPendingVariantId !== null}
                          className="px-3 py-1.5 rounded-full text-xs font-bold border border-rose-500/30 bg-rose-950/40 text-rose-300 hover:bg-rose-900/40 disabled:opacity-50 transition-all flex items-center gap-1"
                        >
                          <span>🎧</span>
                          <span>MR 다시 시도</span>
                        </button>
                      )}
                      {!latestWav && (
                        <button
                          type="button"
                          onClick={() => handleCreateWav(variant.id)}
                          disabled={wavPendingVariantId !== null}
                          className="px-3 py-1.5 rounded-full text-xs font-bold border border-[#2d2d3e] bg-[#20202e] text-zinc-300 hover:text-white hover:border-orange-500/40 hover:bg-[#28283a] disabled:opacity-50 transition-all flex items-center gap-1"
                        >
                          <span>🎼</span>
                          <span>{wavPendingVariantId === variant.id ? "변환 요청 중..." : "WAV 고음질"}</span>
                        </button>
                      )}
                      {latestWav?.status === "failed" && (
                        <button
                          type="button"
                          onClick={() => handleCreateWav(variant.id)}
                          disabled={wavPendingVariantId !== null}
                          className="px-3 py-1.5 rounded-full text-xs font-bold border border-rose-500/30 bg-rose-950/40 text-rose-300 hover:bg-rose-900/40 disabled:opacity-50 transition-all flex items-center gap-1"
                        >
                          <span>🎼</span>
                          <span>WAV 다시 시도</span>
                        </button>
                      )}
                      {(!latestStem || latestStem.status === "failed") && (
                        <button
                          type="button"
                          onClick={() => handleCreateMr(variant.id, "split_stem")}
                          disabled={mrPendingVariantId !== null}
                          title="보컬·드럼·베이스·기타 등 최대 12개 트랙으로 나눕니다. sunoapi.org 50크레딧이 들고, 같은 곡을 다시 요청해도 매번 차감됩니다."
                          className="px-3 py-1.5 rounded-full text-xs font-bold border border-[#2d2d3e] bg-[#20202e] text-zinc-300 hover:text-white hover:border-orange-500/40 hover:bg-[#28283a] disabled:opacity-50 transition-all flex items-center gap-1"
                        >
                          <span>🎚️</span>
                          <span>
                            {mrPendingVariantId === variant.id && mrPendingType === "split_stem"
                              ? "분리 요청 중..."
                              : latestStem?.status === "failed"
                                ? "악기별 분리 다시 시도"
                                : "악기별 12트랙 분리 (50크레딧)"}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                  {latestStem?.status === "generating" && (
                    <p className="text-[11px] text-amber-400 bg-amber-950/30 border border-amber-500/20 rounded-lg p-2">
                      🎚️ 악기별 분리 진행 중... (보통 1~3분, 완료 시 자동 반영됩니다)
                    </p>
                  )}
                  {latestStem?.status === "failed" && (
                    <p className="text-[11px] text-rose-400 bg-rose-950/30 border border-rose-500/20 rounded-lg p-2">
                      ⚠️ {latestStem.error_message ?? "악기별 분리에 실패했습니다."}
                    </p>
                  )}
                  {latestStem?.status === "completed" && latestStem.stems && (
                    <div className="space-y-1.5 pt-1 border-t border-[#2a2a3c]">
                      <p className="text-[11px] font-bold text-zinc-300">🎚️ 악기별 트랙 {Object.keys(latestStem.stems).length}개</p>
                      <TemporaryStorageNotice kind="stems" id={latestStem.id} urls={Object.values(latestStem.stems)} />
                      {SUNO_STEM_LABELS.filter((s) => latestStem.stems?.[s.key]).map((s) => (
                        <div key={s.key} className="flex items-center gap-2">
                          <span className="w-20 shrink-0 text-[11px] text-zinc-400">{s.label}</span>
                          <audio controls preload="none" src={latestStem.stems![s.key]} className="h-8 w-full" />
                          <a
                            href={latestStem.stems![s.key]}
                            download
                            className="shrink-0 text-[11px] font-bold text-emerald-400 hover:text-emerald-300"
                          >
                            ⬇
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                  {latestMr?.status === "generating" && (
                    <p className="text-[11px] text-amber-400 bg-amber-950/30 border border-amber-500/20 rounded-lg p-2">
                      🎧 MR 추출 진행 중... (완료 시 자동 반영됩니다)
                    </p>
                  )}
                  {latestMr?.status === "failed" && (
                    <p className="text-[11px] text-rose-400 bg-rose-950/30 border border-rose-500/20 rounded-lg p-2">
                      ⚠️ {latestMr.error_message ?? "MR 생성에 실패했습니다."}
                    </p>
                  )}
                  {latestMr?.status === "completed" && latestMr.instrumental_url && (
                    <div className="space-y-1.5 pt-1 border-t border-[#2a2a3c]">
                      <p className="text-[11px] font-bold text-zinc-300">🎧 분리된 MR (보컬 제거 반주)</p>
                      <audio controls src={latestMr.instrumental_url} className="w-full" />
                      <TemporaryStorageNotice kind="mr" id={latestMr.id} urls={[latestMr.instrumental_url, latestMr.vocal_url]} />
                      {/* 2026-10-21 V6 3차 ⑤: 분리된 파일로 바로 보컬 추가·반주 추가(음악 Remix 스튜디오) */}
                      <div className="flex flex-wrap gap-x-4 gap-y-1 pt-0.5">
                        <a
                          href={`/remix/new?fromMrId=${latestMr.id}&part=instrumental&mode=add_vocals`}
                          className="text-[11px] font-bold text-orange-400 hover:text-orange-300"
                        >
                          🎤 이 반주로 보컬 추가 →
                        </a>
                        {latestMr.vocal_url && (
                          <a
                            href={`/remix/new?fromMrId=${latestMr.id}&part=vocal&mode=add_instrumental`}
                            className="text-[11px] font-bold text-orange-400 hover:text-orange-300"
                          >
                            🎹 이 보컬로 반주 추가 →
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                  {latestWav?.status === "generating" && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => handleSyncWav(latestWav.id)}
                        disabled={wavSyncingId !== null}
                        className="text-xs font-bold text-orange-400 hover:text-orange-300 disabled:opacity-60 flex items-center gap-1"
                      >
                        <span>{wavSyncingId === latestWav.id ? "확인 중..." : "🎼 WAV 변환 상태 조회"}</span>
                      </button>
                    </div>
                  )}
                  {latestWav?.status === "failed" && (
                    <p className="text-[11px] text-rose-400 bg-rose-950/30 border border-rose-500/20 rounded-lg p-2">
                      ⚠️ {latestWav.error_message ?? "WAV 변환에 실패했습니다."}
                    </p>
                  )}
                  {latestWav?.status === "completed" && latestWav.wav_url && (
                    <TemporaryStorageNotice kind="wav" id={latestWav.id} urls={[latestWav.wav_url]} />
                  )}
                  {latestWav?.status === "completed" && latestWav.wav_url && (
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#2a2a3c]">
                      <p className="text-[11px] font-bold text-zinc-300">🎼 24bit 무손실 WAV</p>
                      <a
                        href={latestWav.wav_url}
                        download
                        className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-sm transition-colors"
                      >
                        ⬇ WAV 다운로드
                      </a>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {track.status === "completed" && track.music_track_variants.length > 0 && (
          <SunoCoverPanel trackId={track.id} media={track.music_track_media ?? []} />
        )}
        {extendError && (
          <p className="mb-3 text-xs text-rose-300 bg-rose-950/40 border border-rose-500/30 rounded-xl px-3 py-2">
            {extendError}
          </p>
        )}
        {mrError && (
          <p className="mb-3 text-xs text-rose-300 bg-rose-950/40 border border-rose-500/30 rounded-xl px-3 py-2">
            {mrError}
          </p>
        )}
        {wavError && (
          <p className="mb-3 text-xs text-rose-300 bg-rose-950/40 border border-rose-500/30 rounded-xl px-3 py-2">
            {wavError}
          </p>
        )}

        {/* 인스트루멘탈판 삭제 버튼 */}
        {track.mode === "instrumental" && track.status !== "generating" && (
          <div className="mt-2 space-y-2 border-t border-[#252535] pt-3">
            {deleteError && (
              <p className="text-xs text-rose-300 bg-rose-950/40 border border-rose-500/30 rounded-xl px-3 py-2">
                {deleteError}
              </p>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
                className="px-4 py-1.5 rounded-full text-xs font-semibold text-rose-400 border border-rose-500/20 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-60 transition-colors"
              >
                {isDeleting ? "삭제 중..." : "이 트랙 삭제"}
              </button>
            </div>
          </div>
        )}

        {track.mode === "vocal" && (
          <div className="mt-4 space-y-4 border-t border-[#252535] pt-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-zinc-300">트랙 가사 편집</label>
                <span className="text-[11px] text-zinc-400">가사를 수정한 후 재생성할 수 있습니다</span>
              </div>
              <textarea
                value={lyrics}
                onChange={(e) => setLyrics(e.target.value)}
                rows={8}
                className="input text-xs font-mono whitespace-pre-wrap leading-relaxed"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-[11px] font-bold text-zinc-400 mb-1">성별</label>
                <select
                  value={vocalGender}
                  onChange={(e) => setVocalGender(e.target.value as VocalGender | "")}
                  className="input text-xs w-28 py-1.5"
                >
                  <option value="">미지정</option>
                  {VOCAL_GENDER_OPTIONS.map((g) => (
                    <option key={g} value={g}>
                      {g === "혼성" ? "혼성(듀엣)" : g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-zinc-400 mb-1">언어</label>
                <select
                  value={lang}
                  onChange={(e) => setLang(e.target.value)}
                  className="input text-xs w-28 py-1.5"
                >
                  {LANG_OPTIONS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-zinc-400 mb-1">곡수</label>
                <select
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                  className="input text-xs w-24 py-1.5 text-center font-bold"
                >
                  {COUNT_OPTIONS.map((n) => (
                    <option key={n} value={n}>
                      {n}곡
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowTagOptions((v) => !v)}
                className="text-xs font-bold text-orange-400 hover:text-orange-300 flex items-center gap-1.5 transition-colors"
              >
                <span>{showTagOptions ? "▲ 세부 스타일 칩 닫기" : "▼ 세부 스타일 칩 변경 (선택 사항)"}</span>
                {hasTagOverride && !showTagOptions && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] bg-orange-500/20 text-orange-300">
                    {selectedTagCount}개 선택됨
                  </span>
                )}
              </button>
            </div>

            {showTagOptions && (
              <div className="space-y-3.5 rounded-xl border border-[#272738] bg-[#12121a] p-4 animate-in fade-in duration-200">
                <div>
                  <p className="mb-1.5 text-xs font-bold text-zinc-300">장르 (최대 {GENRE_MAX_SELECT}개)</p>
                  <GenrePicker selected={genreTags} max={GENRE_MAX_SELECT} onToggle={toggleGenre} />
                </div>
                <div>
                  <p className="mb-1.5 text-xs font-bold text-zinc-300">무드 (최대 {MOOD_MAX_SELECT}개)</p>
                  <TagChips options={MOOD_OPTIONS} selected={moodTags} max={MOOD_MAX_SELECT} onToggle={toggleMood} />
                </div>
                <div>
                  <p className="mb-1.5 text-xs font-bold text-zinc-300">악기 (최대 {INSTRUMENT_MAX_SELECT}개)</p>
                  <TagChips
                    options={INSTRUMENT_OPTIONS}
                    selected={instrumentTags}
                    max={INSTRUMENT_MAX_SELECT}
                    onToggle={toggleInstrument}
                  />
                </div>
                <div>
                  <p className="mb-1.5 text-xs font-bold text-zinc-300">보컬톤 (최대 {VOCAL_TONE_MAX_SELECT}개)</p>
                  <TagChips
                    options={VOCAL_TONE_OPTIONS}
                    selected={vocalToneTags}
                    max={VOCAL_TONE_MAX_SELECT}
                    onToggle={toggleVocalTone}
                  />
                </div>
                <div>
                  <p className="mb-1.5 text-xs font-bold text-zinc-300">템포 (최대 {TEMPO_MAX_SELECT}개)</p>
                  <TagChips options={TEMPO_OPTIONS} selected={tempoTags} max={TEMPO_MAX_SELECT} onToggle={toggleTempo} />
                </div>
              </div>
            )}

            {error && (
              <p className="text-xs text-rose-300 bg-rose-950/40 border border-rose-500/30 rounded-xl px-3 py-2">
                {error}
              </p>
            )}
            {deleteError && (
              <p className="text-xs text-rose-300 bg-rose-950/40 border border-rose-500/30 rounded-xl px-3 py-2">
                {deleteError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={handleRegenerate}
                disabled={isPending}
                className="px-5 py-2.5 rounded-full text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 shadow-md shadow-orange-500/20 disabled:opacity-60 transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                {isPending ? "⚡ Suno 재생성 요청 중..." : "🎼 이 가사로 음악 재생성"}
              </button>
              {track.status !== "generating" && (
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="px-4 py-2 rounded-full text-xs font-semibold text-rose-400 border border-rose-500/20 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-60 transition-colors"
                >
                  {isDeleting ? "삭제 중..." : "이 트랙 삭제"}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {missingProvider && (
        <ApiKeyRequiredModal
          missingLabels={[PROVIDER_LABELS[missingProvider] ?? missingProvider]}
          onClose={() => setMissingProvider(null)}
        />
      )}
      {lightboxUrl && (
        <ImageLightbox src={lightboxUrl} alt={track.title} onClose={() => setLightboxUrl(null)} />
      )}
    </>
  );
}
