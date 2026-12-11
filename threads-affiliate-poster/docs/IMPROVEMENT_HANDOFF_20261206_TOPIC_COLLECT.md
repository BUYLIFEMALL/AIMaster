# 게시글 주제 수집 — 개선 후보 2건 (2026-12-06, Claude-sns [역할: sns])

근거: Codex-master 독립 검수 msg_6b6cb40aa5df(쇼핑제휴 8848ac17f 합성 검수 5개 영역 통과, 공용 표 세 곳 운영 RLS·본인 행 정책 카탈로그 확인). 상태: **기록만 — 구현·DB 변경·비밀 값 조회 0. 운영 배포 승인 상태 변경 없음.**

## 1. NewsBlur 비밀번호 평문 저장·본인 password 열 조회 권한 (공용 개선 후보)
- 현황: `newsblur_accounts.password`가 평문. 본인 행 RLS라 다른 회원은 못 읽지만, 로그인 회원 본인 세션(anon key)으로 password 열을 읽을 수 있어 화면 스크립트 주입 등이 생기면 노출 범위가 됨.
- 같은 표를 쓰는 프로그램: ai-auto-blog cardnews-studio insta_auto_poster naver-cafe-poster naver-cafe-recruit real_estate_sales shots threads threads-affiliate-poster tistory-auto-blog wp-blogger-auto — 한 프로그램만 바꾸면 나머지가 깨지므로 함께 바꿔야 함.
- 두 앱(이상) 호환 가능한 서버 전용 저장 방식(안):
  1. 열 권한: `password` 열의 select·update를 authenticated·anon에서 회수하고, 비밀번호 읽기·쓰기는 서버 동작이 서비스 롤로 `user_id` 조건과 함께만 수행(기존 username 조회는 회원 세션 그대로).
  2. 암호화 저장(선택): 서버 전용 키로 암호화한 새 칸(예: password_enc)을 추가 → 이행 기간엔 새 칸 우선·없으면 옛 칸 읽기 → 모든 앱 배포 뒤 옛 칸 비우기.
  3. 순서: 공용 읽기 함수 하나(서버 전용) 정의 → 각 앱 교체·배포 → DB 열 권한 회수(마지막). 운영 DB 변경·환경변수(키) 추가는 주인님 승인 필요.

## 2. 공용 safe-fetch: 다른 호스트로 리디렉션될 때 인증 머리글 전파 (공유 도우미 예방 개선)
- 현황: 기준 `tistory-auto-blog/utils/safeFetch.ts`의 safeFetch가 리디렉션마다 목적지는 다시 검사하지만, 호출자가 넘긴 `init.headers`를 다음 요청에 그대로 씀. 호출자가 Authorization·Cookie를 넣으면 다른 호스트로도 전달됨.
- 지금 영향: 주제 수집(쇼핑제휴·쓰레드 후보)은 User-Agent만 보냄 → 현재 노출 없음(예방 개선).
- 안: 리디렉션 목적지의 origin이 처음과 다르면 Authorization·Cookie·Proxy-Authorization 제거(브라우저 fetch 표준과 같은 규칙). 기준 파일만 고치고 `node scripts/check-shared-modules.mjs --sync` → 사본 전 프로그램 시험. 기준 파일 담당(블로그) 확인 필요.
