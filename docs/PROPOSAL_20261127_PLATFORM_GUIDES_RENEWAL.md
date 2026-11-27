# 메인 사이트 공통 가이드 (`platform_guides`) 중복 통합·정리 승인 자료 (수정 제안서 v2)

- **작성일**: 2026-11-27
- **작성 세션**: Antigravity (`AG-UI-01`, `agy-win-design`)
- **근거**: Master 지시(`msg_625a0c0b5d49` — `F-02a/b`, `F-03~04`, `F-06`의 기존 코드 참조·대체 링크·되돌리기 안 대조 및 `F-07` 원문 근거 확인)
- **주의**: 본 문서는 **읽기 전용 대조 기반 승인 자료**이며, 운영 DB 변경 및 공개 링크 전환은 주인님·Master 승인 전 일체 실행하지 않았습니다.

---

## 1. 항목별 코드 참조 · 대체 링크 · 조치 상세표 (`F-02` ~ `F-06`)

| ID | 구분 | 대상 가이드 제목 & UUID | 전사 앱 코드 참조 | 대체 링크 (통합 기준 UUID) | 권장 조치 |
|:---:|---|---|---|---:|---|
| **F-02a** | 백업 잔재 | `AI 블로그 콘텐츠 제작 자동화 · 본인 AI 키와 Chrome 확장 연결`<br>`db4a10cb-36aa-4432-9b5f-880c98b0230b` | **0건** (스크립트 3건만) | 불필요 (현행 `naver-blog-agent`·`ai-auto-blog` 앱 내 `/guide`) | **안전 삭제/비공개** (깨지는 링크 0) |
| **F-02b** | 백업 잔재 | `AI 12단 상세페이지 자동화 - 쿠팡 12단 & 스마트스토어 상세페이지 제작 완벽 가이드`<br>`3255b41b-0ddd-414b-9e45-309b7072cbef` | **0건** (스크립트 3건만) | 불필요 (현행 `shop-detail-page` 앱 내 `/guide`) | **안전 삭제/비공개** (깨지는 링크 0) |
| **F-06** | 이전 공지 | `프로그램 주소 변경(buylife.xyz) — 새 콜백 주소 추가·웹훅 교체·확장 재설치 방법`<br>`cffe0d83-1e7f-494c-947d-75dcfcaee01e` | **0건** (스크립트 3건만) | 불필요 | **비공개 또는 카테고리 최하단 이동** (깨지는 링크 0) |
| **F-03** | 중복 통합 (구글) | `Google Drive 연동용 OAuth 클라이언트 만들기`<br>`7d473e83-e9ce-4f68-ab52-92015a98148e` | **3건** (`markdown-studio/src/components/workspace/DriveSettings.tsx:6`, `markdown-studio/scripts/publish-drive-guide.mjs:7`, `markdown-studio/tests/drive-ui.mjs:90`) | `523e7401-7393-44f5-ba45-dd437e10fa2d` (`내 구글 앱(OAuth 클라이언트) 만들기 — 공용`, 앱 11곳 참조) | ① 공용 가이드에 Drive 특이사항 병합 → ② `markdown-studio` 3곳 UUID 교체 및 배포 → ③ 구 가이드 정리 |
| **F-04a** | 중복 통합 (Threads) | `쓰레드 댓글자동화 - 메타 앱 만들기`<br>`0f5cd337-1231-48c0-a9a1-63297686a97e` | **3건** (`comment-inbox/app/(dashboard)/guide/page.tsx:24`, `threads-comment-reply/app/(dashboard)/guide/page.tsx:46`, `threads-comment-reply/app/(dashboard)/settings/page.tsx:39`) | `343996d3-8c77-455d-9bd4-54bcd47a34cd` (`쓰레드(Threads) 계정 연동하기`, 앱 5곳 참조) | ① 기준 가이드에 댓글 웹훅·콜백 차이 섹션 병합 → ② 3곳 UUID 교체 후 정리 *(참고: `ae85d991` 공개 글 검색 권한은 심화 가이드로 별도 유지 권장, 참조 1건)* |
| **F-04b** | 중복 통합 (Instagram) | ① `숏츠 자동포스팅 - 인스타그램 릴스 연동`<br>`c3ed7fe3-00d8-466b-b4ce-9c115accb273`<br>② `인스타그램 계정 연동하기 (댓글·DM 자동화)`<br>`4115e455-1585-4304-89b4-d29859fd7a5a` | ① **1건** (`shots/src/app/(dashboard)/settings/page.tsx:25`)<br>② **4건** (`comment-inbox/app/(dashboard)/guide/page.tsx:23`, `instagram-comment-reply/app/(dashboard)/{dm/settings,guide,settings}/page.tsx`) | `6cdae259-b9d2-45ae-9c21-e5f498f78956` (`인스타그램 계정 연동하기 (자동포스팅)`, 앱 5곳 참조) | ① 기준 가이드에 릴스·댓글/DM 권한 차이 섹션 병합 → ② 5곳 UUID 교체 후 정리 |

> **안전 순서 원칙**: `F-02a`, `F-02b`, `F-06`은 앱 코드 참조가 **0건**이므로 승인 즉시 DB 정리가 가능합니다. 반면 `F-03`, `F-04a`, `F-04b`는 하위 앱 코드의 UUID 참조 교체(배포 포함)가 완료된 뒤에 구 행을 삭제해야 링크 깨짐이 발생하지 않습니다.

---

## 2. `F-07` AI API 키 5건 원문 대조 근거표 (추측 배제 · 운영 DB 직접 조회)

| 가이드 제목 & UUID | 원문 내 모델명 언급 | 원문 내 공식 콘솔 URL | 대조 판정 및 조치 |
|---|---|---|---|
| `OpenAI API 키 발급받기` (`1c5c24e2-…`) | 없음 | `https://platform.openai.com` | **🟢 현행 유지** (구 모델명 없음) |
| `Google Gemini API 키 발급받기` (`f442cd37-…`) | 없음 | `https://aistudio.google.com/app/apikey` | **🟢 현행 유지** (구 모델명 없음) |
| `Anthropic Claude API 키 발급받기` (`d03f65c2-…`) | **`Claude 3.5`**, **`Claude 3`** | `https://console.anthropic.com` | **🟠 구 모델명 제거 권장** ("Anthropic Claude 최신 모델, 지원 목록은 각 프로그램 화면 확인"으로 정리) |
| `Perplexity API 키 발급받기` (`1df95d8b-…`) | `Sonar` | `https://www.perplexity.ai/settings/api` | **🟡 선택 보완** (최근 추가된 Search API · 선택 모델 설정 안내 1~2줄 보강 선택) |
| `Upstage(업스테이지) API 키 발급받기` (`38d1ac20-…`) | `Solar-Pro`, `Solar-Mini` | `https://console.upstage.ai/api-keys` | **🟢 현행 유지** (`ai-doc-chatbot` 현행 공식 모델 계열 일치) |

---

## 3. 되돌리기 안 (Rollback 절차)
1. **사전 스냅샷 백업 (필수)**: 운영 DB 변경 직전 대상 `platform_guides` 행 전체(`id, category, title, content, sort_order, created_at, updated_at`)를 `docs/backups/platform_guides_backup_YYYYMMDD.json` (또는 로컬 비공개 백업 경로)에 원문 그대로 저장하고 행 수·SHA-256을 기록합니다.
2. **단일 트랜잭션 적용**: `BEGIN; ... COMMIT;` 안에서 대상 UUID만 정확히 `UPDATE` / `DELETE`하고 영향 행 수를 확인합니다.
3. **즉시 복원 방법**: 문제 발견 시 백업 JSON에서 대상 행을 `INSERT INTO platform_guides (id, category, title, content, sort_order, created_at, updated_at) VALUES (...) ON CONFLICT (id) DO UPDATE SET ...`으로 원복하면 기존 UUID 링크까지 100% 원상태로 복구됩니다.
4. **앱 코드 UUID 교체 복구**: `F-03`/`F-04`의 하위 앱 `guideId` 교체는 앱별 독립 커밋으로 남기므로, 필요 시 `git revert` 1회로 즉시 이전 UUID로 되돌릴 수 있습니다.

---

## 4. 승인 요청 요약 (Master → 주인님 취합용)
1. **1단계 즉시 정리 가능 (코드 참조 0건)**: `F-02a`·`F-02b`(백업 잔재 2건) 삭제/비공개, `F-06`(도메인 이전 공지) 비공개 또는 하단 이동, `F-07` 중 `Anthropic Claude` 구 모델명(`Claude 3.5`/`Claude 3`) 1건 문구 정리.
2. **2단계 코드 UUID 교체 후 통합 (코드 참조 11곳)**: `F-03`(구글 OAuth, `markdown-studio` 3곳), `F-04a`(Threads, 3곳), `F-04b`(Instagram, 5곳) 통합 승인 여부.
