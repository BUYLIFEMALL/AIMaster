# B2B-DESIGN-E14-ASSET-PLAN — B2B몰 E14 상품·등급·평점 아이콘 및 쿠폰 이미지 시안 명세서

- **작업 ID**: `B2B-DESIGN-E14-ASSET-PLAN`
- **작성자**: `agy-design` (`AG-UI-01`, GT1_Mega `term_edf183ae-321a-458b-9089-1e3df5912433`)
- **작성일**: 2026-11-30
- **대상**: `mall-builder` 디자인 빌더 E14 (상품 아이콘 · 회원 등급 아이콘 · 상품 평점 아이콘 · 쿠폰 이미지 디자인)
- **범위 경계**: 디자인 시안·SVG 코드·토큰·데이터 구조 명세 및 독립 HTML 시각 프리뷰 납품 (**`mall-builder` 제품 코드·DB 수정 0**, 프런트 연결은 B2B 프런트 담당 별도 진행)
- **시각 프리뷰**: `.ai/results/B2B-DESIGN-E14-ASSET-PREVIEW.html` (외부 CDN 0, 라이트/다크·테마 포인트색·375px 모바일 폭 전환 내장)
- **근거**: `mall-builder/docs/analysis/PROSELL_DESIGN_EDITOR_20261114.md` §1·§6, `mall-builder/src/lib/theme.ts` (`ShopTheme` CSS 변수 체계)

---

## 1. 공통 디자인 원칙 및 테마 연동 규칙

1. **기존 `theme.ts` CSS 변수 100% 호환**
   - `mall-builder`의 `ShopTheme`(`primary`, `bg`, `radius`, `button`, `mode: "light" | "dark"`) 변수를 그대로 상속한다.
   - 포인트색 연동형 아이콘·쿠폰은 `--color-blue-50..950`(600이 포인트색)을 참조하여, 몰 테마를 바꾸면 별도 이미지 재업로드 없이 자동으로 색이 맞춰진다.
2. **WCAG AA 대비 및 다크 모드 준수**
   - 일반 텍스트/배지 글자 대비 **4.5:1 이상**, 대형 숫자/아이콘 그래픽 대비 **3:1 이상**을 유지한다.
   - 다크 모드(`mode: "dark"`)에서 흰 바탕(`bg-white`) 하드코딩을 금지하고, 서피스(`#121824` / `#1e293b`)와 명도 보정 텍스트(`#f8fafc` / `#cbd5e1`)를 사용한다.
3. **모바일 375px 및 터치 영역(44px)**
   - 상품 카드 배지는 375px 2열 그리드(카드 폭 ~166px)에서 넘치지 않도록 **최대 2~3개 노출 + `+N` 요약** 또는 1행 `flex-wrap`으로 제한한다.
   - 쿠폰 다운로드·적용 버튼 등 상호작용 요소는 최소 `min-h-11 min-w-11` (**44×44px**) 터치 영역을 보장한다.
4. **보안·성능 원칙 (프런트 연결 시)**
   - 내장 프리셋은 정적 인라인 SVG 컴포넌트(`viewBox` 고정, `<script>`·외부 참조 0)로 제공해 네트워크 요청과 깜빡임(CLS)을 0으로 유지한다.
   - 사용자 커스텀 이미지 업로드(선택 기능)는 기존 안전 저장소 업로드 경로(PNG/WebP/JPG, SVG 직접 업로드 금지)만 허용한다.

---

## 2. 상품 아이콘 배지 세트 (Product Badges — 8종 × 3시안)

### 2-1. 기본 프리셋 8종 정의
| 키 | 기본 라벨 | 의미 | 기본 강조색 (Light) | 다크 보정 (Dark) |
|---|---|---|---|---|
| `new` | `NEW` | 신상품 | `#2563eb` (또는 `var(--color-blue-600)`) | `#60a5fa` / 배경 `#1e3a5f` |
| `best` | `BEST` | 베스트셀러 | `#dc2626` | `#f87171` / 배경 `#451a1a` |
| `hot` | `HOT` | 인기 급상승 | `#ea580c` | `#fb923c` / 배경 `#431407` |
| `sale` | `SALE` | 할인 중 | `#e11d48` | `#fb7185` / 배경 `#4c0519` |
| `free_ship` | `무료배송` | 무료배송 상품 | `#059669` | `#34d399` / 배경 `#064e3b` |
| `only` | `단독` | 몰 단독 상품 | `#7c3aed` | `#a78bfa` / 배경 `#2e1065` |
| `md_pick` | `MD추천` | 운영자 추천 | `#0f172a` | `#f8fafc` / 배경 `#334155` |
| `sold_out` | `품절` | 재고 소진 | `#475569` | `#cbd5e1` / 배경 `#1e293b` |

### 2-2. 3가지 디자인 스타일 시안 비교
| 시안 | 이름 | 시각 특징 | 추천 업종 / 템플릿 | 권장 크기 (PC / 375px) |
|---|---|---|---|---|
| **시안 A (추천)** | **네오 모던 필 (Neo Pill)** | `rounded-full` 알약형 + 미세 보더 + 12px 미니 심볼 + Bold 11px | 106 기본 네오 모던, 종합몰, 패션·잡화 | `h-5 px-2 text-[11px]` / `h-[18px] px-1.5 text-[10px]` |
| **시안 B** | **미니멀 각진 태그 (Sharp Tag)** | 몰 `radius` 연동(`none`~`sm`) + 고대비 단색 채움 + 자간 `tracking-wider` | 럭셔리 부티크, 다크 테마, 가전·B2B 도매 | `h-5 px-1.5 text-[10px]` / `h-[18px] px-1 text-[10px]` |
| **시안 C** | **소프트 파스텔 칩 (Soft Chip)** | 50~100 연배경 + 700~800 진한 글자(대비 5.5:1+) + 1px 연테두리 | 클린 웰니스, 식품·뷰티, 리빙 | `h-[22px] px-2 text-[11px]` / `h-5 px-1.5 text-[10px]` |

- **노출 위치 규칙**: 상품 썸네일 좌상단 오버레이(시안 B·최대 2개) 또는 상품명 바로 위 인라인 행(시안 A/C·최대 3개, 375px 2열에서는 2개+`+N`).

---

## 3. 회원 등급 아이콘 세트 (Member Grade Badges — 5단계)

관리자가 등급명을 자유롭게 바꿔도(예: `도매 1단계`, `실버 파트너`) 심볼과 색상 계층이 유지되도록 **아이콘(16×16 SVG) + 텍스트 배지** 조합으로 설계한다.

| 단계 | 기본 등급명 | 심볼 모티프 | 라이트 배지 (배경 / 글자 / 테두리) | 다크 배지 (배경 / 글자 / 테두리) |
|---|---|---|---|---|
| `1` | `일반` (BASIC) | 원형 배지(도트) | `#f1f5f9` / `#334155` / `#cbd5e1` | `#1e293b` / `#e2e8f0` / `#475569` |
| `2` | `실버` (SILVER) | 방패(Shield) | `#f1f5f9` / `#475569` / `#94a3b8` | `#1e293b` / `#cbd5e1` / `#64748b` |
| `3` | `골드` (GOLD) | 별 훈장(Medal) | `#fef3c7` / `#92400e` / `#f59e0b` | `#451a03` / `#fcd34d` / `#b45309` |
| `4` | `VIP` | 왕관(Crown) | `#ede9fe` / `#5b21b6` / `#8b5cf6` | `#2e1065` / `#c4b5fd` / `#7c3aed` |
| `5` | `VVIP` | 다이아몬드(Gem) | `#0f172a` / `#fde047` / `#ca8a04` | `#1e1b4b` / `#fde047` / `#eab308` |

### 3-1. 인라인 SVG 심볼 명세 (`viewBox="0 0 16 16"`, `aria-hidden="true"`)
- **일반 (Dot Ring)**: `<circle cx="8" cy="8" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="8" cy="8" r="2" fill="currentColor"/>`
- **실버 (Shield)**: `<path d="M8 1.5L13 3.5V7.8C13 11 10.9 13.6 8 14.5C5.1 13.6 3 11 3 7.8V3.5L8 1.5Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>`
- **골드 (Star Medal)**: `<path d="M8 1.6L9.9 5.5L14.2 6.1L11.1 9.1L11.8 13.4L8 11.4L4.2 13.4L4.9 9.1L1.8 6.1L6.1 5.5L8 1.6Z" fill="currentColor"/>`
- **VIP (Crown)**: `<path d="M2 11.5L3.2 4.8L6.2 7.5L8 3.5L9.8 7.5L12.8 4.8L14 11.5H2ZM2.5 13H13.5V14.2H2.5V13Z" fill="currentColor"/>`
- **VVIP (Diamond)**: `<path d="M4.5 2.5H11.5L14.5 6.5L8 14L1.5 6.5L4.5 2.5Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M1.8 6.5H14.2M5.5 6.5L8 14L10.5 6.5L8 2.5L5.5 6.5Z" fill="none" stroke="currentColor" stroke-width="1.1"/>`

---

## 4. 상품 평점 아이콘 세트 (Product Rating — 3스타일 + 0.5 반별)

### 4-1. 3가지 스타일 시안
| 스타일 | 키 | 채움색 (Light / Dark) | 빈 별색 (Light / Dark) | 특징 |
|---|---|---|---|---|
| **스타일 1 (추천)** | `amber` | `#f59e0b` / `#fbbf24` | `#e2e8f0` / `#334155` | 직관적 앰버 골드 별, 어떤 테마에서도 즉시 인지 |
| **스타일 2** | `brand` | `var(--color-blue-600)` / `var(--color-blue-400)` | `#e2e8f0` / `#334155` | 몰 포인트색과 완벽 통일 |
| **스타일 3** | `mono` | `#0f172a` / `#f8fafc` | `#cbd5e1` / `#475569` | 미니멀·럭셔리 부티크 몰 전용 |

### 4-2. 정밀 0.5 반별 SVG 규칙 (`viewBox="0 0 20 20"`)
- 반별(`half`)은 고유 `clipPath` ID 대신 **좌/우 분리 패스 2개**로 그려 같은 페이지에 상품 카드가 40개 나와도 SVG ID 충돌이 발생하지 않는다.
  - 채움 별: `M10 1.8l2.47 5.01 5.53.8-4 3.9.94 5.51L10 14.42l-4.94 2.6.94-5.51-4-3.9 5.53-.8L10 1.8z`
  - 좌측 반별: `M10 1.8v12.62l-4.94 2.6.94-5.51-4-3.9 5.53-.8L10 1.8z`
- **접근성(a11y)**:
  - 래퍼에 `role="img" aria-label="평점 4.5점 (5점 만점, 후기 128건)"` 부여
  - 개별 별 SVG는 `aria-hidden="true"`, 숫자 `4.5` 및 `(128)`은 `tabular-nums` 적용

---

## 5. 쿠폰 카드 이미지·컴포넌트 시안 (Coupon Designs — 3대 시안 × 3상태)

프로셀 분석(`PROSELL_DESIGN_EDITOR_20261114.md` §1)의 쿠폰 설정 항목을 모두 수용하되, 우리 디자인 빌더 테마와 375px 모바일 환경에 최적화했다.

### 5-1. 필수 표시 슬롯 (ON/OFF 토글 지원)
1. **카테고리/대상 뱃지** (예: `전체 상품` · `첫 구매 전용` · `VIP 전용`)
2. **할인금액 / 할인율** (예: `15% OFF` 또는 `10,000원`) — 최우선 시각 위계(`text-2xl font-black tabular-nums`)
3. **쿠폰명** (최대 2줄 `line-clamp-2`)
4. **사용 조건 & 최대 할인 한도** (예: `50,000원 이상 구매 시 · 최대 15,000원 할인`)
5. **유효기간 / D-day** (예: `~2026.12.31` · `D-3` 임박 강조)
6. **우측/하단 액션 영역 (3상태)**:
   - `available`: **쿠폰 받기** (`min-h-11`, 포인트색 강조)
   - `claimed`: **발급 완료 ✓** (중복 클릭 방지, 비활성 연배경)
   - `expired`: **기간 만료 / 소진** (`opacity-60`, 회색 처리)

### 5-2. 3대 쿠폰 시안 비교
| 시안 | 이름 | 시각 구조 | 장점 | 적합 위치 |
|---|---|---|---|---|
| **시안 1 (추천)** | **클래식 티켓 절취선형 (Ticket Notch)** | 좌측 포인트색 띠 + 상하 반원 펀칭 노치 + 점선 절취선 + 우측 받기 스텁(Stub) | 누가 봐도 0.5초 만에 "쿠폰"으로 인지, 375px에서 깔끔한 2분할 | 상품 상세 쿠폰 띠, 마이페이지 쿠폰함, 이벤트 페이지 |
| **시안 2** | **모던 그라데이션 카드형 (Gradient Card)** | 포인트색 `600→700` 그라데이션 바탕 + 미세 기하학 워터마크 + 우측 흰색 알약 버튼 | 시각적 임팩트 최강, 첫 화면 프로모션 배너와 조화 | 첫 화면 쿠폰 블록, 팝업, VIP 전용 쿠폰 |
| **시안 3** | **미니멀 보더 바우처형 (Minimal Voucher)** | 서피스 바탕 + `2px` 포인트 보더 + 좌상단 태그 + 숫자 강조 + 하단 조건 바 | 다크/라이트·럭셔리 테마 모두 이질감 0, 인쇄·장바구니 목록에 최적 | 장바구니 쿠폰 선택 모달, B2B 도매 정산 할인 |

---

## 6. 프런트·백엔드 연동용 설정 스키마 초안 (참고 동작 규칙)

B2B 프런트 담당이 `mall-builder`에 E14를 연결할 때 바로 쓸 수 있는 JSON 구조 제안(DB 새 테이블 없이 기존 몰 디자인 설정 JSON의 `assets` 필드로 확장 가능):

```ts
export type E14AssetConfig = {
  productBadges: {
    style: "neo_pill" | "sharp_tag" | "soft_chip";
    position: "overlay_tl" | "above_title";
    maxVisible: 2 | 3;
    enabledKeys: Array<"new" | "best" | "hot" | "sale" | "free_ship" | "only" | "md_pick" | "sold_out">;
  };
  gradeBadges: {
    showIcon: boolean;
    variant: "filled" | "outline";
  };
  ratingIcons: {
    style: "amber" | "brand" | "mono";
    showScoreNumber: boolean;
    showReviewCount: boolean;
  };
  couponDesign: {
    style: "ticket_notch" | "gradient_card" | "minimal_voucher";
    bgMode: "theme" | "custom_color" | "custom_image";
    customColor?: string; // #rrggbb
    customImageUrl?: string; // 안전 저장소 업로드 URL만 허용
    showCategory: boolean;
    showCondition: boolean;
    showMaxDiscount: boolean;
    showExpiry: boolean;
  };
};
```

---

## 7. 검증 및 한계

- **검증 완료**:
  - `node scripts/apply-source-notice.mjs --check mall-builder` (0번 규칙 고지 확인)
  - 독립 HTML 시안(`.ai/results/B2B-DESIGN-E14-ASSET-PREVIEW.html`)에서 라이트/다크 모드, 6종 포인트색, 1440px/375px 폭 대응 마크업·SVG 코드 검증
- **미검증 / 후속 범위**:
  - `mall-builder` 실제 제품 컴포넌트·편집기 UI·DB 저장 연결은 범위 밖(B2B 프런트·백엔드 담당과 Master 조율 후 별도 배정).
  - 주인님께 3대 시안(상품 배지 A/B/C, 평점 1/2/3, 쿠폰 1/2/3) 채택 확인 후 기본 프리셋 확정 권장.
