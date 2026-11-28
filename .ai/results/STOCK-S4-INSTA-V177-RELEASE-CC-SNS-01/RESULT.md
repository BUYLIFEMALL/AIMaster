# INSTA v1.77 운영 배포 (CC-SNS-01, 2026-11-28)

배정: Codex-master `msg_5aab469924a2` (taskId STOCK-S4-INSTA-V177-RELEASE), 주인님 「진행해」 직접 승인(`msg_81d5bfdfbdc5` 범위). 운영 빌드 1회.

## 1. 시작 전
- 운영 v1.76 = `dpl_BaEdr5LyL68BCf2aF4TCMk9tBf5o`, DB `auto-instagram-posting` v1.76 단일 1행, 프로젝트 `insta-auto-poster`(`prj_nzxSUns6qCMftSL26BzSiWhRczbc`).
- 운영 v1.76 파일 291개 SHA-1 대조: `26879ba29~1`과 289 같음, 다름 2 — `src/lib/version.ts`(배포본 v1.76, 저장소 v1.75 → 오전 버전 커밋 누락) · `docs/IMPROVEMENTS.md`(배포 뒤 다른 세션 문서 보완). 미배포 제품 변경 = `26879ba29` 하나(Mac 독립 통과).
- `HEAD:insta_auto_poster` = 후보 `5a9f5c01` 일치. 고지 `NOTICE`·`public/ai.txt`·`public/robots.txt`, 위젯 `src/app/layout.tsx:32` 있음. 팀 빌드·대기 0.

## 2. 빌드
- 버전 커밋 `802bba988`(`src/lib/version.ts` v1.75 → v1.77만, 후보 대비 차이 이 1경로).
- 격리 사본 `D:\_tmp_insta_v177`(`git -c core.autocrlf=false archive 802bba988`)에서 전체 시험 111/111·`tsc` 0 → 팀 대기 0 재확인 → `vercel deploy --prod --skip-domain` 1회 → `dpl_4qEdgGT8NF2uxabmANgUhKUZQFoH`(`insta-auto-poster-acac0p2l9-buylife.vercel.app`) Ready.

## 3. 승격 전 확인
- 대기 배포 `/`·`/cardnews`·`/robots.txt`·`/ai.txt` 308 → 공식 도메인, `/api/projects` 401 — 이전 v1.76 배포 주소와 같은 응답.

## 4. 승격·운영
- `vercel promote dpl_4qEdgGT8…` 성공(재빌드 없음).
- 별칭 3개 모두 새 배포: `auto-instagram-posting.buylife.xyz`(카탈로그 app_url)·`insta-auto-poster-buylife.vercel.app`·`insta-auto-poster-red.vercel.app`. 이전 배포 별칭 0.
- 운영: `/` 307 → `/login`, `/cardnews` 307 → `/login?redirect=%2Fcardnews`, `/api/projects` 401, `/robots.txt`·`/ai.txt` 200, 로그인 화면 HTML에 `storage-widget.js` 있음.
- DB: `update … set version='v1.77' where slug='auto-instagram-posting' and version='v1.76'` 1행, 재조회 단일 1행 v1.77.
- 되돌리기: `vercel promote dpl_BaEdr5LyL68BCf2aF4TCMk9tBf5o --scope buylife` + DB v1.76.

## 5. 남은 것
- 실제 게시 시험: 정확한 인스타 시험 계정·가시성 확인 뒤 별도(Master 연결).
- 공용 `.git/index.lock` 유지(조작 0), 스테이징 맞추기 대기열.
