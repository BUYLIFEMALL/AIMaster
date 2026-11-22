# RE-RELEASE-VERSION-READBACK — 부동산 4개 프로그램 운영 버전·확장 파일 읽기 대조

- CAT realty · ROLE CC-REALTY-01 · WORKSPACE D:\AIMaster · 2026-11-22
- 착수 알림: Master `msg_eb40e5f45773`(지시 없음 → 마스터 플랜 부동산 줄 740·741·879~881의 무비용 후보)
- 허용 경로: 이 파일 하나
- 운영 DB(ref esgxyikcnnvmlhygjkth) GET만 · 쓰기 0 · AI 0 · 공공 API 0 · 빌드/배포 0 · 비용 없음
- 브라우저: ego lite 작업 공간 2개(차례로 열고 `finish({keep:[]})`로 닫음), 버튼 조작 0

## 왜 했나
마스터 플랜 부동산 줄에 매물 알림 v1.46, 고객관리 v1.10/v1.11로 옛 버전이 남아 있고, 상가는 「관리자 프로그램 화면 확인 미확인」이었다. 코드·DB·운영 화면·확장 ZIP이 실제로 같은 버전인지 읽기만으로 대조했다.

## 결과
| 프로그램 | 코드 `APP_VERSION` | DB `programs.version` | DB 확장 버전 | 운영 ZIP `version_name` | 로그인 뒤 메뉴 표시 | 판정 |
|---|---|---|---|---|---|---|
| real-estate-sales | v1.62 | v1.62 | 없음(확장 없음) | — | v1.62 | PASS |
| realty-listing-alert | v1.47 | v1.47 | v1.47 | v1.47 | v1.47 | PASS |
| realty-client-desk | v1.13 | v1.13 | 없음(확장 없음) | — | v1.13 | PASS |
| commercial-land-trade-alert | v1.35 | v1.35 | v1.35 | v1.35 | 시험 계정 접근 불가(아래) | PASS(DB·ZIP) / 화면 NOT_RUN |

- `node scripts/check-extension-release.mjs realty-listing-alert commercial-land-trade-alert` → 2개 중 실패 0, 경고 0.
- 운영 ZIP과 저장소 ZIP은 크기는 같고 해시만 다르다(76,717 / 55,166바이트). 풀어서 비교하면 파일 수(24 / 19)와 내용이 모두 같고, 저장소 `extension/` 폴더와도 같다 → 해시 차이는 배포 때 다시 압축한 시각 차이뿐.
- 매물 알림 화면의 「설치됨 · 현재 v1.46 → 최신 v1.47로 업데이트 필요」는 시험 브라우저(ego lite)에 설치된 확장이 v1.46이라 나온 정상 안내다(새 버전 알림 기능이 실제로 동작함을 확인).

## 발견 — 시험 계정의 상가 이용기간 만료
- ego lite 로그인 계정(시험 계정, 관리자 아님)으로 상가 `/dashboard`를 열면 메인 사이트 프로그램 소개(프리미엄 결제 안내)로 넘어간다.
- 원인(읽기 확인): 시험 계정 `user_program_access` 만료일 — 상가 **2026-11-14 만료**, 매물 알림 무기한, 고객관리 2027-11-03. 세 프로그램 모두 구독 0건, 세 프로그램 모두 `premium` 배지.
- 영향: 상가의 실화면 검수(관리자 화면 확인·부분 조회 결과 보존 실화면 등)를 시험 계정으로 할 수 없다. 코드 결함 아님(권한 판정은 설계대로).
- 필요한 결정(주인님): 시험 계정 상가 이용기간 연장(기본 14일 규칙, 운영 DB 쓰기라 승인 필요) 또는 상가 실화면 검수는 관리자 계정으로만 진행.

## 마스터 플랜 갱신 요청(Master 문서라 직접 고치지 않음)
- 739·879행 매물 알림 v1.46 → v1.47, 741·881행 고객관리 v1.10/v1.11 → v1.13(운영 DB·화면 v1.13 확인).

## 사용 명령
- `node scripts/check-extension-release.mjs realty-listing-alert commercial-land-trade-alert`
- PostgREST GET: `programs`(slug·version·extension_*·badges), 시험 계정 `subscriptions`·`user_program_access`(만료일만)
- `curl` 운영 ZIP 내려받기 → `unzip` → `diff -rq`(scratchpad)
- ego lite 읽기 스크립트(scratchpad `ver-read.mjs`, `ver-read2.mjs`)

## 후속 — 시험 계정 상가 이용기간 14일 연장(2026-11-22, 주인님 채팅 승인)
- 주인님 선택: 「이용기간 14일 연장」(운영 DB 쓰기 승인, 관리자 테스트 기본 14일 규칙).
- 대상: 운영 DB `esgxyikcnnvmlhygjkth` `user_program_access` 1줄(시험 계정 × `commercial-land-trade-alert`). 바꾼 칸은 `expires_at` 하나.
- 바꾸기 전 2026-11-14 02:21 UTC → 바꾼 뒤 **2026-12-06 04:41 UTC**. 결제 주문·구독·다른 회원·다른 프로그램은 건드리지 않음. 바꾸기 전 줄은 저장소 밖 사본(scratchpad `access-extend/backup.json`)에 보관.
- 확인: ego lite 시험 계정으로 `https://commercial-land-trade-alert.buylife.xyz/dashboard` → 결제 안내로 넘어가지 않고 대시보드(v1.35, 로그인 상태) 표시 → PASS. 작업 공간은 `finish({keep:[]})`로 닫음.
- 이제 상가 실화면 검수(통계 앞부분만 읽음 표시 등 배포 뒤 항목)를 시험 계정으로 할 수 있다. 2026-12-06 이후 다시 막히면 같은 방법으로 연장 승인 필요.
