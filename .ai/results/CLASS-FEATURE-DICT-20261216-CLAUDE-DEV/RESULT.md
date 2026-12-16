# 프로그램 기능 사전 AI Class 이관 — 결과 (2026-12-16, Claude-dev)

> 단독 결과 문서. 로컬 이력 9건(작성자 Claude-dev)의 내용과 종료 상태를 원격에 올릴 수 있게 한 곳에 정리했다. 계정 이메일·비밀값은 넣지 않았다.

## 지휘·승인

- 직접 담당: Codex-classmaster · 운영 순번: Codex-master · 시험: Codex-classtest
- 주인님 승인: 이관 계획, 「v1.01 · 로그인 필수」, 운영 반영 1~4(재검수 반영 / 저장소·Vercel 새 프로젝트·배포·DB 전환 / 메인 03 반영 / 빌드 비용), 메인 묶음 순번 진행

## 종료 상태 (모두 완료)

| 번호 | 항목 | 결과 |
|---|---|---|
| 1 | 새 앱 `class-feature-dict/` (v1.01, 로그인 필수) | 로컬 커밋 8bd6669a8, 46파일. 원격 후보는 Master가 b894b35d2로 준비 |
| 2 | Vercel 새 프로젝트 `class-feature-dict` | 빌드 1회 dpl_6JVRQBc4c42YEV8zYeNTu165PGRW Ready, 도메인 class-feature-dict.buylife.xyz |
| 3 | 공용 DB `programs`(slug aimaster-class) 1행 | app_url → https://class-feature-dict.buylife.xyz, version v1.00 → v1.01 (조건부 변경, 1행, 다시 읽어 일치) |
| 4 | 메인 사이트 옛 주소 전환 (순번 1216-MAIN-FEATDICT-03R2) | 고정 R3 + 결합 9파일, 후보 1회 dpl_BdViDtaJTkHHbbvHheiBcPhEiTbK → 검증 뒤 그 ID만 promote |
| 5 | 작업 중 표 점유 줄 | 운영 완료로 해제 |

## 새 앱 요약

- 권한 판정: 정지 → 관리자 → 핸드폰 → FREE → 구독 → 개별 부여 → 등급+사용기간 (서버 키로 조회), 비로그인은 메인 로그인으로 307
- AI 질문 `/api/ask`: 권한 확인 → 입력 검증 → 회원 본인 Anthropic 키만 사용(키 없으면 등록 안내)
- 화면: 밝은 2단(248px 사이드바, 모바일 서랍), 기능 카드 150개, 저장공간 위젯 한 줄, 0번 규칙 고지(NOTICE·ai.txt·robots.txt)
- R3 보완: 검색 결과 0개일 때 질문 칸으로 이동, 서랍 초점 가두기, 넓어지면 서랍 닫기

## 운영 확인 결과 (www.buylife.xyz)

- `/references/aimaster-class` → 307 https://class-feature-dict.buylife.xyz/ (쿼리 유지)
- 하위 경로 404, 옛 질문 API POST 401 JSON(새 앱으로 넘기지 않음)
- `/references`에서 옛 「프로그램 기능 주문 사전」 카드 숨김, `/class` 카드는 새 주소
- 가입·카테고리·관리자 넘김, robots.txt·ai.txt 기존대로
- 새 주소: 비로그인 307, 질문 API 401, 시험 계정 로그인 뒤 권한 통과·질문 1회 정상

## 되돌리기

- 메인: `www.buylife.xyz` → dpl_FhtVd4Ww6vPSch7JbNHkFq6petwS (R2)
- DB: aimaster-class 행을 app_url https://www.buylife.xyz/references/aimaster-class, version v1.00으로

## 남은 일

- Git 원격 반영: Master 순번(UI R14 뒤)
- 로그인 왕복 화면 위치 유지 보완안: 격리 검토 중, 후보·증거만 classmaster에 따로 제출 예정

## 비용

Vercel 빌드 2회(새 앱 1, 메인 1), 검수용 AI 질문 1회(시험 계정 본인 키). 모두 승인 범위 안.
