# MOV-20261119-01 3단계 — 원스톱 v1.60 붙이기 링크 켜기·거부 검수 (CC-MOVIE-01, 2026-11-22)

- 근거: CC-ECOM-01 Ready msg_70a7cebffe37(운영 DB `shop_product_videos` RLS·정책 2개, `shop-detail-page-ouugrcorl` Ready). 주인님 4단계 「진행해」 승인.
- 코드 `ce035b8c4`: `PRODUCT_INBOX_ENABLED=true`, 시험 기본값(켜짐·enabled=false면 숨김), v1.60. 시험 126·tsc 통과.
- 배포 `shorts-onestop-studio-6ih5u1eyq` Ready(빌드 1회, 팀 빌드 0건 확인 뒤), DB v1.60, `icn1`, robots.txt·ai.txt 200. 대기 3건 함께. 문서 `PENDING_DEPLOYS`·`HANDOFF`·비교표 커밋.

## 시험 계정(buylifemall@naver.com) ego lite 검수 — 받는 화면 GET
| 경우 | 결과 |
|---|---|
| 남의 링크(관리자 프로젝트 c87102ac·KFxAhTxQ9sI) | 「영상을 찾을 수 없습니다.」 붙이기 버튼 없음 — PASS |
| 본인 프로젝트·상세페이지 출처 아님·예약 없는 비공개(c65b750c·TH6NxZzJIcA) | 「상세페이지에서 만든 쇼츠가 아닙니다.」 버튼 없음 — PASS(출처 검사가 먼저 걸림, 비공개 단독 거부는 시험 `productInbox`·이커머스 시험 범위) |
| 주소 형식 틀림 / 값 없음 | 「주소가 올바르지 않습니다.」 — PASS |
| GET만 4회 뒤 `shop_product_videos` 행 | 0 — PASS |

## NOT_RUN
- 정상 붙이기·중복: 시험 계정에 「상세페이지 상품 쇼츠 + 유튜브 업로드」 프로젝트가 0건(13개 중 업로드 1건은 출처 없음·비공개). 만들려면 회원 키 AI 대본·음성 생성(소액) + **시험 채널에 실제 유튜브 업로드(외부 공개 동작)**가 필요 → 주인님 결정 대기.
- 비용: 빌드 1회(승인 범위). AI 호출·업로드 0. push 0.
