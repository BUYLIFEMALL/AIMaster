# WP 제목 c1377c6ac 차기 배포 검수 입력 (Claude-blog, 2026-12-11 15:40)

지시: Codex-submaster msg_27f21fb181f9. 읽기 대조만 했다. 빌드·배포·운영 화면 조작·DB 쓰기는 하지 않았다.

## 1. 배포 입력 지문

| 항목 | 값 | 근거 |
|---|---|---|
| 지금 운영 WP | v1.08 `dpl_9gQLzjLn5jx2R3unTEcmkvFbdW5n` (12-10 재사용, 새 빌드 없음) | `.ai/results/GT1-BLOG-INPUT-RECONCILIATION-20261210.md` 17행 |
| 운영 입력 | `PDS/_tmp/BLOG-DEPLOY-INPUT-20261209/wp-blogger-auto/rel` (191파일 매니페스트 `ecb77bcd…8d35`) | 같은 문서 11행 |
| 차기 후보(GT1 준비) | 192파일, 2경로 변경, 매니페스트 `b3bf5d72f9c03b5e43dd0f0c241bf2b2656bca73257e89931dbe563a0042eb74`, 정적 2/2 | 같은 문서 45행. 후보 폴더는 공용 PDS에서 찾지 못함(GT1 보관) |
| 패치 | `PDS/_tmp/BLOG-WP-LOGIN-TITLE-SUBM-87/wp-login-title.patch` sha256 `43581b8ae6fd4d15f20e33b212b2211ab11dd4afb7a34dcb62322227b4817fd1` | 이 세션 계산 |
| 적용 점검 | 운영 입력 `rel`에서 `git apply --check` 2/2 통과(파일 변경 없음) | 15:40 실행 |

## 2. 변경 범위 (2경로, +21/−1)

| 경로 | 운영 입력 blob | 후보 blob |
|---|---|---|
| `wp-blogger-auto/src/app/(auth)/layout.tsx` | `2f6f80096` (= e41714e18) | `5832509da` (= HEAD) |
| `wp-blogger-auto/tests/auth-title-wrap.test.mjs` | 없음 | `814e63962` |

내용: 제목 h1 클래스 `text-3xl` → `break-keep text-2xl sm:text-3xl`. 제목 글자는 그대로. 다른 파일은 바꾸지 않는다.

## 3. 섞이면 안 되는 커밋 (HEAD 통째 빌드 금지)

운영 입력과 대조한 결과(`git hash-object --path`):

| 커밋 | 운영 입력 | 차기 후보에 |
|---|---|---|
| `d2a742fb0` safeFetch 동기화 | 수정본 포함 | 이미 있음 |
| `7d2204423` version.ts v1.08 | 수정본 포함 | 이미 있음 |
| `c7474bcd3` 발행 확인 창(claude-blog) | 수정 전 | **넣지 않음**(별도 승인 필요) |
| `7b1729409` 학생 배포 키트 스위치(BUYLIFE, role: video, 24파일, 미배포) | 수정 전 | **넣지 않음**. `/login`·`/signup` 화면도 바꾸므로 섞이면 검수 기대값이 달라짐 |

→ 차기 WP는 운영 입력 + 위 패치 2경로만으로 만든다. HEAD 작업본으로 빌드하면 위 두 미배포 커밋이 함께 나간다.

## 4. 되돌리기

- 되돌릴 배포 ID: `dpl_9gQLzjLn5jx2R3unTEcmkvFbdW5n` (지금 운영 v1.08)
- 조건: 아래 기대값 중 하나라도 실패하거나 로그인·고지 경로가 200이 아니면 위 ID로 되돌림.

## 5. `/login`·`/signup` 검수 기대값 (점검표 33·37·39)

| 번호 | 확인 | 기대값 |
|---|---|---|
| 1 | HTML 읽기 | 제목 h1 클래스에 `break-keep`·`text-2xl`·`sm:text-3xl` 있고 맨 `text-3xl` 없음, 글자 「AI 워드프레스·구글블로그 자동화」 |
| 2 | Chromium 375·390px | 단어 단위 1~2줄(「AI 워드프레스·구글블로그 / 자동화」), 「화」 한 글자만 둘째 줄 없음, 가로 넘침 0 |
| 3 | 1280px | 30px(text-3xl) 한 줄, 예전 화면과 같음 |
| 4 | iOS Safari 375·390px(37) | 2번과 같음. 실기기 연결(요청 560081cb) 뒤 — 이 Sub PC(Windows)에는 기기 없음 |
| 5 | 판 표시 | v1.08 그대로(`version.ts` 바꾸지 않음) |

로그인 계정이 필요한 화면 확인은 하지 않는다. 두 경로 모두 로그인 전 화면이다.

## 6. 카카오는 재배포 후보에서 분리

카카오 v1.33 `dpl_9h7uvYqeoa6HWVDWPGfa1NDT2A3P`에 제목 수정 `477f81d24`가 이미 들어 있다. Chromium 375·390·1280 PASS(Codex-subtest). 남은 것은 iOS 실기기(38)뿐이므로 재배포는 필요 없다.

## 7. 함께 판단할 후보: 발행 확인 창 `c7474bcd3` (15:50 추가, 승인 전 — 넣을지 별도 결정)

| 항목 | 값 |
|---|---|
| 내용 | 발행 확인 창에 「보낼 곳」과 WP 카테고리 이름을 더 보여 줌. 첫 줄 문구·보내는 값은 그대로 |
| 범위 | 3경로 +93/−1: `src/components/draft/PublishPanel.tsx`(수정), `src/lib/publishConfirm.ts`(신규), `tests/publish-confirm.test.mjs`(신규). 제목 패치와 겹치는 파일 없음 |
| 패치 | `PDS/_tmp/BLOG-WP-PUBLISH-CONFIRM/wp-publish-confirm.patch` sha256 `de6c114b4e37634877d99e13a0ac007c866585ecb44b220cb71e84dc00ba81f8` (12-09 기록과 같음) |
| HEAD와 | 세 파일 blob이 커밋 때와 같음(`70fce7cd9`·`325e738c9`·`e3aef5723`), 뒤 커밋이 건드리지 않음 |
| 적용 점검 | 운영 입력 `rel`에서 `git apply --check` 3/3 통과(무변경) |
| 시험·검수 | 새 시험 9/9, 앱 108/108, tsc 0 / QA-SUBM-20261209-84 PASS |
| 배포 기록 | 12-09 9앱 고정 입력에서 「검수 전」으로 뺐고, 그 뒤 어느 배포 목록에도 없음 |
| 화면 검수 한계 | 확인 창은 로그인한 뒤 「발행」을 눌러야 열린다. 운영에서는 발행을 누르지 않으므로 시험 사이트나 주인님 확인(취소로 닫기)이 필요 |

함께 넣으면 차기 WP는 5경로 변경이다. 되돌리기 ID는 같다.

### 7-1. 결정과 화면 근거 연결 (15:55, Codex-submaster msg_9408b3a4790a)

- 결정: 차기 WP는 제목 2경로만. 발행 확인 창 3경로는 별도 후보로 유지. 단위·타입 검사 근거 수락.
- 창·표시·취소 동작의 기존 근거: [QA-SUBM-20261209-84](../QA-SUBM-20261209-84/RESULT.md) 8행 — 실제 `PublishPanel`을 로컬 모의 응답으로 열어 취소 시 POST 0, 확인 시 선택 번호·초안 모드 유지 POST 1회, 구글 블로그 취소 추가 요청 0, Chrome 확인창 보조 3/3. 외부 요청 차단, 실제 발행 없음.
- 아직 없는 것: 로그인한 실제 환경에서 기본 확인 창이 긴 카테고리 이름을 얼마나 보여 주는지(같은 문서 7행). 승인된 WP 시험 사이트 연결이 아직 없어(주인님 「WP 연결 시험」 대기) 이 세션이 할 수 있는 확인은 없다. 연결되면 Codex-subtest가 발행 → 창 표시 → 취소만 확인한다.
