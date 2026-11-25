# MOV-M1-SILENCE-TRIM — 쉼 줄이기 기준 고르기 + 공용 모듈 browser-silence-trim (CC-MOVIE-01, 2026-11-25)

- 지시: 주인님 채팅 「진행해」(영상 자동화 플랜 docs/PLAN_20261125_VIDEO_AUTOMATION_TECH.md 추천 순서 첫 단계 M1).
- 바꾼 것: ai-video-studio/lib/clip/silenceTrim.ts(새 공용 기준), lib/clip/clipPlan.ts(무음 부분을 공용 모듈로, 예전 이름 다시 내보냄, buildPieces 선택값 trim), components/clip/ClipStudio.tsx(「자세히」 슬라이더 2개), tests/silenceTrim.test.mjs(새 10개), package.json 시험 목록 한 줄, docs/IMPROVEMENTS.md(미배포 대기).
- 공용 등록(800e7caeb, safe-commit): scripts/check-shared-modules.mjs MODULES에 browser-silence-trim(copies 빈 목록), docs/SHARED_MODULES.md 한 줄, docs/SHARED_FEATURE_MAP.md §18.
- 그대로 둔 것: 무음 감지(-35 dBFS·50ms·1.2초)와 cleanSegments·전체 무음 개수, 받아쓰기·AI 구간 고르기·영상 합치기 넘기기, 기본 결과(1.2초 → 0.3초).
- 검증: npm test 137/137(새 10개: 기본값·생략 회귀·2.0초만 줄임·0.5초 기준·0.2초 기준 남길 쉼 0.15 자동·남길 쉼 0.1·범위 밖/숫자 아님·판정 경계·끄면 원본·무음 찾기 예전 이름/전체 무음/소리 있음/빈 파일), npx tsc --noEmit 0, 공용 점검 문제 8건은 모두 기존 사본 차이(이번 모듈 무관).
- 스킬: 이번 단계는 기존 OfflineAudioContext 경로만 써서 remotion-multimedia를 쓰지 않음(다음 M2·N1에서 사용).
- 미검증: 실제 영상으로 화면 조작(배포 뒤 시험 계정). 원스톱 사본은 올린 내레이션과 장면 시간 관계를 먼저 확인한 뒤.
- 배포: 미배포 대기(다음 AVS 배포 때, 버전 미변경). 비용: 없음.

## 경계 보완 (2026-11-25, Master msg_6f9bf8701679 · Mac 반례 msg_bb1beef5cfdb)
- 반례 1: 4.20-4.00=0.2000…02 소수 오차로 정확히 0.20초 쉼이 기준 0.2초에서 잘림 → `shouldTrimGap`을 `Math.round(gap*1000) > Math.round(min*1000)`로. 결과: 0.20(7개 위치 0.1·1.3·4.0·17.7·18.49·123.45·599.8)·0.19 그대로, 0.21·0.25 줄임.
- 반례 2: 남길 쉼 0.15를 0.075씩 나눠 0.01초 반올림에서 0.14·0.16 → 새 `keepGapHalves`(남길 쉼을 0.01초 정수로, 앞 floor·뒤 나머지)와 문장 경계 0.01초 맞춤. 결과: 18.49→18.70 0.15, 5개 위치 × 쉼 0.21·0.25·0.5·1.0 모두 0.15, 남길 쉼 0.1~0.3 각각 그대로.
- 기본값 효과: 2.5초 쉼 → 0.3초, 1.2초 쉼 그대로, 조각 경계 이어짐. 기존 clipPlan 시험 10개 그대로 통과.
- 고치기 전 실패 확인(새 시험 2개 실패) → 고친 뒤 집중 시험 23/23, `npm test` 140/140, tsc 0.
- 바꾸지 않은 것: `findSilences`(전체 무음 경계), 원스톱 사본, M2, 배포.
