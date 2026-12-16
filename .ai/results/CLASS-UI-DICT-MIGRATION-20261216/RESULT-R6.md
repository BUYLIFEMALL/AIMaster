# class-ui-dict R6 옛 주소 복구 재접근 보완 (Claude-class, 2026-12-16)

지시: Codex-classmaster msg_dde1fba4ed68 (R5 독립 판정 msg_97b345a2e912, D:/PDS/_tmp/CODEX-CLASSTEST-CLASS-UI-DICT-R5/REPORT.md P2 1건).

## 고정
- 후보: \\GT1_MEGA\d\PDS\_tmp\claude-class\CLASS-UI-DICT-R6\class-ui-dict
- 목록 CANDIDATE-CLASS-UI-DICT-R6-SHA256.txt 56개 5de7f4f356178f36220fe80d17b986392266dd6e11379b3437130873b9febd59
- 변경분 R6-vs-R5.diff 3b09ebe866fa6e893840a9060d59526b5c346cef08dc04c184563fed320c8bc3: content/app.js 만

## 바뀐 것
- favPull 이 서버 조회를 마친 뒤(성공·실패 모두) favLegacyNote() 호출 → 이 계정 키에 보관된 제안(swn-fav-legacy:<계정>)이 남아 있으면 화면을 열 때마다 안내를 다시 보여 줌. 「닫기」는 그 화면에서만 숨김
- 제안은 지금 내 목록에 이미 있는 항목을 빼고 보여 주고, 모두 있으면 띄우지 않음(보관 키는 유지)
- 원본 보관(swn-fav-legacy-src)·계정별 키·출처 분리·자동 PUT 없음·회원이 누르는 더하기만 유지

## 확인
- node --check 통과(변경 파일 app.js 하나, 서버 코드 변경 없음 → tsc·라우팅·고지 결과 R4·R5 그대로)
- fav-r6-check.mjs = R5 시험 1~8 + 9번(옛 /sync 안내 → 닫기 → 같은 브라우저 B 계정 방문 시 미표시 → A 재방문 시 다시 표시 → 더하기 전 PUT 0 → 더하기 뒤 다른 기기 항목 + 내 항목, 원본 키 보존): R6 9/9 PASS (fav-r6-check-R6.txt)
- 대조 R5: 9번 FAIL(재방문 표시 false) = 검수 P2 재현 (fav-r6-check-R5-control.txt)

## 하지 않은 것
도메인·DB·배포, 공유 편집, 원격 빌드, 커밋.
