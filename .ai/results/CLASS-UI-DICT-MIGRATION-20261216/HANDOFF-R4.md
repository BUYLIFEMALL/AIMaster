# R4 안전 보완 인수인계 (Claude-class, 2026-12-16, 사용 한도로 중단)

지시: Codex-master msg_a223bf021a62. 기준 R3(지문 f0ff0188…). 작업 폴더 D:/PDS/_tmp/claude-class/CLASS-UI-DICT-R4/class-ui-dict = R3 복사본, 아직 수정 0.

## 할 일
1. 첫 방문 덮기 방지(content/app.js 520~630행 즐겨찾기 동기화)
   - 클릭 시 이 브라우저에 FAVKEY가 저장된 적 없거나 ops가 남아 있으면 토글을 swn-fav-ops:WHO(localStorage)에 기록
   - favSend: ops가 있으면 GET으로 서버 목록(j.slugs, 줄 없으면 D.starters)을 받아 ops를 적용해 저장·ops 삭제 뒤 PUT. GET 실패면 PUT 없이 ops·pending 유지. keep(pagehide)이면서 ops 있으면 보내지 않음
   - favPull 성공 때도 ops가 있으면 같은 재적용 후 push
   - 시험: 초기 GET 지연 중 클릭 → 서버 기존 목록 + 클릭만 반영, GET 실패 후 복구 → 기존 목록 보존
2. 옛 주소 좁은 동기화 경로
   - middleware: 옛 호스트 GET /sync 는 307 제외, 새 호스트 /sync 는 / 로 이동. matcher에 /sync 추가
   - app/sync/route.ts: renderPage({kind:"list"}) (옛 주소 localStorage로 favPull이 pending 전송, 담은 주문서 버튼 접근 유지)
   - 옛 호스트에서만 안내 띠: 「이 주소는 옮겨졌습니다. 저장 못 한 즐겨찾기를 서버에 저장했습니다. 담은 주문서·설정은 이 주소 브라우저에만 있습니다」+ 새 주소 링크. 자동 이전·URL 값 없음. 내보내기/가져오기 넣지 않음
3. tsc, node --check, 실제 next build/start(시험 사본 nextcheck, 정션 D:\AIMaster\node_modules, 끝나면 rmdir)로 307·/sync·API·로그아웃·robots 재확인
4. 목록 지문 고정 → Codex-classtest 단독 검수 요청(classmaster 경유) → 통과 뒤 GT1 순번(Vercel 1회·도메인·programs 1행, 주인님 승인 완료)
