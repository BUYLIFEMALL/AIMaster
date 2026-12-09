// 📥 수집 주제로 카드뉴스(v1.79 후보) — 「게시글 주제 수집」(insta_candidates)에서 고른 글을 카드뉴스 기획·문구의 참고 자료로 바꾼다.
// 순수 함수만 둔다(화면·API·시험 공용). 본문은 회원 본인이 수집한 글이며, 문구 생성 때 사실만 쓰고 문장은 새로 쓰게 한다(베끼기 검사).
import type { ProjectData, SourceState } from "./types";

/** 프로젝트에 보관하는 참고 자료 본문 최대 글자 수(수집 본문은 보통 900~1400자) */
export const SOURCE_TEXT_MAX = 6000;

/** 기본 프로젝트 제목(기존 직접 입력 여부 판별 기준) */
export const DEFAULT_PROJECT_TITLE = "새 카드뉴스";

export interface CandidateLike {
  id: string;
  title: string | null;
  caption: string | null;
  source_type?: string | null;
  /** 데이터 전달 보완(2026-12-03): 수집 표 insta_candidates의 키워드·해시태그·원래 입력(주소·RSS·검색어) */
  keywords?: unknown;
  hashtags?: unknown;
  source_input?: string | null;
}

/** 키워드: 글자만·앞뒤 공백 정리·중복 제거·30자·최대 10개 */
export function normalizeKeywords(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const k of v) {
    if (typeof k !== "string") continue;
    const s = k.replace(/\s+/g, " ").trim().slice(0, 30);
    if (s && !out.includes(s)) out.push(s);
    if (out.length >= 10) break;
  }
  return out;
}

/** 해시태그: 「#」 한 개로 맞추고 공백 제거·중복 제거·50자(# 포함)·최대 30개 */
export function normalizeHashtags(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const h of v) {
    if (typeof h !== "string") continue;
    const body = h.replace(/\s+/g, "").replace(/^#+/, "").slice(0, 49);
    if (!body) continue;
    const tag = `#${body}`;
    if (!out.includes(tag)) out.push(tag);
    if (out.length >= 30) break;
  }
  return out;
}

/** 제안 해시태그를 맨 앞에, 중복 없이, 최대 30개 */
export function mergeHashtags(suggested: string[], rest: string[]): string[] {
  return normalizeHashtags([...suggested, ...rest]);
}

/** 직접 입력(붙여 넣은 내 글) → 참고 자료. 수집 번호는 비우고 종류는 manual. 빈 글이면 null. */
export function sourceFromText(text: string, title = ""): SourceState | null {
  const body = String(text ?? "").trim().slice(0, SOURCE_TEXT_MAX);
  if (!body) return null;
  return { candidateId: "", title: String(title ?? "").trim().slice(0, 200), text: body, sourceType: "manual", keywords: [], hashtags: [], origin: "" };
}

/** 수집 콘텐츠를 덮어쓰기 전에 보존하는 직전 직접 입력 스냅샷 */
export interface DirectInputSnapshot {
  title: string;
  topic: string;
  /** 통합 연결(2026-12-03): 직접 입력한 참고 본문(manual)이 있으면 함께 보존 */
  source?: SourceState;
}

/** 직접 입력 참고 본문(manual, 수집 번호 빈칸)인가 */
export const isManualSource = (s: SourceState | undefined): boolean => Boolean(s && s.candidateId === "");

const firstLine = (s: string) => s.split("\n").map((l) => l.trim()).find(Boolean) ?? "";

/** 수집 주제 한 건 → 참고 자료(제목 + 본문) */
export function sourceFromCandidate(c: CandidateLike): SourceState {
  const title = (c.title ?? "").trim();
  const body = (c.caption ?? "").trim();
  const text = [title, body].filter(Boolean).join("\n\n").slice(0, SOURCE_TEXT_MAX);
  return {
    candidateId: String(c.id).slice(0, 64),
    title: title.slice(0, 200),
    text,
    sourceType: (c.source_type ?? "").slice(0, 20),
    keywords: normalizeKeywords(c.keywords),
    hashtags: normalizeHashtags(c.hashtags),
    origin: (c.source_input ?? "").trim().slice(0, 500),
  };
}

/** 고른 수집 주제로 기획을 채운다(이름·핵심 주제·시작 방식·참고 자료). 분야·어조·장수·비율은 그대로 둔다. */
export function applyCandidate(p: ProjectData, c: CandidateLike): ProjectData {
  const source = sourceFromCandidate(c);
  const topic = (source.title || firstLine(c.caption ?? "")).slice(0, 200);
  return {
    ...p,
    title: (topic || p.title).slice(0, 80),
    startMode: "source",
    source,
    plan: { ...p.plan, topic },
  };
}

/** 현재 프로젝트의 직접 입력(제목·핵심 주제)을 스냅샷으로 저장한다. */
export function snapshotDirectInput(p: ProjectData): DirectInputSnapshot {
  return { title: p.title, topic: p.plan.topic, ...(p.source && isManualSource(p.source) ? { source: p.source } : {}) };
}

/** 직접 입력 화면의 참고 본문: 글이 있으면 manual 참고 자료로 두고, 비우면 manual 자료만 지운다(수집 자료·시작 방식은 그대로). */
export function setManualSourceText(p: ProjectData, text: string): ProjectData {
  if (p.source && !isManualSource(p.source)) return p;
  const next = sourceFromText(text, p.source?.title ?? "");
  if (!next) return p.source ? { ...p, source: undefined } : p;
  return { ...p, source: next };
}

/** 불러온 자료의 본문만 고친다(6000자). 키워드·해시태그·출처·번호는 그대로. 자료가 없으면 그대로. */
export function editSourceText(p: ProjectData, text: string): ProjectData {
  if (!p.source) return p;
  return { ...p, source: { ...p.source, text: String(text ?? "").slice(0, SOURCE_TEXT_MAX) } };
}

/**
 * 수집 콘텐츠를 불러오기 전에 덮어쓰기 확인이 필요한지 판별한다.
 * - 이미 같은 수집 콘텐츠가 적용된 상태라면 false
 * - 사용자가 직접 입력한 핵심 주제·프로젝트 이름 또는 다른 수집 자료가 있으면 true
 */
export function needsCandidateOverwriteConfirm(p: ProjectData, nextCandidate: CandidateLike): boolean {
  const nextId = String(nextCandidate.id).slice(0, 64);
  if (p.source?.candidateId === nextId) return false;
  const next = applyCandidate(p, nextCandidate);
  const currentTopic = p.plan.topic.trim();
  const currentTitle = p.title.trim();
  const hasTopic = currentTopic.length > 0 && currentTopic !== next.plan.topic.trim();
  const hasCustomTitle = currentTitle.length > 0 && currentTitle !== DEFAULT_PROJECT_TITLE && currentTitle !== next.title.trim();
  const hasOtherSource = Boolean(p.source && p.source.candidateId !== nextId);
  return hasTopic || hasCustomTitle || hasOtherSource;
}

/**
 * 수집 콘텐츠 선택을 취소한다.
 * - `restore`가 있으면 덮어쓰기 전 직접 입력(제목·핵심 주제)을 복원한다.
 * - `restore`가 없으면 현재 입력된 제목·핵심 주제를 그대로 보존한다.
 * - `switchToDirect`가 true면 시작 방식을 직접 입력("topic")으로 전환한다.
 */
export function clearCandidateSelection(
  p: ProjectData,
  opts?: { restore?: DirectInputSnapshot | null; switchToDirect?: boolean },
): ProjectData {
  const restore = opts?.restore ?? null;
  return {
    ...p,
    title: restore ? restore.title : p.title,
    startMode: opts?.switchToDirect ? "topic" : p.startMode,
    // 통합 연결(2026-12-03): 복원이면 스냅샷의 직접 입력 본문을, 아니면 이미 직접 입력 본문일 때만 그대로 둔다(수집 자료는 뗌).
    source: restore ? restore.source : isManualSource(p.source) ? p.source : undefined,
    plan: {
      ...p.plan,
      topic: restore ? restore.topic : p.plan.topic,
    },
  };
}
