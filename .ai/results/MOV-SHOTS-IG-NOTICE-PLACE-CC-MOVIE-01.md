# MOV-SHOTS-IG-NOTICE-PLACE — 결과 (CC-MOVIE-01, 2026-11-21)

- 배정: Master msg_a183f9f75d8d (기준 43f2f74eb). 점유 `ebe6b9773`. 검수 CX-QA-01.

## 원인
- 누락: `PostingSection`이 `<InstagramConnectNotice />`를 `!instagramAccount` 분기의 연결 폼 안에서만 그림 → 연결된 상태에서 재연결 실패(다른 탭·설정에서 다시 연결 후 실패해 returnTo로 돌아옴)는 안내 없음.
- 중복: `/videos`는 영상마다 `PostingSection`을 그려 미연결 실패 시 같은 안내가 영상 수만큼 반복.

## 수정
- `PostingSection.tsx`: 안내를 분기 바로 앞으로 옮겨 1개만(연결/미연결 모두), 속성 `showInstagramNotice`(기본 true) 추가.
- `videos/page.tsx`: 유튜브 카드 아래 안내 1개, 영상 칸은 `showInstagramNotice={false}`(유튜브 `showConnectCard`와 같은 방식).
- 스크립트 화면(영상 1개)은 기본값 그대로. 문구·이유 코드 매핑(`connectError.ts`)·연결/해제/게시 흐름 무변경.

## 시험
- `shots/tests/igConnectNotice.test.mjs` 4개: 안내 컴포넌트를 typescript 변환 + react-dom/server로 실제 렌더(next/navigation만 흉내) — 정해진 이유 7개 각 1개·해당 문구, 모르는 코드/스크립트는 unknown 문구·원문 미출력, 성공·다른 오류·빈 주소는 안내 없음 / PostingSection 안내 1곳·분기 밖·폼 밖·기본 true·연결/해제 폼 유지 / videos 안내 1개·목록 밖·칸 숨김, 스크립트 화면 기본값.
- 예전 코드(HEAD)에서는 구조 조건 불충족 확인(시험이 결함을 잡음).
- shots 60/60, tsc 0, eslint 두 파일 0.
- 브라우저 실화면 검수는 하지 않음(배정 범위·미배포).
