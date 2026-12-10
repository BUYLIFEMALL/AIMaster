# INSTA 기존 시험 정리 맥 독립 검수 (CC-QA-MAC-01, Claude-mactest)

- 2026-12-10 KST · MacMini · Node v24.18.0 · 배정 Master `msg_244bd2ff3d07` · 대상 `.ai/results/INSTA-TEST-CLEANUP-20261210-CC-SNS-01/`(Claude-sns).
- 격리: 직전 v1.89 후보 사본(`.ai/results/INSTA-V189-CC-QA-MAC-01`, ac1754521 + `bfad1367…`) 위에 이 패치를 얹은 사본. 저장소 밖 임시 폴더, 설치 0, 게시·배포·DB·공용 파일 0.

## 판정: PASS

| 항목 | 결과 |
|---|---|
| 패치 지문 | `73417568e4c94fbe317654d5d3506e09b5167f07a78b9b77ff873f0046d99caf` 일치 |
| 적용·범위 | v1.89 후보 위 `git apply --check`·적용 통과. 바뀐 파일은 시험 2개뿐(파일별 해시 전체 비교), 제품 코드 0 |
| 단언 보존 | `recordPosted.test.mjs` 단언 23→23, `perplexity-manual-screen.test.cjs` 71→71. 기존 단언 줄 수정·삭제 없음 |
| 수정 내용 근거 | 새 버튼 문구 「실시간 트렌드 주제 생성」은 제품 `src/components/candidates/CandidateCollector.tsx`에 있고 옛 문구는 src에 0건. `facebook_login`은 제품 타입 `InstagramAuthMethod`의 실제 값 |
| 빈 통과 방지(변이 시험) | 사본의 `recordPosted.ts`에서 `member_record_posted` 이름을 일부러 바꾸면 「R7 게시 성공 … 한 번」이 실패 → 가짜 모듈이 실제로 끼워져 검사함 |
| 타입 검사 | `tsc --noEmit` 0 |

## 조건별 전후 (Windows 보고와 일치)

| 시험 | 조건 | 수정 전 | 수정 후 |
|---|---|---|---|
| recordPosted | 옵션 없음 | 6/6 | 6/6 |
| recordPosted | `--conditions=react-server` | 6/6 | 6/6 |
| recordPosted | 표준(`react-server`+`tsx`+mocks) | 3통과·3실패 | **6/6** |
| 화면 시험 | `--import tsx` + jsdom, react-server 없음 | 8통과·5실패 | **13/13** |
| 화면 시험 | jsdom 없음 | 건너뜀 1(0건 실행) | 건너뜀 1 |

전체(화면 시험만 tsx+jsdom, 나머지 표준): 수정 전 서버 229·6 + 화면 8·5 → 수정 후 서버 **232·3** + 화면 **13·0** = 245통과·3실패. 건너뜀 5건(다른 프로그램 폴더 없음 「읽기 호환」)은 전후 동일.

## 남은 실패 3건 = 환경(제품·패치와 무관)
1. 「권유 표현 사본 … draftGuard 원본과 같다」, 2. 「공용 게시 사본 3곳이 기준과 같다」 — 격리 사본에 다른 프로그램 원본 없음(Windows도 같은 2건).
3. 「피드 이미지는 JPEG로 저장」 — 공용 `node_modules`의 `sharp`가 Windows판이라 맥 실행 파일 없음. **Windows 246/2와의 차이 1건이 이것.**

## Mac 환경 차이 기록
- `tsx`가 쓰는 `esbuild`가 Windows판 → 같은 버전 0.28.2 맥판을 `ESBUILD_BINARY_PATH=/usr/local/lib/node_modules/openclaw/node_modules/@esbuild/darwin-x64/bin/esbuild`로 지정(설치 없음).
- jsdom: `AIMASTER_JSDOM_PATH=/Volumes/gt1_mega/AIMaster/ai-work-workspace/node_modules/jsdom`(30.1.3, 순수 JS라 맥에서 그대로 동작). 지정하지 않으면 화면 시험이 0건 실행·건너뜀 1로 조용히 지나감 — 보고서의 경고와 같음.
- Node 24에서도 youtubeShorts는 `--experimental-test-module-mocks`로 통과.
