# AI 웹툰 v1.35 운영 배포 (CC-SNS-01, 2026-11-28)

배정: Codex-master `msg_4e4305472d7c` (taskId WEBTOON-EXTERNAL-FALLBACK-CONSENT-V3-RELEASE), 주인님 직접 진행 승인. 운영 대상 빌드 1회.

## 1. 시작 전 확인
- 묶음: v1.34 배포 커밋 `b6dad6752` 뒤 제품 커밋 `0a4a5b12b`(설정 모델 적용)·`37d862dc6`(저장 실패 알림)·`da94db490`(인스타 연결 상태)·`39e19c879`(외부 대체 동의 v3) + 문서 `7ab5acda7`. 앱 트리 `3aaae07f` 일치.
- 운영 v1.34: 별칭 `ai-webtoon-automation.buylife.xyz` → `dpl_FJdtHVneTLgwTUJAwt5GbHgCWLPU`(11-23), DB `programs.version` v1.34. 프로젝트 `ai-webtoon-studio`(`prj_RbmM4Au1rFRZPHFMZFIgwjryQYCh`).
- 고지 `NOTICE`·`public/ai.txt`·`public/robots.txt` 있음, 저장공간 위젯 한 줄 `src/app/layout.tsx:22` 있음.
- 팀 빌드 중·대기 0건(시작 직전 재확인).

## 2. 빌드
- 버전 커밋 `edd7399cf`(`src/lib/version.ts` v1.34 → v1.35만, 앱 트리 `093fb44620f0c20715bc822b60161e7e0de943a3`).
- 격리 사본 `D:\_tmp_webtoon_v135`(`git -c core.autocrlf=false archive edd7399cf`, 공용 인덱스·잠금 조작 0)에서 시험 66/66·`tsc` 0 확인 뒤 `vercel deploy --prod --skip-domain` 1회 → `dpl_A5pSoQCW94D34jCqCP3ffpZPZHWJ` (`ai-webtoon-studio-g6j1ocd35-buylife.vercel.app`) Ready.

## 3. 승격 전 대기 배포 확인
- 첫 화면 307 → `https://buylife.xyz/login?redirect=…`(운영과 같음), `/login` 404(운영과 같음 — 메인 로그인 사용).

## 4. 승격·운영 확인
- `vercel promote dpl_A5pSoQCW…` 성공(빌드 없음).
- 별칭 4개 모두 `dpl_A5pSoQCW…`: `ai-webtoon-automation.buylife.xyz`(카탈로그 app_url)·`ai-webtoon-studio.buylife.xyz`·`ai-webtoon-studio-six.vercel.app`·`ai-webtoon-studio-buylife.vercel.app`.
- 운영 첫 화면 307 → 메인 로그인(정상).
- DB: `update programs set version='v1.35' where slug='ai-webtoon-studio' and version='v1.34'` 1행, 카탈로그 조회 1행 v1.35.
- 되돌리기: `vercel promote dpl_FJdtHVneTLgwTUJAwt5GbHgCWLPU --scope buylife` + DB v1.34.

## 5. 미검수(Master → CX-QA-01 연결)
- 로그인 뒤 화면: 비동의 기본, 설정 창 다시 열기, 다른 탭 로그아웃·계정 전환 → 외부 전송 0. 외부 그림 주소는 차단·관찰, 합성 내용만.
- 저장 실패 알림·인스타 연결 상태 표시·설정 모델 적용의 실제 화면.
