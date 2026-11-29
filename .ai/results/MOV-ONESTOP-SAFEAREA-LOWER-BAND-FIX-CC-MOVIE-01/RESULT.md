# MOV-ONESTOP-SAFEAREA-LOWER-BAND-FIX — 공통 안전 영역 아래 구간 가로 한계 수정 (CC-MOVIE-01, 2026-11-29)

- 지시: Master `msg_1b6d2492edf2`. 입력 고정 커밋 `244cf19df650028ab9b5a3cc1f2b2dfa2d328c1e`, 맥미니 보고 `msg_975ded509c2f`.
- 격리 작업: `git archive 244cf19df shorts-onestop-studio`로 `D:/PDS/_tmp/mov-onestop-safearea-fix/work`에 꺼내 고쳤다. 공용 제품 파일·스테이징·커밋·되돌리기·덮어쓰기 0. 이 결과 폴더도 커밋하지 않았다.
- **통합(2026-11-29)**: 주인님 지시(「남은 작업 순서대로 진행해」)로 공용 작업 트리에 패치(SHA-256 `87860c23…`)를 적용해 커밋했다. 적용 전 대상 4개 파일이 HEAD와 같음을 내용 해시로 확인(다른 세션 미커밋 없음). 적용 뒤 `tests/safeArea.test.ts` 8/8, `npm test` 171/171, `tsc` 0. 미배포(다음 원스톱 배포 때 함께). `package.json` 시험 목록 등록은 그 파일에 다른 세션 미커밋이 있어 보류.

## 1. 문제 (지적 맞음)

| 구분 | 내용 |
|---|---|
| 문서(RESULT, 세 플랫폼 교집합) | 위 구간 y 288~840 → x 120~888, **아래 구간 y 840~1248 → x 120~780**(TikTok 아래쪽 오른쪽 버튼 줄 x 780~) |
| 244cf19df 코드 | `SAFE_AREA = {top 288, bottom 1248, left 120, right 888}` 사각형 하나 → 아래 구간 x 780~888이 빨간 칠에서 빠지고 안전으로 판정 가능 |

## 2. 고친 것 (패치 `safearea-lower-band.patch`, 4개 파일)

| 파일 | 바뀐 점 |
|---|---|
| `src/lib/safeArea.ts` | 사각형 하나를 구간 목록 `SAFE_SEGMENTS`(위 288~840·120~888 / 아래 840~1248·120~780, 세로 [top, bottom))로 바꿈. `boxInSafeArea`(상자가 걸치는 **모든** 구간의 가로 한계를 함께 지킴 — 840 경계를 넘는 자막 포함), `pointObscured`, `safeOverlayZones`(빨간 칠 사각형을 같은 구간에서 만듦), `captionBox`, `maxCaptionWidth`(이 높이의 가운데 정렬 자막 최대 너비) 추가. `captionInSafeArea(y, size, width?)`는 width를 주면 가로까지 봄. `SAFE_AREA`는 없앰(쓰는 곳은 scene.ts뿐) |
| `src/lib/render/scene.ts` | `drawSafeArea`가 `safeOverlayZones(W, H)`를 그대로 칠함 → 아래 구간 오른쪽 띠가 x 780부터. 안내 글자 위치는 `SAFE_BOTTOM + 20`(값 같음) |
| `src/components/views/RenderView.tsx` | 세로가 안전할 때 안내에 「이 높이에서는 자막 너비가 Npx(약 M글자)보다 넓으면 오른쪽 버튼에 가려요」 추가(`maxCaptionWidth`). 세로 경고 문구·버튼은 그대로 |
| `tests/safeArea.test.ts` | 3개 → 8개 |

바꾸지 않은 것: 자막 그리기, 기본 `captions.y`, MP4 출력(`opts.safe`는 미리보기 전용), 장면 배치.

## 3. 해시 (SHA-256)

| 파일 | 고정 커밋 244cf19df | 패치 뒤 |
|---|---|---|
| `src/lib/safeArea.ts` | `1586fc06…be81` | `f6187b78b539c751eab29dbcb83d3e21b32ca02daa4f1fc9dca6cd5495d94169` |
| `src/lib/render/scene.ts` | `acbb2dcc…87cc` | `6b5c380ab1f1bc1d9264e431fec044bb74f0be428ade3d2906eb684ba5bddec3` |
| `src/components/views/RenderView.tsx` | `d72c1446…5a4d` | `4495d9d8bf9afb4945f605ebfd3bf1b80cee025d2b04ee72da19ba0be1fcba99` |
| `tests/safeArea.test.ts` | `65cffbaf…f530` | `0521f168afc732a1ba415b631e3408af8fad521bc35546d095538b442f45e171` |
| `safearea-lower-band.patch` | — | `87860c2354d6fe8b97435323e6ffa4284434bd1eccf5405238b92ede308f87a9` |

적용: 저장소 루트에서 `git apply --directory=shorts-onestop-studio safearea-lower-band.patch`. 지금 작업 트리에 `git apply --check`(쓰기 없음) 통과.

## 4. 검증 (격리 사본)

| 항목 | 결과 |
|---|---|
| `node --test tests/safeArea.test.ts` | **8/8** — 두 구간 값, 아래 구간 x 780·800·850·887 × y 840·1000·1247 가림(779는 안 가림), 위 구간 780~887 안 가림·888 가림·상자 right 888 통과/889 실패, 840 경계: bottom 841 상자는 아래 한계 적용·bottom 840은 미적용, 빨간 칠과 판정이 전 화면 격자(6×8px)와 경계점 8개에서 일치, 최대 너비 아래 480·위 696·세로 밖 0, 기존 세로 판정(380·520 가림, 최소 719) |
| `npm test`(고정 커밋 package.json 목록) | **171/171**. 처음 1건 실패(「출처 문자열이 상세페이지 송신 코드와 같다」)는 옆 폴더 `shop-detail-page/lib/shortsLink.ts`를 읽기 때문(사본에 없음) — 같은 커밋의 그 파일만 꺼내 두고 다시 돌려 통과. 이번 수정과 무관 |
| `tsc --noEmit -p .` | **0**. 실제 `shorts-onestop-studio/node_modules`를 연결 폴더(정션)로 잠시 붙여 실행하고 연결만 뗌(실제 폴더 그대로) |
| 저작권 고지 `apply-source-notice.mjs --check shorts-onestop-studio` | 고칠 곳 0 |

## 5. 한계

- 화면 확인 안 함(개발 서버 금지). 빨간 칠은 판정 함수와 일치함을 시험으로만 확인.
- 자막 실제 너비는 글자마다 다르고 미리보기 화면은 자막 문장을 미리 모르므로, 화면에는 「이 높이의 최대 너비·약 글자 수」만 안내한다. 글자 수는 `(최대 너비 − 70) / 글자 크기`로 어림(띠형 기준, 단어 강조형은 좌우 여백이 달라 어림).
- `tests/safeArea.test.ts`는 공용 `package.json` 시험 목록에 아직 없다(그 파일은 다른 세션 미커밋).
- 새 시험은 고정 커밋의 `safeArea.ts`에서는 불러오기 단계에서 실패한다(구간 함수가 없음). 옛 코드의 잘못(아래 x 780~888 안전 판정)은 §1 표로 설명.
- 통합(적용·커밋)은 Master, 독립 검수는 CX-QA-01.

## 6. 격리 사본

`D:/PDS/_tmp/mov-onestop-safearea-fix/`(`base`=고정 커밋 원본, `work`=수정본+git 기준점, `shop-detail-page/lib/shortsLink.ts`=시험용, `full-test.log`, 패치 원본). 정션은 이미 뗐다. 정리는 Master 확인 뒤.

비용: 없음.
