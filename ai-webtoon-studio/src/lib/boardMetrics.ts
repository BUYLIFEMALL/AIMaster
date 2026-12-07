// 상황판(첫 화면) 숫자 계산 — 순수 함수만(브라우저 저장소·서버 호출 없음, 시험 대상: tests/boardMetrics.test.mjs).
// 2026-12-07 v1.38 후보. 원칙: 실제 데이터만 센다. 데이터가 없으면 0이나 예시 숫자를 지어내지 않고 「없음」 문구를 돌려준다.
// 다른 파일을 불러오지 않는다(Node 시험이 .ts를 바로 불러오므로 경로 별칭을 쓰지 않음).

export type BoardStepId = "concept" | "character" | "script" | "canvas";

type BoardCharacter = { characterSheetUrl?: string };
type BoardCut = { imageUrl?: string; error?: string };
/** 상황판이 읽는 작품 필드만(WebtoonProject의 일부) */
export type BoardProject = {
  title?: string;
  synopsis?: string;
  characters?: BoardCharacter[];
  scriptText?: string;
  cuts?: BoardCut[];
  updatedAt?: string;
};

export type BoardStep = { id: BoardStepId; step: number; label: string; done: boolean };

const STEP_LABELS: { id: BoardStepId; label: string }[] = [
  { id: "concept", label: "기획 & 시놉시스" },
  { id: "character", label: "캐릭터 시트" },
  { id: "script", label: "시나리오 콘티" },
  { id: "canvas", label: "컷 그림 & 게시" },
];

const has = (s: unknown) => typeof s === "string" && s.trim().length > 0;

/**
 * STEP 1~4 진행 판정. 이 브라우저에 저장된 작품이 없으면(stored=false) 모두 「안 끝남」.
 * 1 = 제목·시놉시스 있음, 2 = 캐릭터가 있고 모두 시트 있음, 3 = 콘티 컷이 생김, 4 = 모든 컷에 그림 있음.
 */
export function stepProgress(project: BoardProject | null, stored: boolean): BoardStep[] {
  const p = stored && project ? project : null;
  const chars = p?.characters ?? [];
  const cuts = p?.cuts ?? [];
  const done: Record<BoardStepId, boolean> = {
    concept: !!p && has(p.title) && has(p.synopsis),
    character: chars.length > 0 && chars.every((c) => has(c.characterSheetUrl)),
    script: cuts.length > 0,
    canvas: cuts.length > 0 && cuts.every((c) => has(c.imageUrl)),
  };
  return STEP_LABELS.map((s, i) => ({ id: s.id, step: i + 1, label: s.label, done: done[s.id] }));
}

/** 다음 할 일 — 안 끝난 첫 단계. 모두 끝났으면 null(화면은 「게시하러 가기」로 STEP 4를 연다) */
export function nextStep(steps: BoardStep[]): BoardStep | null {
  return steps.find((s) => !s.done) ?? null;
}

/** 캐릭터 시트 완성 수 — 캐릭터가 없으면 null */
export function characterSheetCount(project: BoardProject | null, stored: boolean): { done: number; total: number } | null {
  const chars = stored ? project?.characters ?? [] : [];
  if (chars.length === 0) return null;
  return { done: chars.filter((c) => has(c.characterSheetUrl)).length, total: chars.length };
}

/** 컷 그림 완성 수와 오류 컷 수 — 컷이 없으면 null */
export function cutImageCount(project: BoardProject | null, stored: boolean): { done: number; total: number; errors: number } | null {
  const cuts = stored ? project?.cuts ?? [] : [];
  if (cuts.length === 0) return null;
  return {
    done: cuts.filter((c) => has(c.imageUrl)).length,
    total: cuts.length,
    errors: cuts.filter((c) => !has(c.imageUrl) && has(c.error)).length,
  };
}

/** 「3 / 5」 또는 비었을 때 문구 */
export function ratioText(v: { done: number; total: number } | null, emptyText: string): string {
  return v ? `${v.done} / ${v.total}` : emptyText;
}

// ── 인스타 게시 기록(/api/instagram/posts) ──
export type BoardPost = {
  id: string;
  title?: string | null;
  caption?: string | null;
  status: string;
  scheduled_at: string | null;
  published_at: string | null;
  permalink?: string | null;
  error_message?: string | null;
  created_at: string;
};

const t = (iso: string | null | undefined) => (iso ? Date.parse(iso) : NaN);

/** 예약 대기(가까운 순) — 최대 limit건과 전체 수, 다음 게시 시각 */
export function upcomingScheduled(posts: BoardPost[], limit = 5): { count: number; nextAt: string | null; items: BoardPost[] } {
  const pending = posts
    .filter((p) => p.status === "scheduled" && !Number.isNaN(t(p.scheduled_at)))
    .sort((a, b) => t(a.scheduled_at) - t(b.scheduled_at));
  return { count: pending.length, nextAt: pending[0]?.scheduled_at ?? null, items: pending.slice(0, limit) };
}

const DAY_MS = 24 * 60 * 60 * 1000;
const KST_MS = 9 * 60 * 60 * 1000;
/** 「최근 7일」 시작 = 한국 시간 6일 전 0시(lib/weekChart/bucket.ts weekStartIso와 같은 계산) */
export function weekStartMs(now = Date.now()): number {
  const kst = new Date(now + KST_MS);
  return Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate()) - KST_MS - 6 * DAY_MS;
}

/** 최근 7일(오늘 포함, 한국 시간) 게시 완료 수 */
export function weekPublishedCount(posts: BoardPost[], now = Date.now()): number {
  const start = weekStartMs(now);
  return posts.filter((p) => p.status === "published" && t(p.published_at) >= start && t(p.published_at) <= now).length;
}

/** 한 줄로 줄이기(줄바꿈 없애고 max자) */
export function oneLine(text: string | null | undefined, max = 80): string {
  const s = (text ?? "").replace(/\s+/g, " ").trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

/** 가장 최근 실패 한 건(사유가 있는 것) — 없으면 null */
export function latestFailure(posts: BoardPost[]): { post: BoardPost; reason: string } | null {
  const when = (p: BoardPost) => Math.max(...[p.scheduled_at, p.published_at, p.created_at].map(t).filter((n) => !Number.isNaN(n)), -Infinity);
  const failed = posts.filter((p) => p.status === "failed" && has(p.error_message)).sort((a, b) => when(b) - when(a));
  return failed[0] ? { post: failed[0], reason: oneLine(failed[0].error_message) } : null;
}

/** 최근 게시(주소가 있는 것, 최신순) */
export function recentPublished(posts: BoardPost[], limit = 3): BoardPost[] {
  return posts
    .filter((p) => p.status === "published" && has(p.permalink) && !Number.isNaN(t(p.published_at)))
    .sort((a, b) => t(b.published_at) - t(a.published_at))
    .slice(0, limit);
}

// ── 준비 상태 ──
export type ReadyTone = "wait" | "ok" | "warn";
/** 예약 실행 상태(useInstaSchedulerStatus의 state) → 좋음/고칠 것 */
export function schedulerTone(state: string | null | undefined): ReadyTone {
  if (!state) return "wait";
  return state === "platform" || state === "running" || state === "idle" ? "ok" : "warn";
}

/** 마지막 수정 시각 문구 — 저장된 작품이 없거나 시각이 없으면 null */
export function updatedText(project: BoardProject | null, stored: boolean, format: (iso: string) => string): string | null {
  if (!stored || !project?.updatedAt || Number.isNaN(Date.parse(project.updatedAt))) return null;
  return format(project.updatedAt);
}
