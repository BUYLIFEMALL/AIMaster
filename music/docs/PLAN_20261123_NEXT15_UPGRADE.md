# 플랜: 음악 자동화·AI 음악 스튜디오 Next.js 15 업그레이드 (2026-11-23, Claud(Music) `CC-MUSIC-01`)

> 상태: **✅ 완료(2026-11-23, 주인님 「업그레이드 진행해」)** — `ai-music-studio` v1.18(`42852f9ab`, `ai-music-studio-lt9kp235a`) → `music` v1.64(`281f48a4c`, `music-kixfw5if3`), 빌드 2회. 결과는 각 `AGENTS.md` 맨 끝.
> 처음 상태: 플랜만 — 미구현, 주인님 확인 대기. 대상: ① AIMaster 운영. 작성 중 코드·설치·빌드·배포·유료 호출 0.

## 1. 문제
- 두 프로그램은 Next.js **14.2.35** — GitHub 공개 권고 26건(치명 3·높음 9).
- 치명 3: 윈도우 서버(Vercel이라 해당 없음), 이미지 변환 2(`ai-music-studio`는 v1.17에서 외부 변환 설정 삭제, `music`은 원래 설정 없음).
- 남는 실질 위험: **Server Action CPU 소모**(`GHSA-p3m5-59mp-jv5r` 높음, 우회책 없음) — 15.5.28 이상에서 해결. `music`은 Server Action 파일 14개, `ai-music-studio`는 1개.
- 14 계열에는 고친 판이 없다. 목표 **15.5.29**(backport 최신, 2026-11-23 조회 권고 0건). 16은 변화가 더 커서 이번 범위 밖.

## 2. 범위
| 바꿀 것 | music | ai-music-studio |
|---|---|---|
| `next`·`eslint-config-next` 15.5.29, `react`·`react-dom`·`@types/react*` 19 | `package.json`·잠금 파일 | 같음 |
| `params`·`searchParams`를 Promise로(`await`) | `plannings/[id]`·`remix/new`·`remix/[sourceId]` 페이지 3 | `create`·`compare` 페이지 2, `api/generations/[id]`·`api/webhooks/[provider]` 라우트 2 |
| 동기 `headers()` → `await` | 없음(이미 await) | `lib/access.ts:23` 1곳 |
| Supabase 서버 클라이언트 | 이미 await | 이미 await |
| 없어진 API(`request.ip/geo`·`@next/font`·`useFormState`) | 사용 0 | 사용 0 |

- 동작이 달라질 수 있는 곳: `fetch`·GET 라우트 기본 캐시 꺼짐(우리는 이미 force-dynamic/no-store라 영향 작음), 클라이언트 라우터 캐시 0초(화면 새로고침 빈도), React 19 폼·ref 타입.
- 하지 않는 것: 기능·화면·DB·환경변수 변경, 공용 사본(`lib/ai/suno.ts` 등) 내용 변경.

## 3. 순서 (한 번에 한 프로그램)
1. `ai-music-studio` 먼저(Server Action 1개로 작음): 설치 → 코드 → 시험 54·tsc·eslint 종료 코드·build.
2. 로컬 운영 모드로 로그인 이동·`/create`·`/compare`·웹훅 없는 작업 번호 응답 확인.
3. 배포 → 운영 ego 화면·API 권한 401·웹훅 확인. 문제면 직전 배포로 되돌림 요청.
4. 정상 확인 뒤 `music` 같은 순서: 시험 444+24·build, 기획 상세·리믹스 새로 만들기·원곡 묶음·상태 새로고침·정리 작업 401·웹훅 3종 무해 요청.

## 4. 검수 한계
- 유료 생성은 하지 않는다. `waitUntil` 뒤 저장(웹훅)은 다음 실제 생성 때 확인하거나 매시업 1회를 따로 승인받는다.

## 5. 비용
| 구분 | 항목 |
|---|---|
| 개발·시험 | 없음(패키지 설치·로컬 빌드 무료) |
| 운영자 | Vercel 빌드 2회 — `music`은 미배포 대기 `88711f7f9`도 함께 나감 |
| 선택 | 웹훅 끝단 실측 매시업 1회(Suno 약 12크레딧 + OpenAI 1회) |
| 회원 | 없음 |

## 6. 버전·산출물
- `ai-music-studio` v1.18 · `music` v1.64. 각 `AGENTS.md`·`docs/IMPROVEMENTS.md`·루트 HANDOFF·배포 기록·비교표 버전.
- 0번 규칙 고지 확인(`node scripts/apply-source-notice.mjs --check <폴더>`).

## 7. 담당 밖
- 메인 사이트(루트)와 다른 14.x 프로그램도 같은 권고 대상일 수 있음 — Master께 배정 요청함(`msg_f7e815413d83`).
