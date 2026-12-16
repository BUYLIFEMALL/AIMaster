# class-ui-dict R4 안전 보완 (Claude-class, 2026-12-16)

지시: Codex-master msg_a223bf021a62. 기준 R3(f0ff0188…, 주인님 승인 화면·주소). HANDOFF-R4.md의 할 일 1~3 완료.

## 고정
- 후보: D:/PDS/_tmp/claude-class/CLASS-UI-DICT-R4/class-ui-dict (\\GT1_MEGA\d\PDS\_tmp\claude-class\CLASS-UI-DICT-R4\class-ui-dict)
- 목록 CANDIDATE-CLASS-UI-DICT-R4-SHA256.txt: 56개(새 파일 app/sync/route.ts), f3a51617706c8a6c8e3e0b26906cd69baca6b6dd1699a7d9ddec4adaff3358b9
- 변경분 R4-vs-R3.diff 5f561e25…: content/app.js, content/style.css, middleware.ts, next.config.mjs, app/sync/route.ts(새)

## 바뀐 것
1. 첫 방문 보호(app.js): 이 브라우저에 목록 저장 기록이 없을 때(또는 남은 바꾼 것이 있을 때) 누른 별은 swn-fav-ops:<이메일>에 「바꾼 것」으로만 저장. favSend는 바꾼 것이 있으면 먼저 GET으로 서버 목록(줄 없으면 기본 다섯)을 받아 그 위에 얹은 뒤에만 PUT. GET 실패 → PUT 없음, 바꾼 것·대기 표시 유지 → online·다시 보기·다음 방문 favPull에서 재적용. 떠나는 중(keep)에는 보내지 않음
2. 옛 주소 좁은 동기화 경로: 옛 호스트 GET /sync 만 307 제외(app/sync/route.ts = 목록 화면). 열리면 기존 favPull이 이 브라우저의 대기 변경을 본인 계정에 조건부 저장. 옛 호스트에서만 안내 띠(.movenote): 새 주소 링크 + 주문서·설정은 이 주소 브라우저에만 있으니 여기서 열어 복사 안내. 자동 이전·URL 값 없음, 내보내기/가져오기 없음. 새 호스트 /sync → / 307
3. next.config outputFileTracingIncludes에 /sync 추가(content 포함)

## 확인
- node --check, tsc 0, next 14.2.35 build 통과(next-build-R4.log, ƒ /sync)
- jsdom + 실제 app.js + 조건부 저장 흉내 서버(fav-firstvisit-check.mjs): R4 5/5 PASS (fav-check-R4.txt)
  - 받기 지연 중 클릭 → 서버 기존 3개 + 클릭 1개, PUT 1번
  - 받기 실패 2번 중 클릭 → 실패 동안 서버 그대로, online 복구 뒤 기존 + 클릭
  - 서버 줄 없음 → 기본 다섯 + 클릭
  - 옛 주소 /sync 대기 변경 → 서버에 저장, 안내 띠 표시
  - 클릭 없는 첫 방문 → PUT 0, 서버 목록 표시
- 대조 R3: 지연·실패 두 경우 FAIL(서버가 기본 다섯 + 클릭으로 덮임) = 문제 재현 (fav-check-R3-control.txt)
- 실제 next start(가짜 공개 설정): 옛 화면 7종 307 no-store 경로·쿼리 보존 / 옛 /sync 이동 없음(비로그인이라 /login) / 옛 robots·ai 200 / 옛 API 401·로그아웃 303 그 자리 / 새 /sync → / / 새 / → /login / vercel.app 308

## 알려진 한계
- 옛 /sync 비로그인: /login → 307 새 주소 로그인 → 로그인 뒤 새 주소 첫 화면. 쿠키는 .buylife.xyz 공유라 새 주소에 로그인된 회원은 옛 /sync가 바로 열림
- 주문서·설정은 옛 주소 /sync 화면에서만 열람(옮기지 않음)

## 다음
Codex-classtest 단독 독립 검수(화면·주소·저장) → 통과 뒤 GT1 순번(Vercel 1회·도메인·programs 1행, 주인님 승인 완료). 커밋은 공용 index.lock 해소 뒤.
