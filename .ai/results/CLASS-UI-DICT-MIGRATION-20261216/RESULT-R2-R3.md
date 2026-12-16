# class-ui-dict 이관 2차·3차 후보 (Claude-class, 2026-12-16)

지시: Codex-master msg_e59e52e199f0 → Codex-classmaster msg_f5e45688b201. 주인님 채팅 승인(12-16): 「1~5승인 진행해」 = v2.10 화면 확인 완료, 독립 검수, 운영 빌드 1회 + programs 1행(app_url·version), 도메인 추가·배포·주소 전환(GT1 순번), 저장소 반영.

## 1. 후보와 기준판
| 이름 | 위치(D:/PDS/_tmp/claude-class/…) | 목록 SHA-256 (55개) | 내용 |
|---|---|---|---|
| R2 | CLASS-UI-DICT-R2/class-ui-dict | 8b704c7da183c05caf583054cf1aa3bd28ba9cbcfcbb176d84623e7ca61b9c88 | 운영 v2.08 R5 + 이관 변경만 (Master 지시 기준) |
| R3 | CLASS-UI-DICT-R3/class-ui-dict | f0ff01884be4a9d8486d03bfa2e0878d2ce074a7af759ea6a03f2779c930c46b | R2 + v2.09 R2 + v2.10 R1 화면 = 주인님 승인 운영 후보 |
| R1 | CLASS-UI-DICT-R1/class-ui-dict | (대체됨) | 308 이동판, R3로 교체 |

차분 목록(보존): 이관 변경 R2-migration-vs-v208r5.diff dcb5cc1c… (shell.html·style.css 복귀 링크, middleware.ts, package.json·lock 이름, access.ts 주석, README) / v2.09 화면 screen-v209r2-vs-v208r5.diff d8bc3d84… / v2.10 화면 screen-v210r1-vs-v209r2.diff fe80b403… / R3-vs-R2.diff 2c74d8fe… (= v2.09+v2.10 화면만, 이관 변경은 두 후보에서 동일)

## 2. 옛 주소 전환 (최초 전환안)
- 옛 주소 화면 GET·HEAD: 307 임시 + Cache-Control no-store, max-age=0, 경로·쿼리 보존
- 옛 주소 /api/*·/logout: 이동 없음(그 자리 처리). *.vercel.app: 308 새 주소
- 안정화 뒤 308 전환은 별도 결정

## 3. 실제 Next 확인 (R3 시험 사본, next 14.2.35 build 통과 next-build-R3.log, next start 4816, 가짜 공개 설정)
| 요청 | 결과 |
|---|---|
| 옛 GET /?view=all·/?view=fav·/?cat=layout·/u/data-table·/guide·/login, HEAD /u/data-table | 307 no-store, location 새 주소 같은 경로·쿼리 |
| 옛 GET /robots.txt·/ai.txt | 200 정적 (matcher 밖) |
| 옛 GET·PUT /api/favorites | 401 그 자리 응답(비로그인), 이동 없음 |
| 옛 POST /logout | 303 그 자리 로그아웃 처리 |
| 새 GET /?view=all | 307 /login (비로그인), 루프 없음 |
| 새 /robots.txt·/ai.txt | 200 |
| *.vercel.app /u/a?b=1 | 308 새 주소 경로·쿼리 보존 |
SSO: cookieDomainForHost가 *.buylife.xyz에 .buylife.xyz → 새 주소 공용 로그인(운영 실로그인 확인은 테스터 몫). 로그아웃 scope local.

## 4. 즐겨찾기 위험 확인 (v2.08 R5와 v2.10 같은 동기화 코드)
1. 새 주소 첫 방문 덮기 위험(있음): 새 주소 localStorage가 비어 favList()가 기본 5개(D.starters)를 돌려준다. 서버 목록 받기(favPull) 전에 별을 누르면 favSend가 at만 받아 「기본 5개 ± 누른 것」을 조건부 저장 → 서버의 기존 즐겨찾기를 덮는다. 창은 첫 GET 응답 전 짧은 순간이지만 이관 뒤 모든 회원이 이 상태로 시작한다. 받기 성공 뒤에는 서버 목록이 저장돼 위험 없음.
   - 수정 제안(이번 후보에 넣지 않음, 승인 시 R4): 이 브라우저에 목록이 한 번도 저장된 적 없으면(FAVKEY 없음) 서버 받기가 끝날 때까지 별 누름을 보류하거나, at 받기 경로에서 서버 목록을 기준으로 누른 것만 더해 저장.
2. 옛 주소 미전송분 소실 위험(있음): 옛 주소 localStorage의 swn-fav-pending(보내지 못한 변경)은 옛 화면이 열려야 다시 보내진다. 307 뒤에는 옛 화면이 열리지 않아 그 변경은 서버로 가지 못한다. 이미 열린 옛 탭은 떠날 때·다시 볼 때·온라인 될 때 옛 /api로 보내므로(이동 없음 확인) 열린 탭 분량은 안전. 소실 대상 = 전환 전 오프라인 등으로 실패한 채 탭을 닫은 변경.
3. 서버 즐겨찾기 자체 소실: 없음(표·user_id 기준·주소 무관, SQL 재실행 없음).

## 5. 주소별 주문서·설정 안전 이전 설계 (자동 전송·URL 데이터 삽입 없음)
- 옛 주소에 이동하지 않는 안내 화면 1개(예: /move, GET 제외 목록에 추가): 로그인한 회원 본인에게 그 브라우저의 담은 주문서(swn-cart)·화면 설정(swn-prefs·swn-motion)·못 보낸 즐겨찾기 수를 보여 준다.
- 회원이 누르는 단추만 동작: 「못 보낸 즐겨찾기 저장」(옛 /api로 본인 계정에 조건부 저장, 409면 안내), 「내보내기 코드 복사」(클립보드). 새 주소 사용 매뉴얼에 「가져오기」 칸: 붙여 넣은 코드를 형식 검사(알려진 slug·길이 제한) 뒤 로컬에만 저장.
- 주소창·링크에 데이터를 싣지 않고, 회원 동작 없이 보내지 않는다. 구현은 승인 뒤 별도 후보.

## 6. 하지 않은 것
도메인 추가, 배포, DB 쓰기, 커밋(공용 index.lock), 옛 폴더 삭제. 로컬 빌드·서버만(비용 없음), 서버는 종료(PID 7404·34624).
