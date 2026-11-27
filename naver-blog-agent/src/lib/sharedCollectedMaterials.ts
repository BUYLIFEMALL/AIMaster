// 블로그 공용 글감 보관함 읽기(2026-11-28 BLOG-AGENT-COLLECTOR-LOCAL, Master msg_95b4845ccd22, 루트 supabase/migrations/0079).
// 에이전트는 공용 표를 「읽기만」 한다 — 저장·수정·삭제·사용 완료는 기존 자기 표(nba_collected_materials) 그대로이고,
// 공용 글감은 nba 수정 함수로 보내지 않는다. 본인 행만(user_id), 만료 전만(예외 회원은 기존 규칙대로 만료분도 목록에 보임).
import type { BlogViralCandidate } from "@/types/collector";

type SharedAdmin = { from: (table: string) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any

export const SHARED_MATERIALS_TABLE = "blog_collected_materials";
export const MATERIALS_LIST_LIMIT = 500;

/** 공용 표 한 행 → 화면 글감(어느 표에서 왔는지 store, 모은 프로그램 source_slug를 함께 둔다) */
export function sharedPublicCandidate(row: any): BlogViralCandidate { // eslint-disable-line @typescript-eslint/no-explicit-any
  return {...row.candidate, id: row.id, created_at: row.created_at, revision: row.updated_at, source_slug: row.source_slug, store: "shared"};
}

/** 회원 본인 공용 글감 목록(최근 500건). exempt = 30일 예외 회원(만료분도 보임, 기존 자기 표 규칙과 같음) */
export async function listSharedCollected(admin: SharedAdmin, owner: string, exempt: boolean, now = Date.now()): Promise<BlogViralCandidate[]> {
  let query = admin.from(SHARED_MATERIALS_TABLE).select("*").eq("user_id", owner);
  if (!exempt) query = query.gt("expires_at", new Date(now).toISOString());
  const {data, error} = await query.order("created_at", {ascending: false}).limit(MATERIALS_LIST_LIMIT);
  if (error) throw new Error("공용 글감 목록을 불러오지 못했습니다.");
  return (data || []).map(sharedPublicCandidate);
}

/** 공용 글감 한 행(본인 것만). 없으면 null, 조회 실패는 오류 */
export async function loadSharedRow(admin: SharedAdmin, owner: string, id: string) {
  const {data, error} = await admin.from(SHARED_MATERIALS_TABLE).select("*").eq("id", id).eq("user_id", owner).maybeSingle();
  if (error) throw new Error("공용 글감 원문을 조회하지 못했습니다.");
  return data ?? null;
}

/** 자기 표 + 공용 표 합치기: 같은 번호는 자기 표 우선, 최근 순, 최대 500건 */
export function mergeCandidates(own: BlogViralCandidate[], shared: BlogViralCandidate[], limit = MATERIALS_LIST_LIMIT): BlogViralCandidate[] {
  const ids = new Set(own.map(item => item.id));
  const time = (item: BlogViralCandidate) => { const t = Date.parse(item.created_at); return Number.isFinite(t) ? t : 0; };
  return [...own, ...shared.filter(item => !ids.has(item.id))].sort((a, b) => time(b) - time(a)).slice(0, limit);
}
