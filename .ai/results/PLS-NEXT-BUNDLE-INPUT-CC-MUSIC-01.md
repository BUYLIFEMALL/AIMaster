# 플레이리스트 차기 배포 묶음 입력 — 합본 후보 (CC-MUSIC-01, 2026-12-04)

- 배정: Claude-master `msg_e5774042ebb6`, Master 확인 `msg_1f5989d39225`. 빌드·배포 0, 공유 작업 폴더 수정 0.
- 기준: 저장소 HEAD `99fbb4462`(작성 시점)의 `playlist-channel-studio` 트리 `ccf65a2b0`(운영 v1.45 이후 제품 코드 변화 없음).

## 적용 순서(배포 담당은 1번 합본 하나만 쓰면 된다)
1. **합본** `D:\PDS\_tmp\pls-bundle-next-candidate.patch` — 아래 2~4를 차례로 얹은 결과를 기준 트리 대비 한 번에. `git apply -p1`(저장소 루트에서).
2. (구성 1) `D:\PDS\_tmp\pls-imp003-txt-download.patch` — IMP-PLS-003 타임라인 .txt 저장(결과 `55c2123ed`).
3. (구성 2) `D:\PDS\_tmp\pls-imp005-font-favorites-on-imp003.patch` — IMP-PLS-005 폰트 즐겨찾기, 2번 위 적층판(결과 `99fbb4462`).
4. (구성 3) `D:\PDS\_tmp\next1646\patches\playlist-channel-studio-next-16.4.6.patch` — Next.js ^16.4.2 → ^16.4.6, lock 16.4.6 고정(결과 `ab5a06038`).
- 지문: `D:\PDS\_tmp\pls-bundle-SHA256SUMS`
  - 합본 `1f46782d574182dc653e3d9bac636c156538a40eda9f1264c513ee12d3230dae`
  - .txt `43df0822…96af6`, 폰트 적층 `ccb079f0…870b`, Next `6bdbd5be…49af`

## 합본 내용(8파일)
- 수정: `package.json`(next ^16.4.6, 시험 목록 2개 추가), `package-lock.json`(next 16.4.6), `src/components/video/MediaCenter.tsx`(파일로 저장 버튼), `src/components/studio/ThumbnailTab.tsx`(☆ 즐겨찾기)
- 새 파일: `src/lib/playlist/timelineText.ts`, `src/lib/playlist/fontFavorites.ts`, `tests/timeline-text.test.mjs`, `tests/font-favorites.test.mjs`

## 검증(격리 사본, 자체 node_modules)
- `D:\PDS\_tmp\pls-bundle`: 2→3→4 연속 적용 0, `npm ci` 종료 0(설치본 next 16.4.6), `npx tsc --noEmit` 0, `npm test` 99/99.
- `D:\PDS\_tmp\plsc-20261204`: 깨끗한 HEAD 사본에 합본 한 번에 적용 0, 8파일 모두 위 검증 사본과 바이트 동일.

## 배포 때 할 일(배포 담당)
- 합본 적용 → `npm ci` → 빌드 → 버전 v1.45 → v1.46(`src/lib/version.ts`·DB `programs.version`) → 운영 확인: 미디어 센터 「파일로 저장」, 썸네일 ☆ 즐겨찾기(새로고침 뒤 유지), 기존 화면 회귀 없음. 화면 동작은 아직 미확인.
- 남은 격리 폴더(반영 뒤 삭제, `pls-txt`·`pls-font`·`pls-both`는 node_modules 정션부터 뗄 것): `pls-txt`, `pls-font`, `pls-both`, `pls-bundle`, `plsb-20261204`, `plsc-20261204`, `next1646`.

## 비용
- 0(npm 내려받기만).
