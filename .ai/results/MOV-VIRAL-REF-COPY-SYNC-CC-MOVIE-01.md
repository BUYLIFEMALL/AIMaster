# MOV-VIRAL-REF-COPY-SYNC — 결과 (CC-MOVIE-01, ready_review)

- 배정: Master msg_08219aa83bee (2026-11-23). 기준 `shorts-onestop-studio/src/lib/reference.ts` @389604fe9, blob 663bfb32.
- 고정 SHA: `c507e5eca`(앱 6파일), `fe75b076f`(docs/SHARED_MODULES.md 1항목). 점유 등록·해제는 .ai/FILE_OWNERSHIP.md.

| 항목 | 결과 |
|---|---|
| 두 사본 blob | 둘 다 663bfb32 = 기준(이전 e6ae354f = 옛 기준) |
| 새 시험 `tests/referenceHandoff.test.mjs`(두 앱 같은 내용, 7개) | 수정 전 3개 실패(URIError: 12,000자 경계 이모지·이름 40자 경계·고립 반쪽) → 수정 뒤 7/7 |
| 회귀 범위 | 경계 안쪽 이모지 보존, 앞·가운데·끝 고립 반쪽(앞쪽·뒤쪽 반쪽) 제거, &·줄바꿈·# 왕복, 옛 주소(보낸 곳 없음·직접 만든 주소) 읽기와 주소 모양 동일, 깨진 % 주소는 빈 값 |
| 전체 시험 | shorts-viral-studio 62/62, youtube-viral-studio 91/91 |
| 타입 검사(tsc --noEmit) | 둘 다 0 |
| 공용 사본 검사 reference-copy-guard | OK 2(두 사본)·DIFF 2(INSTA·thumbnail, 범위 밖) |
| 기록 | 각 docs/IMPROVEMENTS.md 맨 위 미배포 대기, SHARED_MODULES 미배포 사본 1항목 |

미검증: 실화면·npm run build. 빌드·배포·DB·push 0, AI 호출 0. INSTA·thumbnail은 각 담당 대조 전이라 손대지 않음. 독립 검수: CX-QA-01.
