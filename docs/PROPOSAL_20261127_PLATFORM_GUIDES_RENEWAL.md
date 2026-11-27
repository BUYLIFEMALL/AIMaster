# 메인 사이트 공통 가이드 (`platform_guides`) 승인 자료 — 행·링크 보존형 수정 제안서 (v3)

- **작성일**: 2026-11-27
- **작성 세션**: Antigravity (`AG-UI-01`, `agy-win-design`)
- **근거**: Master 지시(`msg_50900761ab8a` — 1단계 행·링크 보존 방식 축소, `F-02a/b` 숨김 vs 대체 안내, `F-06` 하단 이동안, `F-07` 변경 전후 원문, 외부 직접 링크 영향 구분, 비공개 스냅샷·동시 편집 중단 복원 조건, `F-03~04` 동일 UUID 이전 가능성)
- **코드·DB 읽기 근거**: `app/(main)/guides/page.tsx:21` (`.eq("is_active", true)`), `app/(main)/guides/[id]/page.tsx:41` (`.eq("is_active", true)` → `notFound()`), 운영 DB `platform_guides` 컬럼(`id, category, title, content, sort_order, is_active, created_at, updated_at`)
- **상태**: 읽기 기반 승인 자료만 보강 완료 (**운영 DB 쓰기·공개 링크 전환 0**)

---

## 1. 1단계 제안 — 행·링크 보존형 안전한 범위 (`DELETE` 없음)

> **링크 영향 구분 원칙**: 아래 "앱 코드 참조 0건"은 저장소 내부 코드(`GuideLinkButton` 등) 기준입니다. 외부 북마크·메신저 공유·검색엔진 색인 등 **외부 직접 링크(`/guides/<uuid>`)의 유입 여부는 확인 불가(불확실)**하므로, 1단계에서는 행 삭제(`DELETE`)를 배제하고 **행과 UUID를 보존**하는 방식을 기본으로 합니다.

| ID | 대상 가이드 & UUID | 앱 코드 참조 | 외부 직접 링크 영향 | 1단계 보존형 조치안 |
|:---:|---|---:|---|---|
| **F-02a** | `AI 블로그 콘텐츠 제작 자동화 · 본인 AI 키와 Chrome 확장 연결`<br>`db4a10cb-36aa-4432-9b5f-880c98b0230b` | 0건 | 불확실 (직접 URL 접근 가능성) | **안 A(권장·링크 보존)**: `is_active = true` 유지 + `sort_order = 99` 하단 이동 + 본문 상단에 「이 프로그램은 백업(개발 중지)되었으며 현행 `네이버 블로그 에이전트`·`블로그 포스팅 자동화` 앱 내 `/guide`를 이용해 주세요」 대체 안내 배너 추가<br>**안 B(목록 숨김)**: `is_active = false` (목록에서 즉시 제거, 단 `/guides/<uuid>` 직접 접속 시 `page.tsx:41` 구조상 404 반환, 행·UUID는 DB 보존) |
| **F-02b** | `AI 12단 상세페이지 자동화 - 쿠팡 12단 & 스마트스토어 상세페이지 제작 완벽 가이드`<br>`3255b41b-0ddd-414b-9e45-309b7072cbef` | 0건 | 불확실 (직접 URL 접근 가능성) | **안 A(권장·링크 보존)**: `is_active = true` 유지 + `sort_order = 99` 하단 이동 + 본문 상단에 현행 `AI 상세페이지 자동화(shop-detail-page)` 안내 배너 추가<br>**안 B(목록 숨김)**: `is_active = false` (목록 제거, 직접 접속 시 404, 행·UUID DB 보존) |
| **F-06** | `프로그램 주소 변경(buylife.xyz) — 새 콜백 주소 추가·웹훅 교체·확장 재설치 방법`<br>`cffe0d83-1e7f-494c-947d-75dcfcaee01e` | 0건 | 불확실 | **하단 이동안 (행·링크 100% 보존)**: 현재 `SNS` 카테고리 `sort_order = 0`(최상단, 현행 최대값 `12`) → **`sort_order = 99`**로 변경해 카테고리 최하단으로 이동 (내용·URL 그대로 유지) |

---

## 2. `F-07` AI API 키 5건 원문 대조 및 확인된 2건의 정확한 변경 전·후

운영 DB 5건 원문을 직접 조회한 결과, `OpenAI`(`1c5c24e2`), `Google Gemini`(`f442cd37`), `Upstage`(`38d1ac20`) 3건은 구 모델명 언급이 없어 **현행 유지**합니다. 실제 변경이 필요한 2건의 정확한 변경 전·후는 아래와 같습니다.

### ① `Anthropic Claude API 키 발급받기` (`d03f65c2-efbb-421f-a041-a075562e3b7a`)
- **L75 변경 전**:
  `<span>Claude 3.5 Sonnet & Haiku 모델 활용 팁:</span>`
- **L75 변경 후**:
  `<span>Claude Sonnet & Haiku 계열 모델 활용 팁:</span>`
- **L78 변경 전**:
  `가장 똑똑하고 세련된 한국어 문체 작성을 원하시면 <strong>Claude 3.5 Sonnet</strong>을, 빠른 속도와 가성비 높은 요약/태깅을 원하시면 <strong>Claude 3 Haiku</strong> 모델을 선택하시면 좋습니다.`
- **L78 변경 후**:
  `세련된 한국어 문체와 정밀 작성을 원하시면 <strong>Claude Sonnet 계열</strong>을, 빠른 속도와 가성비 높은 요약·태깅을 원하시면 <strong>Claude Haiku 계열</strong>을 선택하시면 좋습니다(지원되는 최신 모델 목록은 각 프로그램 설정 화면에서 확인).`

### ② `Perplexity API 키 발급받기` (`1df95d8b-6a27-4de0-b1d9-8bbc218534ad`, 선택 보완)
- **L18 변경 전**:
  `지식 컷오프(환각 현상) 없이 전 세계 최신 웹 정보를 실시간 검색하고 출처 링크를 인용하여 정밀 요약해 주는 <b>Perplexity Sonar API</b> 키 발급 및 크레딧 충전 절차를 완벽하게 안내합니다.`
- **L18 변경 후**:
  `전 세계 최신 웹 정보를 실시간 검색하고 출처 링크를 인용해 요약해 주는 <b>Perplexity API (Sonar · Search API · 선택 모델)</b> 키 발급 및 크레딧 충전 절차를 안내합니다.`

---

## 3. 2단계 제안 — `F-03` · `F-04` 동일 UUID 안내 유지 이전안

`app/(main)/guides/[id]/page.tsx:41`이 `is_active = true` 행만 200으로 응답하므로, `F-03`·`F-04a`·`F-04b`는 **구 UUID 행을 삭제하거나 숨기지 않고 동일 UUID를 유지한 채 안전 이전**할 수 있습니다.

1. **동일 UUID 유지 이전 방식 (링크 깨짐 0)**:
   - 통합 기준 가이드 본문에 차이점(Drive 스코프 / Threads 댓글 웹훅 / Instagram 릴스·댓글·DM 권한)을 먼저 병합.
   - 기존 중복 UUID 행은 **`is_active = true`를 유지**하되 `sort_order = 99`로 하단 이동하고, 본문 최상단에 **「통합 가이드로 통합되었습니다 → [통합 기준 가이드 바로가기](/guides/<기준UUID>)」** 안내 박스를 추가.
   - 이 방식이면 **하위 앱 11곳의 코드 수정·배포 전에도 기존 앱 팝업 링크와 외부 북마크 모두 200 정상 응답 + 통합 문서로 자연 유도**됩니다.
2. **기존 앱 코드 참조 현황 (후속 묶음 배포 시 기준 UUID로 점진 교체)**:
   - **F-03** (`7d473e83` → 기준 `523e7401`): `markdown-studio` 3곳 (`DriveSettings.tsx:6`, `publish-drive-guide.mjs:7`, `drive-ui.mjs:90`)
   - **F-04a** (`0f5cd337` → 기준 `343996d3`): `comment-inbox/guide/page.tsx:24`, `threads-comment-reply/{guide,settings}/page.tsx` 총 3곳 *(참고: `ae85d991` 공개 글 검색 권한은 심화 가이드로 별도 유지)*
   - **F-04b** (`c3ed7fe3`·`4115e455` → 기준 `6cdae259`): `shots/settings/page.tsx:25`, `comment-inbox/guide/page.tsx:23`, `instagram-comment-reply/{dm/settings,guide,settings}/page.tsx` 총 5곳

---

## 4. 안전한 복원(Rollback) 조건 및 절차
1. **비공개 스냅샷 저장**: 적용 직전 대상 행의 `id, category, title, content, sort_order, is_active, updated_at` 전체와 적용 후 예상 `updated_at`·본문 SHA-256을 **저장소 밖 비공개 로컬 경로**(예: `%LOCALAPPDATA%/aimaster-backups/platform_guides_<YYYYMMDD_HHMM>.json`, git 추적 제외)에 저장합니다.
2. **단일 트랜잭션 + 행 수 검증**: `BEGIN; ... COMMIT;` 안에서 대상 UUID만 조건부 `UPDATE`하고 영향 행 수가 정확히 일치할 때만 커밋합니다.
3. **동시 편집 감지 시 복원 중단 (필수 가드)**: 복원 실행 전 현재 DB의 `updated_at` 및 `content` SHA-256을 적용 직후 기록값과 대조합니다. **적용 이후 다른 관리자·세션의 편집이 1건이라도 감지되면 자동 복원을 즉시 중단**하고 차이(diff)를 출력해 Master·주인님 확인을 받은 뒤 수동 판단합니다.
4. **조건 충족 시 원복**: 적용 이후 다른 편집이 없을 때만 비공개 스냅샷의 원문(`title, content, sort_order, is_active`)으로 `UPDATE ... WHERE id = $1 AND updated_at = $expected_updated_at`을 실행해 안전하게 되돌립니다.
