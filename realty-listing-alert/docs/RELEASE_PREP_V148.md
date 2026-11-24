# 릴리스 자료 — 부동산 실시간 매물 알림 v1.48 (준비만, 빌드 승인 전)

- 작성: 2026-11-24 Claude(RealEstate) `CC-REALTY-01` (Master `msg_bc0f8699d745` 후보 3, 주인님 「진행해」)
- 상태: ✅ **2026-11-25 배포 완료** — 주인님 채팅 「진행해」(빌드 2회 중 2), `realty-listing-alert-62btv0fel` Ready, 버전 커밋 `c02a1a7a4`, DB·확장·ZIP v1.48 OK. 로컬 tsc 0·시험 171/171·build 통과, 시험 계정 확장 새로고침 v1.48 오류 0(P1·P2).
- 기준: 운영 v1.47 = 커밋 `f6dbeb738`(2026-11-20). 작업 폴더 미커밋 0(11-24 확인).

## 1. 나갈 변경 (v1.47 뒤 코드 커밋 10개)

| 묶음 | 커밋 | 내용 | 확장 |
|---|---|---|---|
| 카카오 콜백 안전 | `f20a612ea`·`397cc9f3d`·`154477455`·`a1c31a63f`·`1d59552e2`·`fb0bf0fa4` (11-21) | 저장 실패·외부 오류 문구를 고정 안내로(DB·카카오 원문 비노출), KOE 코드별 안내, 설정 화면 `?kakao_error` 반사 차단, 로그는 고정 이벤트만 | 없음 |
| 부분 수집 표시 | `2d2624f6a` (11-22) | 통계 추이·증감 칸에 「앞부분만 읽은 회차」 표시(옛 기록 호환) | **있음** `extension/lib/stats.js` |
| 카카오 동의 A·B·D | `3af1a3a92`·`3c2c41d41` (11-23) | 콜백 동의 확인, 401·403 「다시 연결」, 확장 403을 「메시지 전송 동의 없음」으로 따로 안내 | **있음** `extension/lib/notify.js` |
| 받는 곳별 재발송 | `e31249f6e` (11-24) | 확실한 실패(429·5xx)만 `resendPending`에 24시간·50건, 다음 회차 그 받는 곳 글과 한 통으로 | **있음** `background.js`·`lib/resend.js`·`lib/telegram.js`·`lib/notify.js`·`lib/ownership.js` |

- 운영 DB 구조 변경 없음(버전 SQL만).
- 확장 코드가 바뀌므로 회원 PC 확장은 「ZIP 다시 받기 → 덮어쓰기 → `chrome://extensions` 새로고침」 안내 필수. 확장 내 새 버전 알림은 이미 있음.

## 2. 배포 직전 (승인 뒤)

1. 다른 작업자 확인: `docs/ACTIVE_WORK.md`, `git status --porcelain -- realty-listing-alert`, `.git/index.lock` 없음, Vercel `buylife` 빌드·대기 0.
2. 버전 올리기(한 커밋): `lib/version.ts` v1.48, `extension/manifest.json` 1.48.0·`version_name` v1.48, ZIP(`public/downloads/realty-listing-alert-extension-latest.zip`·`-v1.48.zip`, `prebuild` = `scripts/build-extension-archive.mjs`), 버전 SQL(`update programs set version='v1.48', extension_version='v1.48', extension_download_url=<기존 주소>, updated_at=now() where slug='realty-listing-alert';`).
3. 로컬 검사(무료): `npx tsc --noEmit` 0 · `npm test` 171/171 이상 · `node --check extension/background.js` · `npm run build`.
4. `node scripts/pending-check.mjs realty-listing-alert`.
5. `vercel deploy --prod --yes`(빌드 1회) → `vercel inspect` Ready → 버전 SQL → `node scripts/check-extension-release.mjs realty-listing-alert` OK.

## 3. 배포 뒤 확인

| # | 확인 | 방법 | 합격 |
|---|---|---|---|
| P1 | 버전 | ego 시험 계정 화면·DB·ZIP | v1.48 일치, `check-extension-release` OK |
| P2 | 시험 계정 확장 갱신 | ego 확장 새로고침(저장소 폴더에서 불러온 경우 ZIP 불필요) | 팝업 v1.48, 오류 0 |
| P3 | 카카오 콜백 | 주인님 실계정 재연결 1회 | 동의 내역대로 저장, 화면에 원문 오류 없음 |
| P4 | 부분 수집 표시 | `/results` 통계 | 상한에 닿은 회차에 표시, 옛 회차 그대로 |
| P5 | 재발송 | 다음 예약 회차 뒤 확장 기록(로그·`resendPending`) 읽기 | 성공이면 `resendPending` 빈 값. 실제 5xx 재현은 하지 않음(우연히 나면 다음 회차 「⏪ 못 보낸 N건」 확인) |
| P6 | C1 후보 버튼(v1.47) | 기존 예약 확인 계속 | 새 매물 줄이 생기면 E 검수 |

## 4. 되돌리기

- 웹: Vercel 직전 Ready로(주인님 승인). 확장은 회원 PC에 남으므로 v1.47 ZIP을 latest로 되돌리고 DB 확장 버전 v1.47.
- `resendPending`은 v1.47 확장이 읽지 않으므로 남아도 영향 없음(계정 전환 때 지워짐).

## 5. 비용

| 항목 | 횟수 | 비용 |
|---|---|---|
| Vercel 빌드 | 1회(승인 필요) | 팀 빌드 1회분 |
| 운영 DB | 버전 SQL 1회 | 없음 |
| 발송·AI | 시험 발송 0 | 없음 |

## 6. 순서 제안

상가 v1.37(`commercial-land-trade-alert/docs/RELEASE_PREP_V137.md`)과 한 번에 하나씩: 상가 먼저(확장 코드 변경 없음, 위험 낮음) → Ready 확인 → 매물 알림. 동시 빌드 금지.
