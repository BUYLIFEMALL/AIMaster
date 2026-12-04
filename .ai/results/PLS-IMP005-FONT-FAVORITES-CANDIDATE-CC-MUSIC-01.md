# 플레이리스트 IMP-PLS-005 썸네일 한글 폰트 즐겨찾기 — 격리 후보 (CC-MUSIC-01, 2026-12-04)

- 배정: Claude-master `msg_06dfee66556e`(가번), 진행 확인 `msg_0faa153a52fe`. 대상 `playlist-channel-studio`(운영 v1.45). 공유 작업 폴더 수정 0, 빌드·배포 0.

## 바뀐 동작
- 썸네일 탭 「글꼴」 선택 칸 옆 ☆ 버튼: 지금 고른 글꼴을 즐겨찾기에 넣거나 뺀다. 즐겨찾기가 있으면 목록 위에 「⭐ 즐겨찾기」, 아래에 「전체 폰트」 묶음으로 보여 준다(없으면 예전 목록 그대로).
- 저장은 회원 브라우저(localStorage `pcs.thumbFontFavorites.v1`)에만 — 서버·DB 저장 0. 저장소가 막힌 브라우저에서도 화면은 그대로 동작(그 화면에서만 유지). 첫 그리기 뒤에 읽어 서버 화면과 어긋나지 않게 함. 최대 10개, 모르는 글꼴 id는 버림.

## 파일(4)
- 수정: `src/components/studio/ThumbnailTab.tsx`(import 2줄, 즐겨찾기 상태 5줄, 선택 칸 + ☆ 버튼), `package.json`(시험 목록에 1개 추가만)
- 새 파일: `src/lib/playlist/fontFavorites.ts`(정리·넣고 빼기·묶기·저장 순수 함수), `tests/font-favorites.test.mjs`(3개)

## 검증
- 기준 `HEAD:playlist-channel-studio` = `ccf65a2b0`, 격리 사본 `D:\PDS\_tmp\pls-font`. 시험 92 → 95 모두 통과, `tsc` 0.
- 단독 패치 `D:\PDS\_tmp\pls-imp005-font-favorites.patch`(sha256 `1b5bf94bb5663725bfaa3abbdd9472d11909c61c14dfa074f88825f5ff7094a9`, `git apply -p1`) — 깨끗한 HEAD 사본 적용 0, 결과 4파일 격리 사본과 동일.
- IMP-PLS-003(.txt, `55c2123ed` 결과 문서)과 `package.json` 시험 목록 한 줄이 겹침 → .txt를 먼저 넣는 경우용 적층 패치 `D:\PDS\_tmp\pls-imp005-font-favorites-on-imp003.patch`(sha256 `ccb079f07d51ccd971d886e24524da4f2b43430eac741dc4f28d445b417d870b`) 별도 제공. HEAD → .txt 패치 → 적층 패치 연속 적용 0, 합본 사본(`D:\PDS\_tmp\pls-both`)에서 시험 99/99·`tsc` 0.
- 실제 화면(☆ 누르기·새로고침 뒤 유지)은 배포 뒤 시험 계정으로 확인할 일(미확인).

## 남은 일
- 반영·배포는 총괄 판단(다음 플레이리스트 배포 묶음, Next.js 16.4.6 후보와 함께 검토). 반영 뒤 격리 사본 `pls-font`·`pls-both`·`pls-txt`는 정션을 먼저 떼고 삭제.

## 비용
- 0.
