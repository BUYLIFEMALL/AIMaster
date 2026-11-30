# 프런트 1·2번 검수 후보 — 모바일 머리글 + 태블릿 빠른 메뉴 (2026-11-30, CC-B2B-FRONT-IT12-01)

- 채택: Master msg_9b2ac524e582 「운영 고정 96513c49에 4경로를 함께 검수 후보로 채택, 독립 검수로. 빌드·배포·버전 변경 없이 고정 패치와 기록만 유지」.
- 근거와 의존 대조: `.ai/results/B2B-FRONT-MOBILE-QUICKBAR-ISOLATION-20261130-CC-B2B-FRONT-IT12-01.md`
- 격리 사본(IT12): `D:/PDS/_tmp/B2B-IT12-FRONT-MOBILE-QUICKBAR/{base,candidate,review}`

| 트리 | 지문 | 파일 |
|---|---|---|
| 기준 = 운영 v1.19 | `96513c49741103e6b89fe26a0f0405c1bf2e5d38` | 750 |
| 후보 | `06d8da3ea8a2c0a200b99af651c63f80b11ca921` | 751 |
| 검수 사본(후보 + 시험 2개) | `070ff8b82edbcbfecbda807731524453e5183077` | 752 |

## 다시 만드는 법

1. 운영 기준 트리 96513c49를 준비한다. E12 핸드오프 `full/e12-base-v118-d35ad4b1.zip`에 E12 11경로와 M12를 더하면 된다(E12 README 참고).
2. `git -c core.autocrlf=false apply -p2 front-4paths.patch`(4 files: +277/−48). autocrlf를 켜면 CRLF로 바뀌어 지문이 달라진다.
3. 트리 지문은 `core.autocrlf=false`로 `add -A -f` 한 뒤 `write-tree`로 계산한다.

## 시험(설치 없음, `NODE_PATH`=공유 `mall-builder/node_modules`, Node v26.13.1)

| 대상 | `tests/quick-bar-narrow.test.mjs` + `tests/quick-bar.test.mjs` | 로그 |
|---|---|---|
| 후보 | 16/16 통과 | `test-run.log` |
| 기준 | 8/16 실패(수정을 잡음) | `test-run-base.log` |

## 독립 검수에서 볼 것(제안)

- 정적: 4경로 외 변경 0, 운영 lib 3개·`(shop)/layout.tsx`와 같은지, 서버·DB 0
- 시험: 위 2개를 다시 돌린다
- 배포 뒤(별도 승인): 운영 샘플몰 `https://aimaster-b2b.buylife.xyz`에서 비로그인으로 본다. 320·375·390·767px에서는 가로 넘침, 하위 메뉴 열기·닫기, 상품 링크 이동을 본다. 1379↔1380px에서는 빠른 메뉴 상태와 포커스를 본다. 편집기 미리보기에 빠른 메뉴 단추가 없는지도 본다
