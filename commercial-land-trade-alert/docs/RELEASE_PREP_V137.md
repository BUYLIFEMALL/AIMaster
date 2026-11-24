# 릴리스 자료 — 상가·건물·토지 매물 알림 v1.37 (준비만, 빌드 승인 전)

- 작성: 2026-11-24 Claude(RealEstate) `CC-REALTY-01` (Master `msg_bc0f8699d745` 후보 2, 주인님 「진행해」)
- 상태: ✅ **2026-11-25 배포 완료** — 주인님 채팅 「진행해」(빌드 2회 순차), `commercial-land-trade-alert-62o9yfuwi` Ready, 버전 커밋 `298d0fabb`, DB·확장·ZIP v1.37 OK. 주인님 결정으로 오늘 수집 사용량(`d877af5ac`~`ac31a59ee`)도 포함, 맥미니 정적 검수 회신 없이 진행(로컬 tsc 0·시험 139/139·build 통과, 운영 시험 계정 확인).
- 기준: 운영 v1.36 = 커밋 `e303ee434`(2026-11-23, `commercial-land-trade-alert-6quaj9ow2` Ready). 작업 폴더 미커밋 0(11-24 확인).

## 1. 나갈 변경 (v1.36 뒤 코드 커밋 6개)

| 커밋 | 내용 | 운영 DB | 확장 |
|---|---|---|---|
| `4371650d2` | 카카오 동의 확인(A: scope 없으면 `/v2/user/scopes`로 실제 동의만 저장) · 401·403 「다시 연결 필요」(B) | 없음 | 없음 |
| `a4b64e456` | 대시보드 2단계 카드가 텔레그램뿐 아니라 켠 받는 곳 모두 표시 | 없음 | 없음 |
| `087812ec0` | 결함 C 받는 곳별 발송 기록·실패한 곳만 다시 보내기 | `commercial_land_user_trades.notified_channels` — **11-24 적용 끝**(주인님 승인) | 없음 |
| `3f6ee71fa` | 낮은 명암비 글자 4곳 | 없음 | 없음 |
| `40b83b445` | 휴대폰 추이 그래프 축 글자(칸 실제 폭으로 그림) | 없음 | 없음 |
| `72416228b` | 관리자 전용 층 진단 요약 카드 `/admin/floor-probe` | 없음 | 없음 |

- 확장 코드 변경 없음. 그래도 원칙 10에 따라 manifest·ZIP·DB 확장 버전을 v1.37로 맞춘다(`prebuild`가 `scripts/build-extension-archive.mjs`로 ZIP 생성).
- 결함 C 칸은 이미 운영에 있고 지금 운영 코드는 읽지 않으므로, 배포 순서와 상관없이 안전(배포 전 DB 변경 없음).

## 2. 배포 직전 (같은 세션, 승인 뒤)

1. 다른 작업자 확인: `docs/ACTIVE_WORK.md`, `git status --porcelain -- commercial-land-trade-alert`, `.git/index.lock` 없음, Vercel `buylife` 빌드·대기 0.
2. 파일 수 확인: `git ls-files | wc -l` ≈ HEAD.
3. 버전 올리기(한 커밋): `src/lib/version.ts` v1.37, `extension/manifest.json` `version` 1.37.0·`version_name` v1.37, ZIP(`public/downloads/commercial-land-trade-alert-extension-latest.zip`·`-v1.37.zip`), `supabase/migrations/2026112x_version_v1_37.sql`(`update programs set version='v1.37', extension_version='v1.37', extension_download_url=<기존 주소 그대로>, updated_at=now() where slug='commercial-land-trade-alert';`).
4. 로컬 검사(무료): `npx tsc --noEmit` 0 · `npm test` 126/126 이상 · `npm run build` 통과(`/admin/floor-probe` ƒ 포함).
5. `node scripts/pending-check.mjs commercial-land-trade-alert` — 남은 경고 확인.
6. `vercel deploy --prod --yes`(빌드 1회) → `vercel inspect`로 Ready.
7. 버전 SQL 운영 적용(배포와 같은 승인 범위) → `node scripts/check-extension-release.mjs commercial-land-trade-alert` OK.

## 3. 배포 뒤 확인

| # | 확인 | 방법 | 합격 |
|---|---|---|---|
| P1 | 화면 버전 | ego 시험 계정, 메뉴 아래 버전 | v1.37 = DB |
| P2 | 명암비·그래프 | `/settings`·`/watch`·`/results` 390px | 글자 읽힘, 축 글자 약 11px, 가로 넘침 없음 |
| P3 | 층 진단 화면 권한 | 시험 계정으로 `/admin/floor-probe` | 404, 메뉴에 없음 |
| P4 | 층 진단 화면(관리자) | 주인님 관리자 로그인 뒤 화면만 열기 | 버튼·설명 보임. **「진단 1회 실행」은 별도 승인 전 누르지 않음** |
| P5 | 카카오 A | 실계정 재연결 1회(주인님) | 동의 내역대로 `talk_message` 저장 |
| P6 | 결함 C | 다음 실거래 알림 회차 뒤 DB 읽기 `select notified_channels, count(*) from commercial_land_user_trades where notified_at > <배포 시각> group by 1;` | 켠 받는 곳만 기록, 실패한 곳은 빠짐 |
| P7 | 대시보드 2단계 | 시험 계정 대시보드 | 켠 받는 곳 모두 표시 |
| P8 | 확장 | `check-extension-release` OK, 회원 PC는 ZIP 다시 받기 안내 | — |

## 4. 되돌리기

- 화면·발송 문제: Vercel에서 직전 Ready(`6quaj9ow2`)로 되돌림(주인님 승인). `notified_channels` 칸은 남겨도 v1.36 코드는 읽지 않아 영향 없음.
- 버전 SQL만 다시 v1.36으로.

## 5. 비용

| 항목 | 횟수 | 비용 |
|---|---|---|
| Vercel 빌드 | 1회(승인 필요) | 팀 빌드 1회분 |
| 운영 DB | 버전 SQL 1회(같은 승인) | 없음 |
| 공공데이터·AI | 0(층 진단 실행은 별도 승인) | 없음 |

## 6. 끝나면

`docs/PENDING_DEPLOYS.md` 상가 대기 2줄을 「내보낸 기록」으로 옮기고, `docs/IMPROVEMENTS.md` 맨 위 항목들의 「미배포 대기」를 「배포 완료 v1.37」로, 역할 파일·HANDOFF 갱신.
