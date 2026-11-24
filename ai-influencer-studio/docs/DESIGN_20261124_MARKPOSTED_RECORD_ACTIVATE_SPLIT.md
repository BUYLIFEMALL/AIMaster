# 설계 — 게시 표식 기록과 버킷 활성화 분리 (2026-11-24, CC-SNS-01, Master msg_ca605a0837b0)

- 성격: **읽기·설계만**. 공용 코드·운영 SQL·marker·백필·활성화·게시·빌드·배포 0. 운영 DB는 읽기 조회만.
- 앞 문서: `PRECHECK_20261124_MARKPOSTED_INSTA_BUCKET.md`(8e8d59e85). Master 방향: 가안(공용 규칙에서 프로그램 귀속 보존 + 기록과 활성화를 명시적으로 분리), `p_program=null` 우회 사용 안 함.

## 1. 업로더 대조(코드 + 운영 읽기, 2026-11-24)
| 프로그램 | 이 버킷에 올리나 | 경로 | 책임 세션(역할 파일 기준) |
|---|---|---|---|
| `insta_auto_poster` | 예(직접 첨부·카드뉴스·상세페이지 가져오기) | `{uid}/{uuid}.{ext}`, `{uid}/sd-{hash}.{ext}` | **담당 미지정**(여러 역할이 손댄 기록만) → Master 지정 필요 |
| `emotion-writer` | **예** — `QuoteCanvas.tsx:205` `{uid}/{uuid}.jpg`로 올린 뒤 인스타 포스팅 새 글 화면으로 넘김(`instaHandoff`) | 인스타 포스팅과 **경로 모양이 같음**(경로로 구분 불가) | `ecommerce-image`(CC-ECOM-01) |
| `kakao_auto_poster` | **아니오** — 전용 버킷 `kakao-report-images`, 이 버킷 이름은 마이그레이션 주석에만, `src` 사용 0 | — | 대상 아님 |
| `ai-webtoon-studio` | 예(코드) — 운영 게시 표 `wts_insta_posts` **0건** | `{uid}/webtoon-insta/…` | `sns`(CC-SNS-01, 2026-11-23 담당 지정) |
| `four-cut-comics` | 예(코드) — 운영 `fcc_insta_posts` **0건** | `{uid}/fourcut-insta/…` | `sns`(CC-SNS-01) |
| `ai-influencer-studio` | 예 | `{uid}/influencer-insta/…`(게시 뒤 삭제 임시), `{uid}/aif-blog/{rowId}.{ext}` | `sns`(CC-SNS-01) |

## 2. 운영 성공 이력과 실제 객체(파일 58개 전부 분류)
| 분류 | 파일 | 올린 날 | 근거 표·칸 |
|---|---|---|---|
| 인스타 포스팅 게시됨(대표 사진) | 3 | 08-12~08-19 | `insta_posts` status=published, `image_url`·`cover_image_url` |
| 인스타 포스팅 게시됨(여러 장 사진) | 3 | 08-14 | `insta_post_slides.image_url`(게시된 글) |
| 인스타 포스팅 미게시(초안 등) | 11 + 22 | 08-12~10-19 | 같은 표, status ≠ published |
| 인플루언서 블로그·쓰레드 예약 | 2 | 11-24 | `aif_platform_posts.media_paths`(blogger 게시 1·threads 예약 1) |
| 어디에도 연결 안 됨 | 16 | 08-12~11-17 | 감성 글귀가 올리고 글을 저장하지 않은 것 등 추정(경로로 구분 불가) |
| 인플루언서 임시 사진 남음 | 1 | 11-19 | `influencer-insta/` — 게시 뒤 지워야 하는 임시가 남음(**인플루언서 담당 확인 거리**, 별도 기록) |
- 웹툰·네컷·인플루언서 인스타(`*_insta_posts`)는 성공 이력 0건 → 백필 대상 없음. 인스타 포스팅의 게시 사진 6개가 지금 백필 대상의 전부.

## 3. 공용 계약(가안) — 기존 버킷·일반 회원 30일 무영향
| 구성 | 하는 일 | 하지 않는 일 |
|---|---|---|
| **기록 함수**(새, 예: `member_record_posted(p_user, p_bucket, p_names, p_program, p_url, p_posted_at)`) | `member_posted_assets`에 표식 + **프로그램 귀속(`program_slug` 필수)** + 실제 게시 시각 | `storage_posting_tracked_buckets`를 절대 건드리지 않음 |
| **활성화 함수**(새, 서비스 전용·수동, 예: `storage_activate_posting_bucket(p_bucket, p_owner_program, p_reason)`) | 버킷 한 줄 등록(게이트). 이미 있으면 바꾸지 않고 알림 | 표식을 만들지 않음, 앱 코드에서 부르지 않음 |
| 기존 `member_mark_posted` | **계약 유지(v2 판정)** — 사본 호출자가 있음: `smartstore-register/src/lib/postedFiles.ts:28`·`esm-register/src/lib/postedFiles.ts:31`(상품 이미지 버킷 `SHOP_IMAGE_BUCKET`), `elevenst-register/src/lib/actions/send.ts:128`. 다른 버킷에서는 지금처럼 표식 + 첫 호출 등록 | **`insta-post-images`만** 게이트 전에는 등록하지 않음(아래 서버 측 차단) |
| 서버 측 차단(v2) | 구 RPC가 `insta-post-images`로 불려도 게이트 전이면 표식만 남기고 등록은 건너뜀 — 예: 「게이트 대상 버킷」 목록(처음엔 `insta-post-images` 한 줄)에 있으면 등록 생략 | 다른 버킷 동작 변화 0 |
| 공용 `lib/storage/markPosted.ts` | v2: 이 버킷에 한해 새 기록 함수를 쓰게 하는 방안은 구현 단계에서 메인 사이트 담당과 결정(구 RPC 차단만으로도 우회는 막힘) | 활성화 경로 없음 |
| 정리 함수 `member_storage_expired_files` | **바꾸지 않음** — 대상은 그대로 「연장·수동 아님」 회원만 | 일반 회원·관리자/시험 계정은 계속 제외 |
- 귀속 규칙: `program_slug` = **실제로 게시한 프로그램**(감성 글귀가 올리고 인스타 포스팅이 게시하면 `insta_auto_poster`). 올린 프로그램을 따로 남길지는 선택(경로로 구분 안 되는 감성 글귀 때문에 필요하면 `uploaded_by` 칸 추가 — 별도 결정).

## 4. 시각 구분
| 시각 | 어디 | 뜻 |
|---|---|---|
| 업로드 시각 | `storage.objects.created_at` | 파일이 버킷에 생긴 때. **지금 정리 나이 기준** |
| 예약 시각 | 각 게시 표 `scheduled_at` | 회원이 고른 게시 예정 시각. 표식을 남기지 않음 |
| 실제 게시 시각 | 각 게시 표 `published_at` | 플랫폼 게시 성공 시각 → 기록 함수의 `p_posted_at`(예약 글은 크론이 게시에 성공한 순간 기록) |
| 표식 시각 | `member_posted_assets.posted_at` | 같은 파일을 다시 기록해도 **가장 이른 값 유지**(지금 함수와 같게) |
- ⚠ **보관 기준 변경은 별도 결정**: 정리 나이를 업로드 시각에서 게시 시각으로 바꿀지는 이 설계에 넣지 않는다(지금은 게시 파일도 업로드 시각부터 셈 — 포스팅 기간이 길어 실제 차이는 작음).

## 5. 모의 검증표(구현 때 격리 DB로 그대로 시험)
| # | 상태 | 회원 | 기대 |
|---|---|---|---|
| 1 | 미등록 버킷, 표식 없음 | 연장 | 포스팅 기간(지금과 같음) |
| 2 | 미등록, 표식 있음 | 연장 | 포스팅 기간 |
| 3 | **기록 함수 호출 뒤** | — | 등록 버킷 0줄 그대로(활성화 안 됨) |
| 4 | 등록(게이트 뒤), 표식 있음 | 연장 | 포스팅 기간 |
| 5 | 등록, 표식 없음 | 연장 | 생성 기간 |
| 6 | 등록 전후 모두 | 일반 회원 | 중앙 목록에 안 나옴(프로그램 30일 코드 그대로) |
| 7 | 등록 전후 모두 | 관리자·시험(수동 연장) | 안 나옴 |
| 8 | 게이트 두 번째 호출(다른 프로그램) | — | 주인 프로그램 바뀌지 않음, 알림만 |
| 9 | 같은 파일 다시 기록(늦은 시각) | — | `posted_at` 처음 값 유지, 귀속 프로그램 유지 |
| 10 | `insta-post-images` 게이트 | — | 다른 버킷(`post-images` 등) 등록 상태 변화 0 |
| 11 | `program_slug` 빈 값으로 기록 | — | 거절(우회 금지) |
| 12 | 백필 전 활성화 시도 | — | 운영 절차에서 막음(최근 게시 파일 중 표식 없음 0 확인이 선행 조건) |
| 13 (v2) | 구 RPC를 **다른 버킷**(상품 이미지 등)으로 첫 호출 | — | 지금과 똑같이 표식 + 그 버킷 등록(스마트스토어·ESM·11번가 호환) |
| 14 (v2) | 구 RPC를 `insta-post-images`로 호출, **게이트 전** | — | 표식은 남고 등록 버킷 0줄 그대로(같은 버킷 게이트 우회 차단) |
| 15 (v2) | 구 RPC를 `insta-post-images`로 호출, **게이트 뒤** | — | 표식만 추가, 주인 프로그램 바뀌지 않음 |
| 16 (v2) | 활성화 함수를 승인 표시 없이 호출(사유·승인 번호 빈 값, 또는 서비스 역할 아님) | 회원·anon | 거절, 등록 0줄 |
| 17 (v2) | 활성화 직전 사전 상태 확인 | — | 등록 0줄 · 이 버킷 최근 게시 파일 중 표식 없음 0 · 정리 목록 미리 보기 결과를 기록한 뒤에만 진행, 하나라도 다르면 중단 |
| 18 (v2) | 미연결 16개·예약만 된 글의 파일 | — | 추정 백필하지 않음 → 표식 없음 그대로(게이트 뒤 연장 회원이면 생성 기간 — 지금 연장 회원 0명) |

## 6. 활성화 순서(Master 결정용)
1. 기록 함수·활성화 함수 DB 추가(운영 SQL, 주인님 확인 창) → 2. 공용 `markPosted`를 기록 전용으로 → 3. 업로더 프로그램이 게시 성공 직후 기록(동작 변화 0) → 4. 백필: 인스타 포스팅 게시 사진 6개 → 5. 미리 보기(정리 목록 읽기) → 6. 게이트 한 줄(주인님 확인 창).

## 7. Master 판정(v2, 2026-11-24 msg_0b3516f349bf)
| 항목 | 판정 |
|---|---|
| 기존 `member_mark_posted` | 계약 유지(다른 버킷 사본 호출자 있음) |
| 새 기록 전용 함수 | 먼저 `insta-post-images`에 한정 |
| 게이트 전 같은 버킷 | 구 RPC로 불려도 자동 등록 안 되게 서버 측 차단 |
| 프로그램 귀속 | 실제 게시 프로그램 |
| `uploaded_by` 칸 · 정리 나이 기준 변경 | **이번 제외** |
| 미연결 16개 · 예약/성공 이력 추정 백필 | **하지 않음**(근거 있는 게시 사진만 대상) |
| 버킷 조정 책임 | 이 작업에 한해 SNS가 `insta_auto_poster` 포함 조정, 제품 상시 담당은 별도 |
- v1 정정: §3에 「기존 함수 운영 호출 0」이라고 썼으나, 운영 표식이 0건일 뿐 코드에는 스마트스토어·ESM·11번가 사본 호출자가 있다(위 표로 고침).

## 8. 미확인
- 스마트스토어·ESM·11번가 사본이 운영에 배포됐는지(운영 표식 0·등록 버킷 0 → 아직 성공 호출 없음으로 보임, 배포 여부는 각 담당 확인).
- 게이트 대상 버킷 목록을 표로 둘지 함수 안 상수로 둘지(구현 단계 결정).
- 연결 안 된 16개 파일의 정체(감성 글귀 추정, 이번 판정으로 백필 대상 아님).
- 인플루언서 임시 사진 1개(11-19)가 남은 원인(인플루언서 담당 별도 확인).
- 활성화 함수의 「승인 표시」 형식(승인 번호 칸·사유 칸 — 구현 단계 결정). → v3에서 「활성화 RPC 없음, 승인 회차 고정 SQL」로 정리됨.

## 9. 격리 호환 검증 결과(v3, 2026-11-24, Master msg_982702049aef)
- Master 추가 판정: 대상은 상수 `insta-post-images` 하나(새 설정 표 없음), **앱의 service_role에 활성화 권한 없음**, 활성화는 **관리자 승인 회차의 별도 고정 SQL**(승인 번호 문자열로 실행되는 RPC는 만들지 않음).
- 운영 읽기로 새로 확인(2026-11-24): `storage_posting_tracked_buckets`·`member_posted_assets` 모두 anon·authenticated·service_role에 SELECT·INSERT·UPDATE·DELETE가 열려 있음. anon·authenticated는 RLS(등록 표는 정책 0, 표식 표는 본인 읽기만)에 막히지만 **service_role은 RLS를 건너뛰어 등록 표에 직접 한 줄을 넣을 수 있음 → 게이트 우회 경로**. 앱 코드에는 두 표를 함수 밖에서 직접 쓰는 곳이 없음(저장소 검색).
- 후보 파일(시험 자산, 운영 마이그레이션 아님):

  | 파일 | 내용 | SHA-256 |
  |---|---|---|
  | `tests/sql/markposted_baseline.sql` | 운영 0068 표·구 RPC 원문 + 운영 현행 정리 함수 원문 | `6666CD44C8642EB2376E33979422C29C731C9EE2B2547EC00B4A33C6C66391A3` |
  | `tests/sql/candidates/markposted_gate_candidate.sql` | 새 `member_record_posted`(대상 버킷 전용·프로그램 필수·등록 미접촉) + 구 RPC 대상 버킷 자동 등록 생략 + 등록 표 앱 역할 쓰기 권한 회수 | `7FA0389DA59EBBA8B2CDD973F0B26556F95802EF38B745AA8DAA526F424B8E1B` |
  | `tests/sql/candidates/markposted_activate_fixed.sql` | 승인 회차 고정 SQL: 미등록·기록 함수 있음·앱 역할 쓰기 불가·근거 목록(`pg_temp.mp_gate_evidence`) 전부 표식 확인 뒤 한 줄 등록(주인 `insta_auto_poster`) | `377BB1E1E324DFFBAE762C843B0FAECD783E17BC99D959C420D1962B733CE475` |

- 시험 `tests/sql/markposted_gate.test.mjs`(로컬 도커 aww-pg-test, 새 DB `qa_aif_mpgate_20261124` 생성·삭제, 고정 SHA 아니면 시작 안 함) **10/10 통과**:

  | 단계 | 확인 |
  |---|---|
  | 현행 재현 | 구 RPC 첫 호출이 대상 버킷 자동 등록 · service_role 직접 등록 가능(막아야 할 위험이 실제로 있음) |
  | 후보 적용 | 두 번 실행 안전 · 활성화 RPC 0개 |
  | 권한 | anon·authenticated·service_role 등록 표 INSERT·UPDATE·DELETE·TRUNCATE 없음(SELECT 유지) · service_role 직접 등록 `permission denied` · 회원·anon은 두 함수 실행 불가 |
  | 새 기록 | 대상 버킷만(다른 버킷 거절) · 프로그램 null·빈 값 거절 · 등록 0줄 · 게시 시각 최초값 유지 · 귀속 기록 |
  | 구 RPC | 대상 버킷 게이트 전 등록 0(표식은 남음) · 상품 버킷은 기존대로 첫 호출 등록·첫 프로그램 유지 |
  | 게이트 전 정리 | 미등록 대상 버킷은 포스팅 30일 · 일반 회원·수동 연장 제외 · 나이는 업로드 시각(게시 어제라도 업로드 40일이면 대상) |
  | 활성화 거절 | 근거 목록 없음 · 표식 없는 근거 1개 · service_role로 실행(`permission denied`) → 모두 등록 0줄 |
  | 활성화 | 조건 맞으면 한 줄 등록 · 다시 실행 `AIF_GATE_ALREADY` |
  | 게이트 뒤 정리 | 대상 버킷 미표식 → 생성 10일 · 표식 → 포스팅 30일 · 업로드 시각 기준 유지 · 일반·수동 연장 제외 |
  | 게이트 뒤 호출 | 구 RPC·새 기록 모두 주인 프로그램 불변 · 표식 귀속은 실제 게시 프로그램 · 상품 버킷 그대로 |

- 한계: 대역 위 통과(정책 함수는 qa 대역, Supabase 실제 역할 속성·PostgREST 미재현). 표식 표(`member_posted_assets`)의 service_role 직접 쓰기 권한은 이번 후보에서 회수하지 않음(게이트 우회와 무관, 별도 결정). 활성화 SQL의 주인 프로그램 이름 `insta_auto_poster`는 가안.
