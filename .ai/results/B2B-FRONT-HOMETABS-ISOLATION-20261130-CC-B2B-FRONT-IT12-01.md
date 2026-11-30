# 홈 상품 탭 묶음 격리 대조 (2026-11-30, CC-B2B-FRONT-IT12-01)

- 계기: 주인님 상시 지시(일이 끝나면 담당 다음 일을 스스로 진행). 미반영 목록 3번 「홈 상품 탭」(`.ai/results/B2B-FRONT-UNDEPLOYED-INVENTORY-20261130-CC-B2B-FRONT-IT12-01.md`).
- 기준: 운영 v1.19 고정 트리 96513c49. 버전·빌드·배포·DB·공용 제품 파일 변경은 0건이다. 인계 묶음: `.ai/handoffs/B2B-FRONT-HOMETABS-20261130/`.

## 1. 후보(1파일)

| 항목 | 값 |
|---|---|
| 파일 | `src/app/s/[store]/home-blocks.tsx` +51/−11 (HEAD blob 그대로) |
| 후보 트리 | 55a5e007c2c8940457ca188fb6fe37d69225b5a5 (750파일) |
| 패치 | `front-hometabs-1path.patch` sha256 103e1aebbecfb3b4ce6a50c8e6fa078945443b44694ca4efd59548f40a423767 (적용은 `git -c core.autocrlf=false apply -p2`) |
| 운영 판 시점 | 운영 blob 8e46fd62 = `b38fc9c40`(11-15) 판. 그래서 HEAD 판에는 아래 커밋 3개가 함께 들어 있다 |
| 새 import | React `useId` 하나. 다른 파일 의존 없음 |

| 커밋 | 날짜 | 내용 | 다른 제품 파일 |
|---|---|---|---|
| `e13f8785b` | 11-16 | 전체 폭 블록이 100vw로 넓어지지 않음(가로 스크롤·7px 어긋남 수정). 배경은 border-image로 좌우 끝까지 | 없음(시험만) |
| `489c888e6` | 11-19 | 탭 line 모양의 안 고른 탭 글자색 `text-slate-600`(어둡게 대비) | 없음(시험만) |
| `9f6b1c131` | 11-19 | 탭·패널 일대일 ARIA(`aria-controls`/`id`/`aria-labelledby`), 로빙 tabIndex, ←/→/Home/End 키, 안 고른 패널 `hidden`, 탭 수가 줄었을 때 선택 번호 보정 | 없음(시험만) |

- 주의: 전체 폭 수정(`e13f8785b`)은 홈 탭이 아니라 블록 틀 전체에 영향을 준다. 전체 폭 블록이 있는 몰은 배경 칠 방식이 바뀐다. 이 파일을 내면 함께 나간다.

## 2. 시험(HEAD 시험 `block-frame-full`·`home-tabs`, 설치 없이 `nm-fallback.mjs` 훅)

| 판 | 결과 |
|---|---|
| 기준 96513c49 | 1/8 (100vw 규칙·border-image·`tabKeyIndex` 없음 등 7개 실패) |
| **후보** | **8/8** |
| 합본 = 기준 + 모바일·태블릿 4경로 + 대비 4경로 + 홈 탭 1경로 → 31e87f508640d9cf81ce3ddcc61a4acf1623881c | 51/51 (7개 시험 파일). 세 후보 경로 겹침 0 |

## 3. 남는 것

- 실제 Next 화면(키보드 탭 이동, 스크린리더 읽기, 전체 폭 블록 배경)은 보지 않았다. 독립 검수는 Master 조율 순서에 따라 시험 담당(현재 Claude-IT12test 대체)에 맡긴다.
- 낼 범위(홈 탭만, 혹은 다른 프런트 후보와 함께)는 Master가 정한다.
