// 2026-11-28 MOV-ONESTOP-PRODUCT-HANDOFF-CARD: 주제 화면 「넘겨받은 상품 요약」 카드에 보일 내용을 계산하는 순수 함수.
// 화면(TopicView)은 이 결과만 그린다. 입력 칸·사진 버튼은 카드에 다시 만들지 않는다(디자인 시안 .ai/results/MOV-ONESTOP-PRODUCT-HANDOFF-CARD-DESIGN-AG-UI-01.md).
// 사진을 못 연 이유는 서버가 알려 주지 않으므로 지어내지 않는다(「열지 못했습니다」까지만).
import { MAX_PRODUCT_PHOTOS, RIGHTS_LABEL, type ProductRights } from "./productShorts";

/** 저장한 대본을 다시 열 때 사진을 몇 장 불러왔는지(null = 다시 열기 아님) */
export type RestoreInfo = { total: number; loaded: number } | null;

export type HandoffCardInput = {
  id: string; from: string; rev: string; rights: ProductRights | "";
  photos: number; offer: string; option: string; url: string; desc: string;
  restore: RestoreInfo;
  /** 서명 주소는 받았지만 미리보기 이미지가 열리지 않은 사진 수(img onError) — 맥미니 검수 지적 2026-11-28 */
  broken?: number;
};

export type HandoffCard = {
  title: string;
  meta: string[];
  photoBadge: string;
  photoText: string;
  rights: { tone: "ok" | "warn"; badge: string; text: string };
  missing: string[];
  restoreText: string;
  restoreWarn: string;
};

const RIGHTS_BADGE: Record<ProductRights, string> = { owned: "✔ 내 사진", supplier: "✔ 공급사 허락" };

/** 카드를 보일지: 넘겨받은 상품(상품ID·보낸 곳)이 있거나 저장본을 다시 열었을 때만 */
export function showHandoffCard(i: Pick<HandoffCardInput, "id" | "from" | "restore">): boolean {
  return !!(i.id || i.from || i.restore);
}

export function handoffCard(i: HandoffCardInput): HandoffCard {
  const n = Math.min(MAX_PRODUCT_PHOTOS, Math.max(0, Math.floor(i.photos)));
  const meta = [i.from ? `보낸 곳: ${i.from}` : "", i.id ? `상품 ID: ${i.id}` : "", i.rev ? `판: ${i.rev}` : ""].filter(Boolean);
  const missing = ([[i.option, "옵션"], [i.url, "판매 주소"], [i.desc, "확정 설명"], [i.offer, "혜택"]] as const).filter(([v]) => !v.trim()).map(([, label]) => label);
  const r = i.restore;
  const broken = Math.min(n, Math.max(0, Math.floor(i.broken ?? 0)));
  const failed = r ? Math.max(0, r.total - r.loaded) + broken : broken;
  const opened = r ? Math.max(0, r.loaded - broken) : 0;
  return {
    title: i.id || i.from ? "📦 넘겨받은 상품 요약" : "📦 저장된 상품 요약",
    meta,
    photoBadge: n === 0 ? "사진 없음" : `사진 ${n}/${MAX_PRODUCT_PHOTOS}장`,
    photoText: n === 0
      ? "넘겨받은 상품 사진은 자동으로 들어오지 않습니다. 아래에서 직접 올리거나 내 자료함 사진을 골라 주세요."
      : `회원이 고른 사진 ${n}장이 상품 장면에 원본 그대로 들어갑니다.`,
    rights: i.rights
      ? { tone: "ok", badge: RIGHTS_BADGE[i.rights], text: `권리 확인됨: ${RIGHTS_LABEL[i.rights]}` }
      : { tone: "warn", badge: "권리 미선택", text: "사진 권리가 아직 선택되지 않았습니다. 아래에서 권리를 고르면 사진 올리기와 자료함 선택이 열립니다." },
    missing,
    restoreText: !r ? "" : r.total > 0 ? `저장된 상품 정보와 사진 ${opened}장을 불러왔습니다.` : "저장된 상품 정보를 불러왔습니다.",
    restoreWarn: failed <= 0 ? ""
      : r && r.total > 0 ? `저장된 사진 ${r.total}장 중 ${Math.min(r.total, failed)}장을 열지 못했습니다. 필요한 사진만 아래에서 다시 골라 주세요.`
      : `고른 사진 ${n}장 중 ${failed}장을 열지 못했습니다. 필요한 사진만 아래에서 다시 골라 주세요.`,
  };
}
