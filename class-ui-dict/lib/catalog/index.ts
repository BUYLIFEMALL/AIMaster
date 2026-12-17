// © BUYLIFE (buylife.xyz). 바이브코딩 디자인/UI 프롬프트 전체 자료.
import { categories } from "./categories.ts";
import { layoutItems } from "./layout.ts";
import { navItems } from "./nav.ts";
import { buttonItems } from "./button.ts";
import { formItems } from "./form.ts";
import { popupItems } from "./popup.ts";
import { cardItems } from "./card.ts";
import { tableItems } from "./table.ts";
import { chartItems } from "./chart.ts";
import { chartMoreItems } from "./chart2.ts";
import { workItems } from "./work.ts";
import { motionItems } from "./motion.ts";
import { loadingItems } from "./loading.ts";
import { searchItems } from "./search.ts";
import { chatItems } from "./chat.ts";
import { accountItems } from "./account.ts";
import { shopItems } from "./shop.ts";
import type { Item } from "./types.ts";

export const items: Item[] = [...layoutItems, ...navItems, ...buttonItems, ...formItems, ...popupItems, ...cardItems, ...tableItems, ...chartItems, ...chartMoreItems, ...workItems, ...motionItems, ...loadingItems, ...searchItems, ...chatItems, ...accountItems, ...shopItems];

/** 목록 위 "어떤 문제가 있나요?" 카드. q 는 누르면 넣을 검색어 */
export const problems = [
  { title: "만들 화면이 머릿속에만 있고 말로 못 하겠어요", ex: "예: 고객 이름을 누르면 옆에 상담 기록이 떴으면 좋겠다", q: "목록 상세" },
  { title: "AI에게 고쳐 달라고 할 때마다 배치가 엉뚱해져요", ex: "예: 왼쪽 메뉴는 그대로 두고 본문만 넓히고 싶다", q: "옆 메뉴" },
  { title: "휴대폰에서 열면 화면이 깨지거나 겹쳐요", ex: "예: 넓은 화면의 네 칸 목록이 휴대폰에서 찌그러진다", q: "휴대폰" },
  { title: "숫자와 그래프를 한 화면에 모아 보고 싶어요", ex: "예: 매출·주문·방문 숫자를 들어오자마자 보고 싶다", q: "대시보드" },
  { title: "다른 앱에서 본 화면 틀을 나도 쓰고 싶어요", ex: "예: 아래쪽 탭 막대, 크기가 제각각인 상자 모음판", q: "아래 탭" },
];

/** "처음이라면 이것부터" 다섯 가지 */
export const starters = ["master-detail-layout", "sidebar-layout", "sticky-header", "bento-grid", "bottom-tab-layout"];

/** 검색칸 아래 예시 검색어 */
export const examples = ["옆 메뉴 접기", "스크롤해도 남는 머리글", "크기 다른 상자 모음"];

export const catalog = { categories, items, problems, starters, examples };
export type Catalog = typeof catalog;

export function findItem(slug: string) {
  return items.find((it) => it.slug === slug);
}
