// © BUYLIFE (buylife.xyz). 분류 15개(2026-12-16 대화·AI / 회원·계정·설정 / 쇼핑·미디어 추가). 차트는 무엇을 보여 줄지에 따라 일곱 갈래로 나뉜다.
import type { Category } from "./types.ts";

export const categories: Category[] = [
  { id: "layout", name: "화면 레이아웃" },
  { id: "nav", name: "메뉴·내비게이션" },
  { id: "button", name: "버튼·사용자 조작" },
  { id: "form", name: "입력창·양식" },
  { id: "popup", name: "팝업·알림창" },
  { id: "card", name: "카드·콘텐츠 표시" },
  { id: "table", name: "표·데이터 목록" },
  {
    id: "chart",
    name: "차트·데이터 시각화",
    subs: [
      { id: "compare", name: "비교 — 무엇이 더 큰가" },
      { id: "trend", name: "추세 — 시간 따라 어떻게 변했나" },
      { id: "share", name: "구성 — 전체 중 얼마인가" },
      { id: "spread", name: "분포 — 어디에 몰려 있나" },
      { id: "relation", name: "관계 — 함께 움직이나" },
      { id: "flow", name: "흐름 — 어디서 어디로 가나" },
      { id: "map", name: "지도 — 어느 지역이 높은가" },
    ],
  },
  { id: "work", name: "업무·프로젝트 관리" },
  { id: "motion", name: "인터랙션·화면 효과" },
  { id: "loading", name: "로딩·상태 표시" },
  { id: "search", name: "검색·필터" },
  { id: "chat", name: "대화·AI 화면" },
  { id: "account", name: "회원·계정·설정" },
  { id: "shop", name: "쇼핑·미디어" },
];
