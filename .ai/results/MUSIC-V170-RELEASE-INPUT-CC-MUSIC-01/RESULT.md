# music 차기(v1.70) 출시 입력표 — 메뉴 이동 뒤 다음 곡 3경로만 (읽기만, CC-MUSIC-01, 2026-11-30)

- 지시: Master `msg_81ba0128aad9`(맥 v3 통과 `msg_ed35d7e0858a` 수락, 공용 반영 `5beeb1aa4`).
- 이 문서는 읽기 자료다. 제품 수정·빌드·푸시·배포·DB 쓰기·유료 호출은 0이다. 가사 후보 `02fa56c47`은 이번 범위 밖이다.

## 0. 먼저 알아 둘 점 — 기준은 `8a53ec0ce`가 아니라 실제 배포 트리

- 가사 후보 `02fa56c47`은 v1.69 버전 커밋 `8a53ec0ce`보다 **앞에** 있다(`git merge-base --is-ancestor` 확인). 그래서 `8a53ec0ce:music`(`0a8bbc6b…`)과 공용 HEAD `music/`에는 가사 4경로가 들어 있다.
- 운영 v1.69(`dpl_4oGtm1yGuWavZj4SLEMKFNxATFmx`)는 가사 4경로를 뺀 엄격 트리로 배포됐다. **공용 HEAD나 `8a53ec0ce`를 그대로 배포하면 `02fa56c47`이 함께 나간다.**
- v1.69 배포 트리를 임시 인덱스(`GIT_INDEX_FILE`)로 다시 만들었다.
  - `8a53ec0ce:music`에서 `lib/remixLyrics.ts`·`lib/remixLyricsSource.ts`를 `02fa56c47^` 판으로 되돌리고, 새 시험 2개를 뺐다.
  - 결과 트리는 `music` = **`fbe45b4f0a1f7284886e0e443beff2426b7ed6ef`**(324파일, `lib/version.ts` v1.69 `db646ed6…`)다.
- 독립 대조: 엄격 후보 사본 `D:/PDS/_tmp/music-v169-strict/music`과 파일별 개체 번호를 비교했다. **323/324가 일치**했고, 다른 것은 `lib/version.ts` 하나다(그 사본은 버전 올리기 전 v1.68 판 — v1.69 출시 입력표의 `9b45f5f0` + 버전 커밋과 맞음).

## 1. v1.70에 넣는 것 — 3경로(+ 버전 파일 1)

| 경로(`music/` 아래) | v1.69 배포 blob | v1.70 blob | 출처 |
|---|---|---|---|
| `components/player/PlayerProvider.tsx` | `41b098bcc881b6ecc098c5528b30cb36ba533af4` | `ce20f4015e469827a574bea73f5e21e133c75792` | `5beeb1aa4`(= 3차 후보, 맥 v3 통과) |
| `components/WaveformAudio.tsx` | `4d6975dc9ddace7b82a8877dc9c2d61b13326256` | `5cc3ff42b469be1e0a22311543d5875fd240eaa9` | 〃 |
| `tests/playerQueueAfterNav.test.mjs`(새 파일, 16건) | 없음 | `6acb5bddb7cc32139bba789796f48fd12a68e5fd` | 〃 |
| `lib/version.ts` | `db646ed6d164ac39595443c31e10d1fc65f4ff2b`(v1.69) | `233bb77516ab53f76a5acf30bf9de17832ad2eaf`(v1.70, `APP_VERSION` 한 줄만) | 배포 때 버전 커밋 |

- 세 경로의 공용 HEAD blob은 `5beeb1aa4`·3차 후보 패치(`nav-next-pick-v3.patch` sha256 `28eb262c…`) 결과와 같다. 그 밖에 `8a53ec0ce` 이후 공용 `music/` 변경은 `5beeb1aa4` 하나뿐이다.

### 기대 트리

| 단계 | 전체 트리(임시 인덱스, `music/`만) | `music/` 트리 | 파일 수 |
|---|---|---|---|
| v1.69 배포(재구성) | `00d44f6f169c51bd17c117f40b63e68dc19f0337` | `fbe45b4f0a1f7284886e0e443beff2426b7ed6ef` | 324 |
| + 3경로(버전 전) | `5abcd2295e3ad0371daea1e5c40b35c91f166aad` | `07efd9794bd98045fab90af189eb344333a98f89` | 325 |
| + 버전 v1.70(최종) | `b967ae3d493d73cd660b9579223b239e204d82ef` | **`c699ab4ffaa522ae3dd0c9f56aa3e007e52c004e`** | 325 |

- v1.69 배포 대비 최종 차이는 4파일, +333/−13이다.
- 공용 HEAD `music/`(`67215d1a…`)과 「+3경로(버전 전)」 트리의 차이는 가사 4경로뿐이다(`lib/remixLyrics.ts`, `lib/remixLyricsSource.ts`, `tests/remixExtendLyricsLanguage.test.mjs`, `tests/server/remixExtendChainLanguage.test.mjs`).
- 트리 개체는 이 작업에서 공용 저장소 개체 저장소에 기록됐다(스테이징·작업 파일 변경 없음). 그래서 `git archive c699ab4ffaa522ae3dd0c9f56aa3e007e52c004e`로 배포 사본을 바로 만들 수 있다. `.vercel/project.json`은 고정본에서 복사한다.

## 2. 빼는 것

| 항목 | 이유 |
|---|---|
| 가사 후보 `02fa56c47` 4경로 | Master 지시로 이번 범위 밖(차기 독립 항목 유지) |
| 1차·2차 후보(`23c1fc36e`·`1e4d3380c`) | 3차로 대체됨, 공유 반영 없음 |
| 유료 실호출 2건 | 별도 순번 |

## 3. 검수 근거

| 근거 | 결과 |
|---|---|
| 음악 담당 격리 `D:/PDS/_tmp/music-v169-nextqa` | 같은 16건이 원본 7, 1차 11, 2차 14, 3차 16/16. 전체 `npm test` 521+39, `tsc` 0, `eslint` 0 (`.ai/results/MUSIC-V169-NAV-NEXT-CANDIDATE-CC-MUSIC-01/RESULT.md`) |
| 맥 독립 v3 `msg_ed35d7e0858a` | 통과(맥 결과 문서 `MUSIC-V169-NAV-NEXT-MAC-QA-CX-QA-01`) |
| Master 공용 반영 `5beeb1aa4` | 집중 36/36, 타입 검사 0, 고지 확인 |
| 공통 점검 `node scripts/pending-check.mjs music`(이번 실행) | 저작권 고지·저장공간 위젯 경고 없음. 대기 목록에는 가사 후보 1줄만 있고 **이번 다음 곡 수정은 대기 목록(`docs/PENDING_DEPLOYS.md`)에 아직 없음** — Master 문서 정리 대상 |
| 미실행 | 최종 트리 그대로의 `next build`·전체 시험(배포 사본에서 다시 돌릴 것), 실제 인증 라우팅 |

## 4. 빌드·설정 범위

| 항목 | 내용 |
|---|---|
| Vercel 빌드 | **1회 — 새 비용 항목, 주인님 승인 필요**(v1.69 승인 1회는 사용 끝). 프로젝트 `prj_yw9HHgyrDQ2Scav1M3JKD9MRRabo`, 팀 `buylife`, `vercel deploy --prod --skip-domain --yes --scope buylife` 뒤 Master 별칭 전환(v1.69와 같은 순서) |
| 배포 전 무료 확인 | 최종 트리 사본에서 `npm test`·`tsc --noEmit`·`npm run build`(로컬) |
| 버전 | 코드 `lib/version.ts` v1.70 + DB `programs.version`='v1.70'(slug `music-automation`), DB 쓰기는 Master 순번 |
| 환경변수·DB 스키마·마이그레이션 | 없음(3경로에 `process.env`·SQL 추가 0) |
| 패키지·`vercel.json`·`next.config` | 변경 없음(`next/navigation`의 `usePathname`은 이미 쓰는 의존성 — `components/layout/Sidebar.tsx`) |
| 되돌리기 | v1.69 `dpl_4oGtm1yGuWavZj4SLEMKFNxATFmx`, Master 지시로만 |

## 5. 배포 뒤 읽기 확인 순서(제안, 비용 0)

기본 확인은 v1.69와 같다.
1. D1 별칭이 새 배포를 가리키고 Ready인지 본다.
2. D2 로그인 전 첫 화면·메뉴가 로그인 화면으로 이동(307)하는지 본다.
3. D3 화면 버전이 v1.70인지 본다.
4. D4 DB 버전이 v1.70인지 본다.
5. D5 `/plannings` 캐시가 MISS인지 본다.

화면 확인은 시험 계정(보관 예외)으로 한다. 기존 승인 원곡 「가을 바람과 자전거」의 `스타일 커버 #1`·`#2`를 쓰고, 390px에서 소리는 끝나면 끈다. 새 음원 생성은 0이다.

6. 리믹스 상세에서 #1을 「이어 듣기」로 시작 → 메뉴로 `/guide` 이동 → 재생이 이어지는지 본다(v1.69에서 이미 통과).
7. `/guide`에서 곡 끝 근처로 옮겨 자연 종료 → #2가 자동 재생되는지 본다(**v1.69 실패 항목**).
8. `/guide`에서 하단 다음·이전 버튼 → #2·#1로 바뀌는지 본다(**v1.69 실패 항목**).
9. `/guide`에서 하단 일시정지·재생 → 위치가 이어지고, 그 뒤 자연 종료 → #2가 나오는지 본다.
10. 리믹스 상세에 머문 채 #1 종료 → #2 자동 재생(회귀 확인).
11. 다른 곡 목록 화면(예: `/plannings` 곡 카드)으로 옮긴 뒤 종료 → 원래 목록의 #2가 나오는지 본다. 그 화면 곡을 「이어 듣기」로 고르면 그 화면 순서를 따르는지 본다.
12. 같은 매시업이 두 원곡 상세에 함께 나오는 겹침 경우는 그런 자료가 시험 계정에 있을 때만 본다. 없으면 **미검수(합성·맥 통과)**로 둔다. 새 매시업 생성은 유료라 하지 않는다.
13. 끝나면 소리를 끄고 작업 공간을 닫는다.

일반 회원 배지 표시와 재생 실패 실제 재현은 이번에도 범위 밖이다(v1.69 미검수 유지).

## 6. Master 문서 정리 필요

- `docs/PENDING_DEPLOYS.md` 음악 줄에 「미배포 대기: 메뉴 이동 뒤 다음 곡 `5beeb1aa4`(3경로)」 추가. 가사 후보 줄은 그대로 둔다.
- 배포 뒤 `docs/roles/music.md`·HANDOFF의 버전·대기 표시를 갱신한다.
