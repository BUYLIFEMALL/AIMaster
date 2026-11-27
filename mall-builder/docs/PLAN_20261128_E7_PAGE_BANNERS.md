# E7 화면별 맨 위 배너 1차 — 플랜·구현 기록 (2026-11-28)

- 담당: Claude-macb2bfront `[역할: mall-design-builder]` CC-B2B-FRONT-01 (맥미니)
- 근거: Master 배정 `B2B-FRONT-E7-BANNER-READONLY`(`msg_d439e2163b15`) 읽기 대조 결과 `msg_9507631fcc54` → 주인님 「추천대로 진행해」(2026-11-28)
- 상태: 구현·로컬 시험 완료, **미배포 대기**(다음 함께 배포 묶음). 실화면 `NOT_RUN`(Lab 필요)

## 1. 결정(추천안 그대로)
| 항목 | 결정 |
|---|---|
| 대상 화면 | 장바구니 `cart` · 검색 결과 `search` · 공지사항 `notices`(목록) · 자주 묻는 질문 `faq` · 마이페이지 `my` · 리셀러 진열 `reseller`(`r/[code]`) |
| 넣지 않는 화면 | 주문서·결제·교환 결제(결제 흐름), 약관·개인정보(법정 화면) |
| 그림 | 기존 배너 형식 `Banner{image, link}` 한 장(PC·휴대폰 같은 그림, 폭 100%) |
| 저장 | DB 0080 `mall_builder_design` kind `list` 문서의 새 키 `page_banners` — **DB 변경 0**(0080 종류 제약 그대로) |
| 사진 30일 정리 | 0073 `design_refs`가 디자인 표 draft·published 전체 문자열을 읽으므로 새 키 그림도 「쓰는 사진」(확인) |
| 기획전 전용 페이지 | 이번에 만들지 않음 |

## 2. 바뀐 파일
| 파일 | 내용 |
|---|---|
| `src/lib/builder/pages.ts` | `PAGE_BANNER_KEYS`·`PAGE_BANNER_LABEL`·`PageBanners`, `ListDesign.page_banners`, `validateList`(화면 이름 붙은 오류), `readList`(틀린 화면만 건너뜀), `pageBannerFor()` |
| 새 `src/app/s/[store]/(shop)/page-banner.tsx` | 게시본만 읽어 한 장 그림. 그림 없으면 `null`(빈 칸 0). 외부 링크는 새 창·`noopener` |
| `(shop)/{cart,search,notices,faq,my,r/[code]}/page.tsx` | `<main>` 바로 안 맨 위에 `<PageBanner … />` 한 줄 + 불러오기 한 줄 |
| `admin/design/design-editor.tsx` | 목록 칸에 「화면별 맨 위 배너」 묶음(화면마다 그림·링크, 기존 `bannerFields` 재사용, 권장 2200×300~500px) |
| 새 `tests/page-banners.test.mjs` | 10개: 키 목록, 옛 저장본 그대로, 빈 화면 키 없음, 모르는 키 버림, 잘못된 링크·그림 거절, 읽기 건너뛰기, 왕복, 6개 화면 연결, 결제·약관 화면 없음, 컴포넌트 null |

## 3. 검수
- 맥미니: `node --test tests/page-banners.test.mjs tests/pages.test.mjs` 15/15, 전체 `tests/*.test.mjs` 681/681, `tsc --noEmit` 오류 0.
- 남은 것(Lab 필요): 편집기에서 화면별 그림 저장·게시 → 6개 화면 375/1280px 표시, 767px 이하 넘침 0, 링크 키보드 포커스, 게시 전 초안 비노출.

## 4. 알려진 한계·다음 후보
- ~~비회원 장바구니·공지 상세 미적용~~ → 2026-11-28 마무리: `cart/guest-cart.tsx`(cart 키)·`notices/[id]/page.tsx`(notices 키)에도 한 줄씩. 시험 8개 화면 연결로 확장. CX-QA-01 1차 독립 검수 통과 `msg_255c4e291c6d`(모의 20/20).
- ~~주문 목록·문의·견적 2차~~ → 2026-11-28 완료: 새 키 `orders`(주문 내역)·`inquiries`(1:1 문의, 회원 본문만·로그인 안내 화면 제외)·`quotes`(견적 요청 목록). 편집기는 키 목록을 그대로 따라 칸 3개가 자동 추가. 시험 11개 화면 연결. 결제 화면 `orders/[id]/pay`는 여전히 제외.
- ~~빠른 주문~~ → 2026-11-28 완료(주인님 지시): 새 키 `quick_order`, `quick-order/page.tsx` 맨 위(이 화면은 `<main>` 대신 `div` 틀). 시험 12개 화면 연결.
- PC/휴대폰 그림 분리(`mobile_image`)는 필요하면 2차.
