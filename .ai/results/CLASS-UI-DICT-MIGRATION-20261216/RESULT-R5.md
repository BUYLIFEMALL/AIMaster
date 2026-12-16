# class-ui-dict R5 저장 충돌·계정 분리 보완 (Claude-class, 2026-12-16)

지시: Codex-master msg_ea28eaa83895 (R4 독립 판정 msg_cb344738a316, D:/PDS/_tmp/CODEX-CLASSTEST-CLASS-UI-DICT-R4/REPORT.md 수정 후 재검수).

## 고정
- 후보: \\GT1_MEGA\d\PDS\_tmp\claude-class\CLASS-UI-DICT-R5\class-ui-dict
- 목록 CANDIDATE-CLASS-UI-DICT-R5-SHA256.txt 56개 d4fcfc8712a6287f4cfb0d83a7c2874a6d0b3b3da64adbe732a10d6138e4a6ff
- 변경분 R5-vs-R4.diff 580a2773…: content/app.js, content/style.css 만(middleware·route·config·API·데이터 R4 그대로)

## 바뀐 것 (content/app.js)
1. 기준 비교 저장: swn-fav-base:<계정> = 이 브라우저가 마지막으로 확인한 서버 목록. 보낼 때 기준 대비 더한 것·뺀 것만 최신 서버 목록에 얹음(favMerge). 409도 같은 합치기 → 다른 기기 변경 보존. 바꾼 것이 없으면 PUT 하지 않음
2. 조회 직렬화: favGet 한 번에 하나(진행 중이면 같은 조회를 함께 기다림), 이미 반영한 at보다 오래된 응답은 버림 → 응답 순서가 대기 조작을 지우지 못함. 대기 표시는 서버 확정 목록 = 지금 목록일 때만 제거
3. 첫 방문: 목록·기준이 모두 없는 브라우저의 첫 클릭 때 보이던 기본 목록을 기준으로 저장 → 같은 별 두 번은 기준과 같아져 순수 취소(서버 그대로, PUT 0)
4. 기준 없는 옛 대기(R5 이전 화면): 자동 저장·삭제 없음. 원본을 swn-fav-legacy-src:<계정>에 보관하고, 이 계정 키에 있던 항목 중 서버에 없는 것만 안내 띠로 제안 → 회원이 「내 즐겨찾기에 더하기」를 눌러야 더함(빼기 없음), 「닫기」는 원본 유지
5. 계정별 저장: 주문서 swn-cart:<계정>, 설정 swn-prefs:<계정>, 움직임 swn-motion:<계정>. 계정 구분 없는 예전 키는 읽기·표시·복사·자동 귀속하지 않고 그대로 둠. 옛 /sync 안내 문구에 이 사실 추가
6. R4의 swn-fav-ops 방식은 제거

## 확인
- node --check, tsc 0. 항목 데이터 변경 없음(321개·문제 0 결과 유지). 주소·이동·/sync·고지는 R4와 같은 파일(실제 Next 확인 R4 그대로 유효)
- fav-r5-check.mjs (jsdom + 실제 app.js + 계정별 조건부 저장 흉내 서버, 합성 계정 A·B): R5 8/8 PASS (fav-r5-check-R5.txt)
  1 첫 조회 지연 중 클릭 → 기존 3 + 클릭, 별 켜짐, 대기 표시 제거, GET 1번
  2 조회 실패 중 같은 별 두 번 → 복구 뒤 서버 그대로, PUT 0
  3 옛 /sync 기준 없는 대기 + 다른 기기 추가 → 서버 그대로·PUT 0·제안 표시 → 더하기 뒤 다른 기기 항목 + 내 항목
  4 같은 브라우저 B: 계정 구분 없는 옛 주문서·A 주문서 안 보임(수 0), 옛 색 설정 적용 안 됨, 원본 키 보존
  5 기준 있는 대기 + 다른 기기 변경(409) → 둘 다 보존
  6 무조작 방문 새 주소·옛 /sync PUT 0
  7 첫 조회 실패 중 클릭 → 실패 동안 서버 그대로, 복구 뒤 기존 + 클릭
  8 서버 줄 없음 첫 클릭 → 기본 다섯 + 클릭, B 줄 불변
- 대조 R4: 2·3·4·5 FAIL (fav-r5-check-R4-control.txt) = 검수 결함 재현(1번 지연 경합은 이 장치에서는 R4도 통과, 검수자 Ego Lite 재현 조건은 조회 두 개 경합 → R5는 조회 직렬화로 원인 제거)

## 하지 않은 것
도메인·DB·배포, 공유 편집, 원격 빌드, 커밋.
