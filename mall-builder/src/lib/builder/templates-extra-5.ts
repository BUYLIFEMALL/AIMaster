// 디자인 빌더 D5+ 5차 — 프론트(Claude-macb2bfront) 템플릿 6종 145~150(2026-11-28, 작업표 D5+ 「계속 추가」, 주인님 지시 「스스로 다음 일 진행」)
// 4차 뒤 모든 업종이 10종 이상이지만, 이 몰 빌더의 본업인 도매·B2B는 딱 10종이라 납품·대량 주문형을 6종 보강한다(전부 b2b 포함).
// templates.ts의 LAYOUTS가 이 배열을 이어 붙인다. 규칙은 templates.ts·templates-extra-2.ts~4.ts 머리 주석과 같다:
//   그림(배너·로고)·몰마다 다른 카테고리 번호 없이 완성돼 보일 것 / 문구에 몰마다 다른 사실(인증·보증·쿠폰·배송 약속·효과 등) 금지(시험이 막음)
//   블록 번호 `t-…` / 어둡게(mode: "dark") 레이아웃은 블록 배경색도 어두운 색(시험이 밝기 짝 검사)
//   어두운 테마의 타임세일은 기본(빨간 테두리) 스킨 — 「어두운 띠」는 바탕이 밝게 뒤집혀 제목이 안 보임(3차 134·136, 4차 143과 같은 이유)
//   도매 문구는 단가·최소 수량·결제 조건처럼 몰마다 다른 숫자를 쓰지 않는다 — 「주문 안내」 공지로 운영자가 채운다
// 확장자(.ts)까지 적는다 — `node --test`가 이 파일을 바로 읽기 때문

import { SCHEMA_VERSION, type Block, type BlocksDoc } from "../blocks.ts";
import { DEFAULT_DETAIL, DEFAULT_LIST } from "./pages.ts";
import { DEFAULT_FOOTER, DEFAULT_HEADER, DEFAULT_POPUP } from "./frame.ts";
import type { LayoutTemplate } from "./templates.ts";

const id = (s: string) => `t-${s}`;
const doc = (blocks: Block[]): BlocksDoc => ({ schema_version: SCHEMA_VERSION, blocks });
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const base = { header: DEFAULT_HEADER, footer: DEFAULT_FOOTER, popup: DEFAULT_POPUP, list: DEFAULT_LIST, detail: DEFAULT_DETAIL };
const NEW = { source: "new" as const, category_id: "", product_ids: [] as string[] };
const DAY = 86400_000;

export const EXTRA_LAYOUTS_5: LayoutTemplate[] = [
  {
    // 145 — 식자재 납품 목록처럼: 포레스트 포인트, 소개 글 → 주문 안내를 위로 → 품목 탭(밑줄) → 자주 주문하는 품목 5열, 각진 1:1
    id: "foodservice-supply",
    name: "145. 식자재 납품 스타일",
    description: "포레스트 포인트에 주문 안내를 맨 위에 두고 채소·육류·소스·냉동 품목 탭과 자주 주문하는 품목을 5열로 촘촘히 보여 주는 구성. 식당·급식·카페에 식자재를 납품하는 도매·B2B 식품 몰에 맞음",
    industries: ["food", "b2b"],
    moods: ["실용", "카탈로그", "촘촘함"],
    defaultColor: "forest",
    shape: { radius: "sm", button: "flat", image_ratio: "1:1" },
    build: ({ storeName }) => ({
      ...base,
      header: { ...DEFAULT_HEADER, band: { text: "매장에 들어가는 식자재를 품목별로 주문하세요", link: "", bg: "#14532d" } },
      list: { ...DEFAULT_LIST, columns: 5, card: { style: "plain" } },
      home: doc([
        {
          id: id("fs-intro"), type: "html", visible: true,
          settings: { html: `<h2>${esc(storeName)} 식자재 주문</h2><p>채소와 육류, 소스와 냉동 식품까지 품목별로 나눠 두었습니다. 주문 전에 주문 안내를 먼저 확인해 주세요.</p>` },
          style: { width: "full", bg_color: "#f0fdf4", pad_top: 40, pad_bottom: 32 },
        },
        { id: id("fs-notice"), type: "notice", visible: true, settings: { title: "주문 안내", count: 3, skin: "line" }, style: { pad_top: 32 } },
        {
          id: id("fs-tabs"), type: "tabs", visible: true,
          settings: {
            title: "품목별로 보기",
            tabs: [
              { label: "채소·과일", ...NEW },
              { label: "육류·수산", ...NEW },
              { label: "소스·양념", ...NEW },
              { label: "가공·냉동", ...NEW },
            ],
            columns: 5, limit: 10, skin: "line", card: { style: "plain" },
          },
          style: { width: "full", bg_color: "#ffffff", pad_top: 40, pad_bottom: 40 },
        },
        { id: id("fs-repeat"), type: "showcase", visible: true, settings: { title: "자주 주문하는 품목", ...NEW, columns: 5, limit: 10, card: { style: "plain" } } },
        { id: id("fs-reviews"), type: "reviews", visible: true, settings: { title: "거래처 후기", count: 3, min_rating: 4 } },
      ]),
    }),
  },
  {
    // 146 — 사무실 비품 창고처럼: 기본 파랑, 큰 소개(hero) → 비품 종류 알약 탭 → 다시 주문하는 품목을 가로로 넘김, 둥근 md 1:1
    id: "office-bulk-supply",
    name: "146. 사무·소모품 대량 구매 스타일",
    description: "파랑 포인트에 사무용품·용지·청소 위생·탕비실 품목을 알약 탭으로 나누고 다시 주문하는 품목을 가로로 넘겨 보는 구성. 회사·학원·관공서에 사무용품과 소모품을 대량으로 공급하는 B2B 몰과 생활 몰에 맞음",
    industries: ["living", "b2b", "general"],
    moods: ["깔끔함", "실용", "업무"],
    defaultColor: "blue",
    shape: { radius: "md", button: "flat", image_ratio: "1:1" },
    build: () => ({
      ...base,
      header: { ...DEFAULT_HEADER, band: { text: "사무실에 필요한 비품을 한곳에서 주문하세요", link: "", bg: "#1e40af" } },
      list: { ...DEFAULT_LIST, columns: 5 },
      home: doc([
        {
          id: id("ob-hero"), type: "hero", visible: true,
          settings: {
            eyebrow: "OFFICE SUPPLY",
            title: "떨어지기 전에 미리",
            accent: "사무실 비품 한 번에",
            text: "필기구와 복사 용지, 청소 위생 용품, 탕비실 품목까지 종류별로 나눠 두었습니다.",
            button: { label: "종류별로 보기", link: `#blk-${id("ob-tabs")}` },
            button2: { label: "다시 주문하는 품목", link: `#blk-${id("ob-repeat")}` },
            feature: true, ...NEW,
          },
          style: { width: "full", bg_color: "#eff6ff", pad_top: 48, pad_bottom: 48 },
        },
        {
          id: id("ob-tabs"), type: "tabs", visible: true,
          settings: {
            title: "종류별로 보기",
            tabs: [
              { label: "사무용품", ...NEW },
              { label: "복사·출력 용지", ...NEW },
              { label: "청소·위생", ...NEW },
              { label: "탕비실", ...NEW },
            ],
            columns: 5, limit: 10,
          },
          style: { pad_top: 40 },
        },
        { id: id("ob-repeat"), type: "showcase", visible: true, settings: { title: "다시 주문하는 품목", ...NEW, columns: 5, limit: 12, layout: "row" }, style: { width: "full", bg_color: "#ffffff", pad_top: 40, pad_bottom: 40 } },
        { id: id("ob-notice"), type: "notice", visible: true, settings: { title: "주문 안내", count: 3, skin: "line" } },
        { id: id("ob-reviews"), type: "reviews", visible: true, settings: { title: "주문해 보신 후기", count: 3, min_rating: 4 } },
      ]),
    }),
  },
  {
    // 147 — 화장품 도매 진열대처럼: 코랄 포인트, 소개 글 → 거래처가 많이 담는 상품 하나를 크게(spotlight) → 품목 탭(밑줄), 4:5 사진
    id: "beauty-wholesale",
    name: "147. 화장품 도매 스타일",
    description: "코랄 포인트에 거래처가 많이 담는 상품 하나를 크게 보여 주고 기초·색조·헤어 바디·소용량 탭으로 나눈 4:5 사진 구성. 매장·온라인 판매처에 화장품을 공급하는 뷰티 도매·B2B 몰에 맞음",
    industries: ["beauty", "b2b"],
    moods: ["산뜻함", "카탈로그", "도매"],
    defaultColor: "coral",
    shape: { radius: "sm", button: "flat", image_ratio: "4:5" },
    build: ({ storeName }) => ({
      ...base,
      header: { ...DEFAULT_HEADER, band: { text: "판매처에 들일 화장품을 품목별로 골라 보세요", link: "", bg: "#9f1239" } },
      list: { ...DEFAULT_LIST, columns: 4, card: { style: "plain" } },
      home: doc([
        {
          id: id("bw-intro"), type: "html", visible: true,
          settings: { html: `<h2>${esc(storeName)} 화장품 도매</h2><p>기초부터 색조, 헤어와 바디 제품까지 품목별로 나눠 두었습니다. 거래 조건은 거래 안내에서 확인해 주세요.</p>` },
          style: { width: "full", bg_color: "#fff1f2", pad_top: 40, pad_bottom: 32 },
        },
        { id: id("bw-best"), type: "showcase", visible: true, settings: { title: "거래처가 많이 담는 상품", ...NEW, columns: 4, limit: 9, skin: "spotlight", card: { style: "plain" } }, style: { pad_top: 40 } },
        {
          id: id("bw-tabs"), type: "tabs", visible: true,
          settings: {
            title: "품목별로 보기",
            tabs: [
              { label: "기초", ...NEW },
              { label: "색조", ...NEW },
              { label: "헤어·바디", ...NEW },
              { label: "소용량·여행용", ...NEW },
            ],
            columns: 4, limit: 8, skin: "line", card: { style: "plain" },
          },
          style: { width: "full", bg_color: "#ffffff", pad_top: 48, pad_bottom: 48 },
        },
        { id: id("bw-notice"), type: "notice", visible: true, settings: { title: "거래 안내", count: 3, skin: "line" } },
        { id: id("bw-reviews"), type: "reviews", visible: true, settings: { title: "거래처 후기", count: 3, min_rating: 4 } },
      ]),
    }),
  },
  {
    // 148 — 유아동 도매 창고처럼: 머스터드 포인트, 둥근 고딕 제목, 품목 알약 탭 → 새로 들어온 상품 5열 → 거래 안내, 입체 단추 1:1
    id: "kids-wholesale",
    name: "148. 유아동 도매 스타일",
    description: "머스터드 포인트에 둥근 제목, 아기용품·아동복·완구 교구·수유 위생 탭과 새로 들어온 상품을 5열로 보여 주는 구성. 육아용품점·어린이집·키즈 매장에 유아동 상품을 공급하는 도매·B2B 몰에 맞음",
    industries: ["kids", "b2b"],
    moods: ["밝음", "실용", "도매"],
    defaultColor: "mustard",
    shape: { radius: "lg", button: "3d", image_ratio: "1:1" },
    build: () => ({
      ...base,
      header: { ...DEFAULT_HEADER, band: { text: "매장에 들일 유아동 상품을 품목별로 골라 보세요", link: "", bg: "#78350f" } },
      list: { ...DEFAULT_LIST, columns: 5 },
      home: doc([
        {
          id: id("kb-hero"), type: "hero", visible: true,
          settings: {
            eyebrow: "KIDS WHOLESALE",
            title: "아이 상품을 들이는",
            accent: "매장을 위한 도매관",
            text: "아기용품부터 아동복, 완구와 교구까지 품목별로 나눠 두었습니다.",
            button: { label: "품목별로 보기", link: `#blk-${id("kb-tabs")}` },
            button2: { label: "새로 들어온 상품", link: `#blk-${id("kb-new")}` },
            feature: true, ...NEW,
          },
          style: { width: "full", bg_color: "#fffbeb", pad_top: 48, pad_bottom: 48, title_align: "center", title_font: "round" },
        },
        {
          id: id("kb-tabs"), type: "tabs", visible: true,
          settings: {
            title: "품목별로 보기",
            tabs: [
              { label: "아기용품", ...NEW },
              { label: "아동복", ...NEW },
              { label: "완구·교구", ...NEW },
              { label: "수유·위생", ...NEW },
            ],
            columns: 5, limit: 10,
          },
          style: { pad_top: 40, title_align: "center", title_font: "round" },
        },
        { id: id("kb-new"), type: "showcase", visible: true, settings: { title: "새로 들어온 상품", ...NEW, columns: 5, limit: 10 }, style: { width: "full", bg_color: "#ffffff", pad_top: 40, pad_bottom: 40, title_align: "center", title_font: "round" } },
        { id: id("kb-notice"), type: "notice", visible: true, settings: { title: "거래 안내", count: 3, skin: "line" } },
        { id: id("kb-reviews"), type: "reviews", visible: true, settings: { title: "거래처 후기", count: 3, min_rating: 4, skin: "slide" } },
      ]),
    }),
  },
  {
    // 149 — 부품 창고처럼: 어두운 테마 + 오렌지 포인트, 각진 모서리, 부품 종류 탭(밑줄), 이번 주 대량 특가(기본 테두리), 넘기는 새 부품 줄
    id: "parts-depot-dark",
    name: "149. 전자부품 & 공구 도매 다크 스타일",
    description: "어두운 바탕에 오렌지 포인트와 각진 모서리, 부품·배선·공구·소모품 종류 탭과 기간 한정 대량 특가를 둔 구성. 설비·수리 업체와 제조 현장에 전자부품·공구를 공급하는 디지털 도매·B2B 몰에 맞음",
    industries: ["digital", "b2b"],
    moods: ["다크", "공업", "카탈로그"],
    defaultColor: "orange",
    shape: { radius: "none", button: "flat", image_ratio: "1:1", mode: "dark" },
    build: ({ now }) => ({
      ...base,
      header: { ...DEFAULT_HEADER, band: { text: "현장에 필요한 부품과 공구를 종류별로 찾아보세요", link: "", bg: "#7c2d12" } },
      list: { ...DEFAULT_LIST, columns: 5, card: { style: "plain" } },
      home: doc([
        {
          id: id("pk-hero"), type: "hero", visible: true,
          settings: {
            eyebrow: "PARTS DEPOT",
            title: "현장에서 바로 찾는",
            accent: "부품과 공구",
            text: "전자부품과 배선 자재, 공구와 소모품까지 종류별로 나눠 두었습니다.",
            button: { label: "종류별로 보기 →", link: `#blk-${id("pk-tabs")}` },
            button2: { label: "이번 주 대량 특가", link: `#blk-${id("pk-sale")}` },
            feature: true, ...NEW,
          },
          style: { width: "full", bg_color: "#111827", pad_top: 56, pad_bottom: 56 },
        },
        {
          id: id("pk-tabs"), type: "tabs", visible: true,
          settings: {
            title: "종류별로 보기",
            tabs: [
              { label: "전자부품", ...NEW },
              { label: "배선·커넥터", ...NEW },
              { label: "공구", ...NEW },
              { label: "소모품", ...NEW },
            ],
            columns: 5, limit: 10, skin: "line", card: { style: "plain" },
          },
          style: { width: "full", bg_color: "#171717", pad_top: 48, pad_bottom: 48 },
        },
        {
          id: id("pk-sale"), type: "timesale", visible: true,
          settings: { title: "이번 주 대량 특가", subtitle: "준비한 수량이 끝나면 마감돼요", ends_at: new Date(now + 7 * DAY).toISOString(), ...NEW, columns: 4, limit: 4 },
        },
        { id: id("pk-new"), type: "showcase", visible: true, settings: { title: "새로 들어온 부품", ...NEW, columns: 5, limit: 12, layout: "row", card: { style: "plain" } } },
        { id: id("pk-notice"), type: "notice", visible: true, settings: { title: "거래 안내", count: 3, skin: "line" } },
      ]),
    }),
  },
  {
    // 150 — 단체 선물 상담실처럼: 브라운 포인트, 명조 제목, 소개 글 → 많이 고르는 선물세트 크게(spotlight) → 받는 사람별 탭(밑줄), 4:3 사진
    id: "corporate-gift-set",
    name: "150. 기업 단체 선물세트 스타일",
    description: "브라운 포인트에 명조 제목, 많이 고르는 선물세트 하나를 크게 보여 주고 명절·임직원·거래처 감사·소량 묶음 탭으로 나눈 4:3 사진 구성. 회사·단체에 명절과 기념일 선물세트를 수량으로 공급하는 식품·종합 B2B 몰에 맞음",
    industries: ["food", "general", "b2b"],
    moods: ["따뜻함", "격식", "선물"],
    defaultColor: "brown",
    shape: { radius: "md", button: "flat", image_ratio: "4:3" },
    build: ({ storeName }) => ({
      ...base,
      header: { ...DEFAULT_HEADER, band: { text: "명절과 기념일 단체 선물을 골라 보세요", link: "", bg: "#5c3a21" } },
      list: { ...DEFAULT_LIST, columns: 4 },
      home: doc([
        {
          id: id("cg-intro"), type: "html", visible: true,
          settings: { html: `<h2>${esc(storeName)} 단체 선물</h2><p>임직원과 거래처에 보내는 선물세트를 받는 분과 때에 맞춰 나눠 두었습니다. 단체 주문은 주문 안내를 먼저 확인해 주세요.</p>` },
          style: { width: "full", bg_color: "#faf7f2", pad_top: 56, pad_bottom: 48, title_align: "center", text_align: "center", title_font: "serif" },
        },
        { id: id("cg-best"), type: "showcase", visible: true, settings: { title: "많이 고르는 선물세트", ...NEW, columns: 4, limit: 9, skin: "spotlight" }, style: { pad_top: 40, title_font: "serif" } },
        {
          id: id("cg-tabs"), type: "tabs", visible: true,
          settings: {
            title: "받는 분별로 보기",
            tabs: [
              { label: "명절 선물", ...NEW },
              { label: "임직원 선물", ...NEW },
              { label: "거래처 감사", ...NEW },
              { label: "소량 묶음", ...NEW },
            ],
            columns: 4, limit: 8, skin: "line",
          },
          style: { width: "full", bg_color: "#ffffff", pad_top: 48, pad_bottom: 48, title_font: "serif" },
        },
        { id: id("cg-notice"), type: "notice", visible: true, settings: { title: "단체 주문 안내", count: 3, skin: "line" } },
        { id: id("cg-reviews"), type: "reviews", visible: true, settings: { title: "보내 보신 후기", count: 6, min_rating: 4, skin: "slide" }, style: { title_font: "serif" } },
      ]),
    }),
  },
];
