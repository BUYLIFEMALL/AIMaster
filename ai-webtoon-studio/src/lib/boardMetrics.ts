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
/** 옛 형식·깨진 값이 섞여도 멈추지 않게: 배열이 아니면 빈 배열, 배열 안의 객체 아닌 값은 뺀다 */
const arr = <T,>(v: T[] | undefined | null | unknown): T[] => (Array.isArray(v) ? (v.filter((x) => typeof x === "object" && x !== null) as T[]) : []);

// ── 계정 범위(2026-12-07 보완, Master msg_9fee4afe5dbb) ──
/**
 * 이 브라우저 저장 작품을 상황판이 어떻게 보일지.
 * none = 저장값 없음 / corrupt = 읽을 수 없음(복구 안내) / mine = 지금 회원이 저장한 작품(제목·시각 표시) /
 * unverified = 소유 표시 없는 옛 저장값이거나 지금 계정을 아직 확인하지 못함 / other = 다른 회원이 저장한 작품.
 * unverified·other는 제목·시각·진행 숫자를 보이지 않고 중립 문구만(자료를 지우거나 지금 회원에게 넘기지 않음).
 */
export type ProjectAccess = "none" | "corrupt" | "mine" | "unverified" | "other";
export function projectAccess(meta: { stored: boolean; corrupt: boolean; owner: string | null } | null, currentAccount: string | null): ProjectAccess {
  if (!meta || !meta.stored) return "none";
  if (meta.corrupt) return "corrupt";
  if (!currentAccount || !meta.owner) return "unverified";
  return meta.owner === currentAccount ? "mine" : "other";
}

/**
 * STEP 1~4 진행 판정. 이 브라우저에 저장된 작품이 없으면(stored=false) 모두 「안 끝남」.
 * 1 = 제목·시놉시스 있음, 2 = 캐릭터가 있고 모두 시트 있음, 3 = 콘티 컷이 생김, 4 = 모든 컷에 그림 있음.
 */
export function stepProgress(project: BoardProject | null, stored: boolean): BoardStep[] {
  const p = stored && project ? project : null;
  const chars = arr<BoardCharacter>(p?.characters);
  const cuts = arr<BoardCut>(p?.cuts);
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
  const chars = stored ? arr<BoardCharacter>(project?.characters) : [];
  if (chars.length === 0) return null;
  return { done: chars.filter((c) => has(c.characterSheetUrl)).length, total: chars.length };
}

/** 컷 그림 완성 수와 오류 컷 수 — 컷이 없으면 null */
export function cutImageCount(project: BoardProject | null, stored: boolean): { done: number; total: number; errors: number } | null {
  const cuts = stored ? arr<BoardCut>(project?.cuts) : [];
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
  /** 상황판 전용 API(/api/instagram/board)가 돌려준다 — 최근 실패 정렬 기준 */
  updated_at?: string | null;
};

const t = (iso: string | null | undefined) => (iso ? Date.parse(iso) : NaN);

/** 예약 대기(가까운 순) — 최대 limit건과 전체 수, 다음 게시 시각. 예약 시각이 이미 지난 줄은 뺀다(2026-12-07) */
export function upcomingScheduled(posts: BoardPost[], limit = 5, now = Date.now()): { count: number; nextAt: string | null; items: BoardPost[] } {
  const pending = posts
    .filter((p) => p.status === "scheduled" && !Number.isNaN(t(p.scheduled_at)) && t(p.scheduled_at) >= now)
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

/**
 * 서버가 준 예약 구역(본인·예약·지금 이후, 가까운 순 limit건 + 전체 수)을 화면 시각에 맞춘다.
 * 화면을 연 뒤 시각이 지난 줄은 빼고 그만큼 전체 수도 줄인다. 구역을 못 받았으면 null.
 */
export function boardUpcoming(section: { count: number; items: BoardPost[] } | null | undefined, limit = 5, now = Date.now()): { count: number; nextAt: string | null; items: BoardPost[] } | null {
  if (!section || !Array.isArray(section.items)) return null;
  const local = upcomingScheduled(section.items, section.items.length, now);
  const passed = section.items.length - local.count;
  const count = Math.max(local.count, (Number.isFinite(section.count) ? section.count : section.items.length) - passed);
  return { count, nextAt: local.nextAt, items: local.items.slice(0, limit) };
}

/** 가장 최근 실패 한 건(사유가 있는 것) — 없으면 null. 기준은 마지막 변경 시각(updated_at), 없으면 예약·게시·등록 시각 중 가장 늦은 것 */
export function latestFailure(posts: BoardPost[]): { post: BoardPost; reason: string } | null {
  const when = (p: BoardPost) =>
    !Number.isNaN(t(p.updated_at)) ? t(p.updated_at) : Math.max(...[p.scheduled_at, p.published_at, p.created_at].map(t).filter((n) => !Number.isNaN(n)), -Infinity);
  const failed = posts.filter((p) => p.status === "failed" && has(p.error_message)).sort((a, b) => when(b) - when(a));
  return failed[0] ? { post: failed[0], reason: oneLine(failed[0].error_message) } : null;
}

/** 최근 게시(게시 완료, 최신순) — 주소(permalink)가 없는 성공 기록도 남긴다(화면은 링크 없이 표시, 2026-12-07) */
export function recentPublished(posts: BoardPost[], limit = 3): BoardPost[] {
  return posts
    .filter((p) => p.status === "published" && !Number.isNaN(t(p.published_at)))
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

/**
 * 예약 실행 줄의 버튼(2026-12-07): 재개해도 게시되지 않는 상태(키 없음·사이트 호출 꺼짐)에서는 재개 대신 설정 안내.
 * memberSchedulerState는 일시정지를 방식·키보다 먼저 판정하므로 paused에서도 방식·키·사이트 호출을 함께 본다.
 */
export type SchedulerFix = { kind: "resume" } | { kind: "settings"; reason: string } | null;
export function schedulerFix(info: { state?: string; mode?: string; hasKey?: boolean; platformAvailable?: boolean } | null | undefined): SchedulerFix {
  if (!info?.state) return null;
  const blocked =
    info.mode === "cronjob" && info.hasKey === false
      ? "「내 cron-job.org」 키가 없어 재개해도 게시되지 않아요. 설정에서 키를 등록하거나 AIMaster 기본(Vercel)을 선택해 주세요."
      : info.mode !== "cronjob" && info.platformAvailable === false
        ? "사이트 예약 호출이 꺼져 있어 재개해도 게시되지 않아요. 설정에서 「내 cron-job.org」를 선택하고 키를 등록해 주세요."
        : null;
  if (info.state === "paused") return blocked ? { kind: "settings", reason: blocked } : { kind: "resume" };
  if (info.state === "no-key" || info.state === "platform-off") return { kind: "settings", reason: blocked ?? "예약 실행 방식을 설정해 주세요." };
  return null;
}

/** 마지막 수정 시각 문구 — 저장된 작품이 없거나 시각이 없으면 null */
export function updatedText(project: BoardProject | null, stored: boolean, format: (iso: string) => string): string | null {
  if (!stored || !project?.updatedAt || Number.isNaN(Date.parse(project.updatedAt))) return null;
  return format(project.updatedAt);
}
