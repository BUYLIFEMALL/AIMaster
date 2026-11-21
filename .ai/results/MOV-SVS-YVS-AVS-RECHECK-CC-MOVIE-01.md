# MOV-SVS-YVS-AVS-RECHECK — 결과 (CC-MOVIE-01, 2026-11-21)

- 착수: 상시 지시(Master 지시 없으면 플랜에서 골라 진행), Master 알림 msg_2184a3a1cde8. MOV-ONESTOP-SHOTS-RECHECK(147d1427c)의 다음 후보.
- 대상: `shorts-viral-studio`(운영 v2.01, PENDING_DEPLOYS 94·102행) · `youtube-viral-studio`(운영 v1.30, 95·102행) · `ai-video-studio`(운영 v1.36, 97행).

## 미배포 묶음 무비용 재검증 (빌드 아님)
| 확인 | shorts-viral-studio | youtube-viral-studio | ai-video-studio |
|---|---|---|---|
| 폴더 미커밋 변경 | 0 | 0 | 0 |
| `npx tsc --noEmit` | 0 | 0 | 0 |
| 시험 | `node --test tests/*.test.mjs` 55/55 (`npm test`는 6개 파일 중 2개만 → 17/17) | `node --experimental-strip-types --test tests/*.test.mjs` 84/84 (package.json에 test 스크립트 없음) | `npm test` 113/113 |
| 설치·lock의 Next | 16.4.6 / 16.4.6 | 16.4.6 / 16.4.6 | 14.2.35 / 14.2.35 |
| `vercel.json` regions | **없음**(`{"framework":"nextjs"}`만) | `icn1` | `icn1` |
| `pending-check` 공통·0번 경고 | 0 | 0 | 0 |
| `apply-source-notice --check` | 고칠 곳 0 | 고칠 곳 0 | 고칠 곳 0 |

## 대기 목록 대조
- shorts-viral-studio 93행 `22c6cda35`(10-23 메뉴 계정 위치): `git merge-base --is-ancestor 22c6cda35 9185ade81`(v2.01 버전 커밋) 참 → **커밋으로는 이미 v2.01에 실림, 대기 줄은 낡음**. 다만 아래 발견 1 때문에 표준이 지켜진 상태는 아님.
- ai-video-studio: `pending-check`가 80행(30일 보관 열외) `84e1de257`을 대기로 띄우지만, 마지막 버전 커밋 `0c95c7982`에 포함(80행 본문에도 「11-10 v1.31 함께 나감」 기록) → 표시만 남은 것. 97행 `756c51b93`은 미포함 = 대기 맞음.

## 발견
1. **shorts-viral-studio 메뉴 계정 위치 표준 위반(운영 v2.01에 나가 있음, P3)**: `src/components/layout/Sidebar.tsx:75` `<nav className="flex-1 overflow-y-auto …">`가 `aside`(201행 `flex-col`) 안에 있어 화면이 높으면 계정·로그아웃(176행)이 맨 아래로 밀림. `docs/SIDEBAR_LAYOUT_STANDARD.md`·`22c6cda35` 방식대로 `flex-1` → `min-h-0 shrink` 한 단어 교체가 후보(클래스만, 다음 SVS 배포 v2.02에 함께). 화면 확인은 하지 않음(정적 근거). 기존 메모 `shorts-viral-studio/docs/IMPROVEMENTS.md:84`도 같은 의심을 「미확인」으로 적어 둠.
2. shorts-viral-studio `vercel.json`에 서울 지역(`icn1`)이 없음. 11-11 서울 고정 작업(35행) 대상 목록에 SVS가 없었음 — 운영 DB와 같은 서울로 맞출지 Master 판단 필요(동작 변화는 함수 위치뿐).
3. 시험 스크립트 차이: SVS `npm test`가 4개 파일(noticeFiles·promptCopy·relevance·speechEstimate) 38개 시험을 빠뜨림, YVS는 test 스크립트 없음. 다른 세션이 `npm test`만 보면 일부만 검증됨. 스크립트 보정은 package.json 변경이라 이번 범위 밖.

## 다음 후보(Master 판단 요청)
- 발견 1·2·3을 묶은 SVS 소규모 보정(Sidebar 한 단어 + `vercel.json` regions + test 스크립트 전체 파일) — 소스만, 시험·tsc, 배포는 v2.02 묶음에 함께. 비용 0.

## 하지 않은 것
- 소스·빌드·배포·push·DB·유료 호출 0. 비용 0.
