// 2026-11-25 (CC-BLOG-01): 간편 결과 화면이 확장 상태 변경 뒤 최신 원고를 다시 불러올 때 쓰는 순수 함수.
// 기존 목록 API(GET /api/posts, 간편 범위 필터 포함) 응답에서 같은 원고를 골라 간편 원고 모양과 상태 한 줄로 바꾼다.
// 저장 번호(save_revision)가 없으면 null — 화면은 원래 원고를 그대로 둔다(충돌을 억지로 덮지 않음).
import type { DraftImage } from "./draftImages";

export interface QuickPost { id: string; blog_id: string; category_name: string; title: string; content: string; tags: string[]; images: DraftImage[]; save_revision?: string }
export interface QuickPostState { post: QuickPost; status: string; text: string; tone: "info" | "ok" | "warn" }

const str = (value: unknown) => (typeof value === "string" ? value : "");
// 배열 안 원소가 깨졌으면(이미지가 객체가 아님·url이 글자가 아님, 태그가 글자가 아님) 응답 전체를 받지 않는다 — Mac msg_5bcd18588da2 재현 2.
const isImage = (item: unknown) => typeof item === "object" && item !== null && !Array.isArray(item)
  && ((item as Record<string, unknown>).url === undefined || typeof (item as Record<string, unknown>).url === "string");

/** 늦게 도착한 다시 불러오기 응답은 요청 때의 저장 도우미가 지금 화면의 것이고 원고 id도 같을 때만 받는다(새 원고 B를 A로 되돌리지 않음 — 재현 1).
 *  요청 뒤 같은 원고를 저장해 저장 번호가 바뀌었으면(발행 설정 저장 A5→A6) 옛 응답도 버린다 — Mac msg_a209b1b119ac. */
export function acceptReload(current: { saver: unknown; postId: string | undefined; revision?: string }, requestSaver: unknown, nextId: string, requestRevision?: string): boolean {
  return Boolean(requestSaver) && current.saver === requestSaver && current.postId === nextId && current.revision === requestRevision;
}

function describe(status: string, row: Record<string, unknown>): Pick<QuickPostState, "text" | "tone"> {
  switch (status) {
    case "draft": return { tone: "info", text: "아직 네이버 확장에 보내지 않았습니다." };
    case "queued": return { tone: "info", text: "확장 작업 대기 중입니다. 크롬이 열려 있으면 곧 입력을 시작합니다." };
    case "publishing": return { tone: "info", text: "확장이 네이버에 입력하는 중입니다." };
    case "prepared": return { tone: "ok", text: "발행 전 준비 완료 · 열린 네이버 탭에서 직접 최종 발행해 주세요." };
    case "published": return { tone: "ok", text: `발행 완료${str(row.post_url) ? ` · ${str(row.post_url)}` : ""}` };
    case "failed": return { tone: "warn", text: `확인 필요: ${str(row.error_message) || "확장이 실패 사유를 보내지 않았습니다."} 원고를 확인한 뒤 다시 전송할 수 있습니다.` };
    default: return { tone: "info", text: `현재 상태: ${status}` };
  }
}

export function latestQuickPost(posts: unknown, id: string): QuickPostState | null {
  if (!Array.isArray(posts)) return null;
  const row = posts.find((item) => Boolean(item) && (item as Record<string, unknown>).id === id) as Record<string, unknown> | undefined;
  if (!row || typeof row.save_revision !== "string" || !row.save_revision) return null;
  if (Array.isArray(row.images) && !row.images.every(isImage)) return null;
  if (Array.isArray(row.tags) && !row.tags.every((tag) => typeof tag === "string")) return null;
  const status = str(row.status) || "draft";
  return {
    post: {
      id: str(row.id), blog_id: str(row.blog_id), category_name: str(row.category_name), title: str(row.title), content: str(row.content),
      tags: Array.isArray(row.tags) ? row.tags : [], images: Array.isArray(row.images) ? (row.images as DraftImage[]) : [], save_revision: row.save_revision,
    },
    status,
    ...describe(status, row),
  };
}
