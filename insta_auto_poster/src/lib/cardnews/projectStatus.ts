// 카드뉴스 보관함 카드 상태 계산(v1.87 후보, 2026-12-07 주인님 지시 「보관함에서 상태·다시 게시」).
// 새 표 없이 프로젝트 데이터(단계 완료·임시저장 표시) + 그 프로젝트의 게시 기록 목록으로 상태 하나를 정한다.
// 최신 기록 한 건만 보지 않는다 — 대기 중 예약이 하나라도 있으면 그 예약이 보이게 하고, 지난 게시 정보도 함께 돌려준다.
// 서버 전용 모듈을 불러오지 않는다(화면·서버·시험에서 그대로 불러옴).
import type { ProjectData } from "./types";

export type PostState = "scheduled" | "publishing" | "published" | "failed" | "canceled";

/** 상태 계산에 필요한 게시 기록 칸만 */
export interface SlimPost {
  status: PostState;
  scheduled_at: string | null;
  published_at: string | null;
  created_at: string;
  permalink: string | null;
  error_message: string | null;
}

/** 한 프로젝트의 게시 기록 요약 */
export interface PostSummary {
  /** 대기 중 예약 수 */
  scheduledCount: number;
  /** 가장 이른 대기 예약 시각 */
  nextScheduledAt: string | null;
  /** 지금 게시 중인 기록이 있는가 */
  publishing: boolean;
  lastPublishedAt: string | null;
  lastPermalink: string | null;
  /** 끝난 기록(게시됨·실패) 가운데 가장 최근 것의 결과 */
  latestOutcome: "published" | "failed" | null;
  lastFailedMessage: string | null;
}

export const EMPTY_SUMMARY: PostSummary = {
  scheduledCount: 0,
  nextScheduledAt: null,
  publishing: false,
  lastPublishedAt: null,
  lastPermalink: null,
  latestOutcome: null,
  lastFailedMessage: null,
};

const t = (iso: string | null | undefined): number => {
  const v = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(v) ? v : 0;
};

/** 끝난 기록의 기준 시각 — 게시됨은 게시 시각, 실패는 시도 시각(예약 실패는 예약 시각) */
function finishedAt(p: SlimPost): number {
  if (p.status === "published") return t(p.published_at) || t(p.created_at);
  return Math.max(t(p.scheduled_at), t(p.created_at));
}

export function summarizePosts(posts: SlimPost[]): PostSummary {
  const out: PostSummary = { ...EMPTY_SUMMARY };
  let lastPub: SlimPost | null = null;
  let latestDone: SlimPost | null = null;
  for (const p of posts) {
    if (p.status === "scheduled") {
      out.scheduledCount += 1;
      if (!out.nextScheduledAt || t(p.scheduled_at) < t(out.nextScheduledAt)) out.nextScheduledAt = p.scheduled_at;
    } else if (p.status === "publishing") {
      out.publishing = true;
    } else if (p.status === "published" || p.status === "failed") {
      if (!latestDone || finishedAt(p) > finishedAt(latestDone)) latestDone = p;
      if (p.status === "published" && (!lastPub || finishedAt(p) > finishedAt(lastPub))) lastPub = p;
    }
  }
  if (lastPub) {
    out.lastPublishedAt = lastPub.published_at ?? lastPub.created_at;
    out.lastPermalink = lastPub.permalink;
  }
  if (latestDone) {
    out.latestOutcome = latestDone.status as "published" | "failed";
    out.lastFailedMessage = latestDone.status === "failed" ? latestDone.error_message : null;
  }
  return out;
}

/** 프로젝트 기록 목록을 프로젝트별 요약으로 묶는다(프로젝트 없는 기록은 뺌) */
export function summarizeByProject(posts: (SlimPost & { project_id: string | null })[]): Record<string, PostSummary> {
  const groups = new Map<string, SlimPost[]>();
  for (const p of posts) {
    if (!p.project_id) continue;
    const g = groups.get(p.project_id) ?? [];
    g.push(p);
    groups.set(p.project_id, g);
  }
  const out: Record<string, PostSummary> = {};
  for (const [id, g] of groups) out[id] = summarizePosts(g);
  return out;
}

/** 단계별 끝남 표시(1 기획 · 2 문구 · 3 디자인 · 4 배경 · 5 게시 준비) */
export interface StepInfo {
  /** 순서대로 1~5단계 끝남 여부 */
  done: [boolean, boolean, boolean, boolean, boolean];
  /** 게시할 수 있을 만큼 완성(기획·문구) — 배경이 없으면 색 배경으로 저장된다 */
  complete: boolean;
  /** 아직 안 끝난 첫 단계(1~5) */
  firstIncomplete: 1 | 2 | 3 | 4 | 5;
  /** 「게시 전으로 저장」한 시각 */
  readyAt: string | null;
}

/** 기본 디자인에서 바꾼 적이 있는가(바꾸지 않아도 기본값으로 완성 가능) */
function styleTouched(style: unknown, base: unknown): boolean {
  if (!style || !base) return false;
  return JSON.stringify(style) !== JSON.stringify(base);
}

/**
 * 프로젝트 데이터로 단계 끝남을 판정한다.
 * - 1 기획: 주제가 있음 · 2 문구: 모든 장에 제목 · 3 디자인: 문구가 끝났고 디자인을 바꿨거나 배경·게시 준비로 넘어감
 * - 4 배경: 모든 장에 배경 · 5 게시 준비: 「게시 전으로 저장」 표시가 있음
 * baseStyle은 기본 디자인 값(화면에서는 defaultStyle(), 없으면 「바꿈」 판정 생략).
 */
export function projectSteps(data: Partial<ProjectData> | null | undefined, baseStyle?: unknown): StepInfo {
  const pages = Array.isArray(data?.pages) ? data!.pages : [];
  const plan = Boolean(data?.plan?.topic?.trim());
  const copy = pages.length > 0 && pages.every((p) => Boolean(p?.headline?.trim()));
  const background = pages.length > 0 && pages.every((p) => Boolean(p?.imageUrl));
  const readyAt = typeof data?.readyAt === "string" && t(data.readyAt) > 0 ? data.readyAt : null;
  const design = copy && (styleTouched(data?.style, baseStyle) || pages.some((p) => Boolean(p?.imageUrl)) || Boolean(readyAt));
  const done: StepInfo["done"] = [plan, copy, design, background, Boolean(readyAt)];
  const complete = plan && copy;
  // 이어서 만들기: 기획·문구가 끝나지 않았으면 그 단계, 끝났으면 디자인 → 배경 → 게시 순으로 안 끝난 곳
  const idx = done.findIndex((d) => !d);
  const firstIncomplete = (idx === -1 ? 5 : idx + 1) as StepInfo["firstIncomplete"];
  return { done, complete, firstIncomplete, readyAt };
}

export type CardKind = "draft" | "ready" | "publishing" | "scheduled" | "failed" | "published";

export interface CardStatus {
  kind: CardKind;
  /** 배지 글자 */
  label: string;
  /** 예약됨이면 가장 이른 예약 시각 */
  nextScheduledAt: string | null;
  scheduledCount: number;
  /** 지난 게시 정보(예약·실패 상태여도 함께 보여 줌) */
  lastPublishedAt: string | null;
  lastPermalink: string | null;
  failedMessage: string | null;
}

export const CARD_KIND_LABEL: Record<CardKind, string> = {
  draft: "작성 중",
  ready: "게시 전",
  publishing: "게시 중",
  scheduled: "예약됨",
  failed: "실패",
  published: "게시됨",
};

/**
 * 보관함 카드 상태 하나.
 * 우선순위: 게시 중 > 예약됨(대기 예약이 하나라도 있으면) > 실패(가장 최근 끝난 기록이 실패) > 게시됨 > 게시 전(완성·임시저장) > 작성 중.
 * 게시 기록이 프로젝트 데이터(임시저장 표시)보다 앞선다 — 임시저장을 눌러도 게시됨·예약됨·실패를 덮지 않는다.
 */
export function cardStatus(steps: Pick<StepInfo, "complete" | "readyAt">, summary: PostSummary | null | undefined): CardStatus {
  const s = summary ?? EMPTY_SUMMARY;
  const kind: CardKind = s.publishing
    ? "publishing"
    : s.scheduledCount > 0
      ? "scheduled"
      : s.latestOutcome === "failed"
        ? "failed"
        : s.latestOutcome === "published"
          ? "published"
          : steps.complete || steps.readyAt
            ? "ready"
            : "draft";
  return {
    kind,
    label: CARD_KIND_LABEL[kind],
    nextScheduledAt: s.nextScheduledAt,
    scheduledCount: s.scheduledCount,
    lastPublishedAt: s.lastPublishedAt,
    lastPermalink: s.lastPermalink,
    failedMessage: kind === "failed" ? s.lastFailedMessage : null,
  };
}

/** 단계 번호 → 화면 주소 */
export const STEP_HREF: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: "/cardnews/plan",
  2: "/cardnews/copy",
  3: "/cardnews/design",
  4: "/cardnews/background",
  5: "/cardnews/export",
};

// ── 보관함 게시 상태 확정 전 표시(v1.88, 2026-12-07 운영 검수 발견) ──────────────────────
// 게시 기록 요약이 오기 전·실패했을 때 기록 없이 계산하면 이미 게시한 카드가 「게시 전 + 게시하기」로 보였다.
// 요약이 확정(ready)됐을 때만 상태 배지·상태 버튼·상태 칩을 보이고, 그 전에는 「상태 확인 중/실패」만 보인다.
export type SummaryLoad = "loading" | "ready" | "failed";

export interface ArchiveStatusView {
  /** 확정 전이면 checking(불러오는 중)·unknown(실패) */
  kind: CardKind | "checking" | "unknown";
  label: string;
  /** 상태별 버튼(게시하기·시간 변경·다시 게시 등)을 보여도 되는가 */
  actions: boolean;
}

export function archiveStatusView(load: SummaryLoad, st: CardStatus): ArchiveStatusView {
  if (load === "ready") return { kind: st.kind, label: st.label, actions: true };
  if (load === "loading") return { kind: "checking", label: "상태 확인 중", actions: false };
  return { kind: "unknown", label: "상태 확인 실패", actions: false };
}

/** 요약 요청이 여러 번 겹치면 가장 마지막 요청의 응답만 받는다(늦게 온 옛 응답이 새 상태를 덮지 않게) */
export function acceptSummaryResponse(requestSeq: number, latestSeq: number): boolean {
  return requestSeq === latestSeq;
}
