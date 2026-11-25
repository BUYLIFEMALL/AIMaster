// AVS 「영상 합치기」 트랙별 소리 크기 제안 화면의 순수 로직 — 2026-11-25 MOV-M2-2-TRACK-UI(Master msg_d621a37e7e46)
// 측정 대상 지문·세대로 오래된 제안을 막고, 회원이 고른 change 트랙의 볼륨(clipVolume·voiceVolume·music.volume)만 바꾼다.
import { audibleRange, currentVolume, isVolumeChange, type TrackHold, type TrackKind } from "./trackLoudness";
import type { DecodeHold, DecodeProposal } from "./trackDecode";
import type { EditProject } from "./timeline";

export const TRACK_KINDS: TrackKind[] = ["clip", "voice", "music"];
export const TRACK_LABEL: Record<TrackKind, string> = { clip: "원음(넣은 영상 소리)", voice: "내레이션", music: "배경음악" };

/** 측정 결과에 영향을 주는 값만 모은 지문(장면 순서·src·길이·자르기·사진 여부·내레이션·원음 켜짐·음악·세 볼륨) */
export function trackSignature(p: Pick<EditProject, "clips" | "clipAudio" | "music" | "clipVolume" | "voiceVolume">): string {
  return JSON.stringify([
    p.clipAudio,
    p.clips.map((c) => {
      const r = c.kind === "image" ? null : audibleRange(c);
      return [c.id, c.kind === "image" ? "i" : "v", c.src, r?.from ?? null, r?.to ?? null, c.voice?.src ?? null];
    }),
    p.music ? [p.music.src, p.music.duck !== false, p.music.fadeOut !== false] : null,
    currentVolume("clip", p), currentVolume("voice", p), currentVolume("music", p),
  ]);
}

export interface MeasuredTracks { sig: string; gen: number; results: Record<TrackKind, DecodeProposal> }

/** 적용할 수 있는 제안: change이고 제안·지금 값이 0~1 유한수 */
export function isApplicable(r: DecodeProposal | undefined): boolean {
  if (!r || r.status !== "change") return false;
  const ok = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1;
  return ok(r.proposed) && ok(r.current) && isVolumeChange(r.current, r.proposed);
}

export type ApplyOutcome = { project: EditProject; applied: TrackKind[] } | { stale: "gen" | "sig" | "current" | "none" };

/**
 * 고른 트랙만 적용. 지금 세대·지금 프로젝트 지문이 측정 때와 같아야 하고, 트랙마다 지금 볼륨이 제안의 current와 같아야 한다.
 * 바꾸는 필드는 clipVolume·voiceVolume·music.volume뿐 — 나머지는 그대로(같은 객체 재사용).
 */
export function applyTrackProposals(p: EditProject, m: MeasuredTracks | null, gen: number, selected: TrackKind[]): ApplyOutcome {
  if (!m || m.gen !== gen) return { stale: "gen" };
  if (trackSignature(p) !== m.sig) return { stale: "sig" };
  const kinds = TRACK_KINDS.filter((k) => selected.includes(k) && isApplicable(m.results[k]));
  if (!kinds.length) return { stale: "none" };
  if (kinds.some((k) => isVolumeChange(currentVolume(k, p), m.results[k].current))) return { stale: "current" };
  const next: EditProject = { ...p };
  for (const k of kinds) {
    const v = m.results[k].proposed;
    if (k === "clip") next.clipVolume = v;
    else if (k === "voice") next.voiceVolume = v;
    else if (p.music) next.music = { ...p.music, volume: v };
  }
  return { project: next, applied: kinds };
}

/** 적용 요청 하나 — 클릭 때 프로젝트(before)에서 미리 만든 다음 프로젝트(next)와 그것만 넣는 updater */
export interface ApplyRequest { before: EditProject; next: EditProject; m: MeasuredTracks; selected: TrackKind[]; updater: (cur: EditProject) => EditProject }

/**
 * 적용 요청 준비(Master msg_608e7208252b) — next를 순수하게 미리 계산한다. updater는 React가 실행하는 순간
 * cur가 클릭 때와 같은 객체이고 최신 세대(getGeneration, 동기 ref)가 측정 세대와 같을 때만 그 next 객체를 돌려주고,
 * 아니면 cur 그대로(복구·다른 편집이 끼면 적용 0). 부작용 없음 — 엄격 모드 두 번 호출에도 같은 next.
 */
export function prepareApply(before: EditProject, m: MeasuredTracks | null, gen: number, selected: TrackKind[], getGeneration: () => number): ApplyRequest | { stale: "gen" | "sig" | "current" | "none" } {
  const r = applyTrackProposals(before, m, gen, selected);
  if ("stale" in r) return r;
  const next = r.project, measured = m!;
  return { before, next, m: measured, selected: r.applied, updater: (cur) => (cur === before && getGeneration() === measured.gen ? next : cur) };
}

/** 렌더 뒤 결과: 지금 프로젝트가 이 요청이 만든 next 그 객체일 때만 실제로 바뀐 트랙, 아니면 0(같은 값이 다른 경로로 기록돼도 0) */
export function applyOutcome(req: ApplyRequest, after: EditProject): TrackKind[] {
  return after === req.next ? summarizeApply(req.before, req.next, req.m, req.selected) : [];
}

/** 적용 전·후 프로젝트를 비교해 실제로 제안 값으로 바뀐 트랙만 돌려준다(0개면 거절된 것) */
export function summarizeApply(before: EditProject, after: EditProject, m: MeasuredTracks, selected: TrackKind[]): TrackKind[] {
  return TRACK_KINDS.filter((k) => {
    if (!selected.includes(k) || !isApplicable(m.results[k])) return false;
    const was = currentVolume(k, before), now = currentVolume(k, after);
    return isVolumeChange(was, now) && !isVolumeChange(now, m.results[k].proposed);
  });
}

const HOLD_TEXT:Record<TrackHold | DecodeHold, string> = {
  off: "원음이 꺼져 있습니다",
  none: "이 트랙이 없습니다",
  unavailable: "내 PC에 올린 파일이 아닌 것이 있어 재지 않았습니다",
  mismatch: "조각마다 소리 형식이 달라 잴 수 없습니다",
  invalid: "소리 길이·형식을 읽을 수 없습니다",
  "too-long": "3분(180초)을 넘어 재지 않았습니다",
  rate: "지원하지 않는 표본률입니다",
  channels: "지원하지 않는 채널 수입니다",
  length: "소리 길이를 읽을 수 없습니다",
  nonfinite: "소리 값이 올바르지 않습니다",
  short: "너무 짧아 잴 수 없습니다",
  silent: "소리가 거의 없습니다",
  noaudio: "소리 트랙이 없는 파일이 있습니다",
  decode: "파일을 풀 수 없습니다(손상·지원하지 않는 형식)",
  cancelled: "측정을 멈췄습니다",
};
export const holdText = (h: TrackHold | DecodeHold | undefined): string => (h ? HOLD_TEXT[h] ?? "잴 수 없습니다" : "");

/** 배경음악: 최종 혼합에서 더 작아지는 이유(트랙 측정과 다름) */
export function mixNoteText(notes: ("duck" | "fadeOut")[] | undefined): string {
  const duck = notes?.includes("duck"), fade = notes?.includes("fadeOut");
  if (duck && fade) return " · 최종 영상에서는 내레이션 구간과 끝부분에서 더 작아집니다";
  if (duck) return " · 최종 영상에서는 내레이션 구간에서 더 작아집니다";
  if (fade) return " · 최종 영상에서는 끝부분에서 서서히 작아집니다";
  return "";
}

export const pct =(v: number): string => `${Math.round(v * 100)}%`;
export const lufsText = (v: number | undefined): string => (typeof v === "number" && Number.isFinite(v) ? `${v.toFixed(1)} LUFS` : "—");
