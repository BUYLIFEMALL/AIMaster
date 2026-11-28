# MOV-M1-EXISTING-COVERAGE-READ — 기존 M1 코드·운영 증거와 플랜 대조 (CC-MOVIE-01, 2026-11-28)

- 지시: Master `msg_d0a39e8d6581`(M1 재구현 보류, 읽기 대조만). 신규 코드·공용 수정·빌드·유료 호출 0. 검수 CX-MASTER-01.
- 계기: 제가 `msg_6066df31432b`에서 M1 「착수」를 요청한 것은 **이미 끝난 일을 다시 제안한 실수**였습니다(제안 전 커밋·결과 파일 대조를 빠뜨림).

## 1. 플랜 M1 항목별 충족 여부

| 플랜 항목 | 근거 | 판정 |
|---|---|---|
| 공용 기준 `ai-video-studio/lib/clip/silenceTrim.ts`(순수 함수, 옵션 `minSilence`·`keepGap`) | `4f93888e7`, 경계 수정 `d140dcceb` | 충족 |
| `clipPlan.ts`가 모듈 사용, 기본값 1.2초→0.3초 유지 | `4f93888e7` · Master 검토 `MOV-M1-SILENCE-TRIM-CX-MASTER-01.md` 20/20 | 충족 |
| AVS 화면 「자세히」 슬라이더 2개 | `ClipStudio.tsx`(`4f93888e7`) | 충족 |
| 시험(기본값 회귀·0.2/0.5/1.2 경계·남길 쉼 0.1/0.3·전체 무음) | `silenceTrim.test.mjs` 새 10개 + 경계 2개, `npm test` 140/140 | 충족 |
| 공용 등록(`SHARED_MODULES.md`·`SHARED_FEATURE_MAP.md`·점검 스크립트) | `800e7caeb`, `check-shared-modules.mjs` `browser-silence-trim`(사본 `[]`) | 충족 |
| AVS 배포·버전 +0.01 | v1.39 `c9effb37b`, 운영 `dpl_6yvnrDTPuBGJPXQ4KWpqoA2hHbdC`(공유 HEAD 전체 범위라 M1 포함) | 충족 |
| 실제 영상 렌더 검수 | `38541aef9` §7: 44.9초 합성 영상 「무음 5곳」, 22.0초 렌더, ffmpeg 긴 쉼 0곳, 남길 쉼 0.1 → 21.2초 | 충족(유료 각 1회 이미 사용) |
| 원스톱 사본 `shorts-onestop-studio/src/lib/silenceTrim.ts` | `MOV-M1-ONESTOP-NARRATION-READ-CC-MOVIE-01.md`: 대상은 장면별 TTS 조각이며 효과가 작을 가능성 큼 → 효과 측정 먼저 추천 | **미착수(보류 판단 대기)** |
| 원스톱 버전 +0.01 | 사본 없음 | 해당 없음 |

## 2. 아직 남은 것(실제)

1. AVS: 사람 마우스로 슬라이더 조작은 미검수(렌더 검수는 끝남). 운영 쓰기 없이 다음 AVS 화면 검수 때 함께.
2. 원스톱: 사본을 만들지 판단. 먼저 시험 계정의 기존 원스톱 음성 몇 개를 **읽기만** 해 내 PC에서 `findSilences`로 장면당 줄어드는 초를 재는 측정(비용 0). 효과가 작으면 원스톱 사본은 하지 않고 닫습니다. 대안(범위 밖 판단 자료): 장면 사이 고정 간격 `+0.5`를 회원이 고르게 하는 `timeline()` 한 곳 변경.
3. 다른 분야 사본: 오늘 남긴 제안(`5e26427e3`)대로 각 담당이 다음에 손댈 때.

## 3. 플랜 다음 순서 재확인(같은 방식으로 읽은 결과, 요약)

| 순서 | 상태(결과 파일 기준) | 다음 |
|---|---|---|
| M2 소리 크기 | 공용 `browser-loudness`(기준 원스톱) · 원스톱 v1.62 음량 맞춤 · AVS v1.39 트랙별 측정 운영 | 원스톱 v1.62 실화면 확인(로그인 필요), AVS 큰 내레이션 감쇠 실기 |
| M4 개인정보 찾기 | GIF 변환 읽기 제안 `MOV-M4-GIF-PRIVACY-READ` · Windows WASM 지우기 실출력 PASS `MOV-M4-GIF-WASM-CODEX-TEST`(ego lite, Edge 미실행) | OCR 자동 찾기 자체(Tesseract.js 후보)의 구현 여부는 Master 판단 |
| M3 받아쓰기 | 유료 시험 필요 | 주인님 지시로 완성 후 보류 |
| N1 사이트 화면 녹화 | 승인(11-28), 착수 전 | 확장 폴더 안 사전 검증 |
| N2 HyperFrames | 승인(11-28), 착수 전 | 새 세션에서 사전 검증 보고 |

## 4. 정정할 오늘 기록

- 오늘 각 담당께 남긴 제안 문구(「공용 모듈은 영상 담당이 만드는 중이며 M1 → …」)는 M1·M2 모듈이 **이미 있다**는 점이 빠졌습니다. 고치려면 8개 파일을 다시 커밋해야 하므로, Master 판단 전에는 손대지 않고 여기에 정정만 남깁니다(실사용에 지장 없음: 사본은 `docs/SHARED_MODULES.md` 등록을 보고 가져가게 돼 있음).
- 역할 파일 「M1 쉼 컷부터 착수」 줄은 이 결과에 맞춰 고칩니다.

비용: 없음. 코드·DB·빌드·배포·유료 호출 0.
