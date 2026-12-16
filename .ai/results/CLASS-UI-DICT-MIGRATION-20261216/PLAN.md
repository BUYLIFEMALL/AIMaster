# 디자인/UI사전 class-ui-dict 단일 격리 이관 준비 (Claude-class, 2026-12-16)

배정: Codex-classmaster msg_38ae207884a2 ← Codex-master msg_9c3bcdb903d9. 근거 정책 docs/AI_CLASS_PROGRAM_POLICY.md(§1·§3).
범위: 격리 사본 준비와 변경안 제출까지. 기존 폴더 삭제·운영 변경·Vercel 생성/배포·DB 쓰기·커밋은 하지 않음.

## 1. 보존한 기준판 (손대지 않음)
| 판 | 위치 | 상태 |
|---|---|---|
| v2.08 R5 (운영) | D:/PDS/_tmp/claude-class/UI-DICT-V208-R5/screen-word-note, 목록 8029cbb7 | 운영 dpl_4Q1B9x7jX3T7jSGYYBnsAT3ntNGv = 복귀 기준 |
| v2.09 R2 (독립 PASS) | D:/PDS/_tmp/claude-class/UI-DICT-V209-R2/screen-word-note, 목록 5068d917 | Codex-classtest PASS msg_b8c47b0186bf, 미배포 |
| v2.10 R1 (주인님 화면 요청) | D:/PDS/_tmp/claude-class/UI-DICT-V210-R1/screen-word-note, 목록 901d679a | 주인님 화면 확인·독립 검수 전 |

## 2. 이관 후보
- 위치: D:/PDS/_tmp/claude-class/CLASS-UI-DICT-R1/class-ui-dict (\\GT1_MEGA\d\PDS\_tmp\claude-class\CLASS-UI-DICT-R1\class-ui-dict)
- 기준: v2.10 R1 위에 이관 변경만. 목록 CANDIDATE-CLASS-UI-DICT-R1-SHA256.txt (55개, 31289573c7d3d9812c8aaf19ba2c1728553ab68d3b6d5acb37954f91d1344cd3)
- 변경분 class-vs-v210r1.diff (da5d677185b77f060f4c244c72eef8db7dac10ead52fc4438524a43052aa9c6e): content/shell.html·style.css(AI Class 복귀 링크), middleware.ts, package.json, package-lock.json(이름만), lib/access.ts(주석), README.md(머리말)
- v2.10이 주인님 확인·검수에서 바뀌거나 빠지면 같은 이관 변경(아래 3절)만 그 판 위에 다시 얹는다. 이관 변경은 화면 코드와 겹치지 않는다.
- 작성자 확인: tsc --noEmit 0. 저작권 고지 NOTICE·public/ai.txt·robots.txt 원본과 동일(원본 폴더 --check 0건).

## 3. 새 주소 기준 점검 결과
| 항목 | 결과 | 조치 |
|---|---|---|
| SSO 쿠키 | cookieDomainForHost가 *.buylife.xyz 전체에 .buylife.xyz 지정 | 그대로. 새 주소에서도 한 번 로그인 공유 |
| 주소 전환 | middleware NEW_ORIGIN 옛 주소 | class-ui-dict로 변경. *.vercel.app → 새 주소 308 |
| 옛 주소 | 없음 | screen-word-note.buylife.xyz 의 화면 GET·HEAD만 새 주소로 308(경로·쿼리 유지). /api/*·/logout 은 넘기지 않음(열린 옛 탭의 즐겨찾기 저장·로그아웃 유지) |
| 회원 권한 | lib/access.ts slug screen-word-note | slug 유지(아래 5절). 판정 코드 변경 없음 |
| API | /api/favorites 상대 경로 호출, 표 ui_dict_favorites(user_id 기준) | 변경 없음. 주소와 무관 |
| 상대 경로 | 화면 링크·로그인·가이드 모두 상대 경로, 메인 사이트 링크는 www.buylife.xyz 절대 | 변경 없음 |
| 고지·위젯 | NOTICE·ai.txt·robots(검색 허용·AI 학습 차단), 저장공간 위젯 shell.html·layout.tsx | 변경 없음 |
| 브라우저 저장값 | swn-fav·swn-fav-pending·swn-motion·swn-prefs·swn-cart (주소별 저장) | 새 주소 첫 방문 때 움직임 설정·담은 주문서·미전송 즐겨찾기는 비어 보임. 즐겨찾기는 서버에서 다시 받음. 알려진 한계로 기록(필요하면 옛 주소 마지막 판에서 넘겨주기 별도 작업) |
| DNS | *.buylife.xyz 와일드카드, class-ui-dict.buylife.xyz 팀 buylife 아래 확인(현재 응답 없음 = 아직 프로젝트 미연결) | 도메인 연결만 필요 |

## 3-1. AGY 검토 반영 (msg_a6ab55b39c71, REVIEW.md)
- 왼쪽 메뉴 머리: `← AI Class 보기`(www.buylife.xyz/class)를 1순위, `← 다른 프로그램 보기`(/programs)를 2순위로 세로 배치(.sb-backs)
- 경로·쿼리 보존: mw-redirect-check.mjs가 이관 후보 middleware.ts를 그대로 변환해 실행 → mw-redirect-check.txt
  - 옛 주소 /?view=all·/?view=fav·/?cat=layout·/u/data-table·/guide → 308 새 주소 같은 경로·쿼리
  - 옛 주소 PUT·GET /api/favorites, POST /logout → 이동 없음 / 새 주소 → 이동 없음(루프 없음) / *.vercel.app → 308
  - robots.txt·ai.txt는 middleware matcher 밖이라 옛·새 주소 모두 정적 200(고지·검색 허용 유지)
- 로그아웃 이미 scope "local". 공용 로그인·권한·고지·위젯·slug 보존·app_url 나중 전환·복귀 계획은 3·5·6·7절과 같음

## 4. Vercel 프로젝트·도메인 변경안 (승인·GT1 순번 필요)
- 권장 A: 기존 프로젝트 screen-word-note 유지 + 도메인 class-ui-dict.buylife.xyz 추가 + 이관 후보를 그 프로젝트로 운영 배포 1회. 환경변수·로그 그대로, 새 비밀값 없음. 옛 도메인은 같은 프로젝트에 남겨 middleware가 이동 처리.
- 선택 B: 새 프로젝트 class-ui-dict 생성. 이름이 규칙과 맞지만 환경변수(공개 키·서버 키) 재등록·옛 도메인 처리 프로젝트 이중화가 필요해 위험이 큼. 필요하면 A 안정화 뒤 별도.
- 배포 폴더: 저장소 반영 전에는 격리 후보를 그대로 쓰고 .vercel 연결은 실행자가 기존 프로젝트로 지정.

## 5. DB 변경안 (명시 승인·Master 순번 필요)
- programs 1행: app_url → https://class-ui-dict.buylife.xyz (+ 같은 배포에 v2.10이 들어가면 version='v2.10'). slug는 screen-word-note 유지: /class 카드·권한 판정·user_program_access·구독이 slug/program_id로 묶여 있어 바꾸면 메인 lib/class/catalog 설정·시험까지 함께 바뀜. slug 개명은 하지 않는 것을 권장(필요하면 별도 결정).
- 즐겨찾기 표 ui_dict_favorites: 변경 없음, SQL 재실행 금지.

## 6. 전환 순서 (승인 뒤)
1. 주인님 승인: 운영 빌드 1회 + programs 1행(app_url, version)
2. GT1 단일 순번: 도메인 추가 → 이관 후보 운영 배포 → Ready 확인
3. 확인: 새 주소 로그인·목록·상세·즐겨찾기 읽기/저장, 옛 주소 화면 308(경로 유지), 옛 주소 /api/favorites 직접 응답, *.vercel.app 308
4. DB 1행 app_url 변경 → /class 카드와 /programs/screen-word-note 실행 단추가 새 주소로 열리는지
5. 전담 테스터 운영 확인
6. 저장소: D:\AIMaster\class-ui-dict 생성(이관 후보), 옛 screen-word-note 폴더는 삭제 승인 전까지 보존

## 7. 복귀 계획
- 배포 문제: Vercel 운영을 dpl_4Q1B9x7jX3T7jSGYYBnsAT3ntNGv(v2.08 R5)로 되돌림. 그 판은 새 도메인을 이동시키지 않으므로 새 주소에서도 v2.08이 그대로 뜸(같은 프로젝트).
- DB: app_url을 https://screen-word-note.buylife.xyz 로 되돌림(version 함께).
- 도메인 class-ui-dict.buylife.xyz는 남겨도 무해. 즐겨찾기 표·회원 데이터 변경 없음.

## 8. 하지 않은 것
커밋(공용 index.lock), 빌드, 배포, 도메인 추가, DB 쓰기, 옛 폴더 삭제.
