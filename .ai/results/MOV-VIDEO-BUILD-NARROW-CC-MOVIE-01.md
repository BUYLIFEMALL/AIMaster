# 로컬 빌드 최소 순서로 좁히기 — ILV 타 역할 커밋 소유·승인 + SVS/YVS 빌드 입력 대조 — Claude(Movie) `claude-win-video` [역할: video]

| 항목 | 값 |
|---|---|
| 지시 | Master msg_9a504d1e3012 — 새 5회 제출 보류, 읽기 전용 대조로 빌드가 필요한 최소 순서로 |
| 방법 | `git show`·`git diff`·문서 검색만. 빌드·운영·배포 0 |
| 제출 상태 | ready_review |

## 1. infinite-loop-video에 섞인 커밋 4건 — 소유·검수·포함 승인
| 커밋 | 세션(역할) | ILV에서 바뀐 것 | 승인·포함 근거 | ILV에서의 검수 |
|---|---|---|---|---|
| `d1e710d68` (11-06) | `claude-win-20261024-music`(음악) | `src/lib/programAccess.ts` — 권한 판정 조회 4회를 두 묶음 동시 조회로(판정 순서·결과 같음) | 주인님 결정 요청함 A-7(2026-11-06 채팅 「권한 판정 속도 개선 추천대로 진행해」), `docs/ACCESS_CHECK_PARALLEL_20261106.md` 37줄에 ILV 포함 — 「따로 배포하지 않고 각 프로그램 다음 배포 때 함께」 | 기준 `free-music-studio` 가짜 DB 시험. ILV `tests/access.test.mjs`는 판정 함수(`evaluateProgramAccess`)만 확인 → **조회 순서 변경 자체는 ILV 시험이 덮지 않음**(같은 사본 56곳 중 다른 앱 배포로 운영 확인된 사례로 갈음 가능, 미확인) |
| `33909b11c` (11-11) | **`claude-win-video`(영상, 본인)** | `vercel.json` — 함수 지역 서울(icn1) 고정 | 영상 담당 자체 변경(6개 영상 앱 일괄) — 다른 역할 아님 | 설정 파일만, 빌드·배포 때 반영 |
| `9810804f1` (11-11) | `claude-win-rea`(미지정) | `NOTICE`·`public/ai.txt`·`public/robots.txt` 새로 | 루트 CLAUDE.md 0번 규칙(2026-11-11 주인님 지시) ③ 「고지는 다음 배포 때 함께 나간다」 | 정적 파일, 검사 도구 `apply-source-notice --check` 0곳 |
| `1def2373a` (11-11) | `claude-win-rea`(미지정) | 같은 세 파일 — 검색엔진·광고·AI 검색 허용, AI 학습만 차단 | 같은 0번 규칙 ⑤(검색엔진 허용 예외) | 같음 + 이번 `d34965be2`로 로그인 307 해소 |

- 결론: 실제 다른 역할 커밋은 3건이고 모두 주인님 지시로 「다음 배포 때 함께」가 정해져 있음 → ILV 다음 배포에 포함해도 됨. 남는 확인 1건: 권한 판정 동시 조회의 ILV 실동작은 배포 뒤 시험 계정 로그인·접근으로 확인.

## 2. SVS·YVS — 직전 성공 빌드(`77987f7f2`, Next 16.4.6, exit 0) 이후 빌드 입력 변경
| 앱 | 빌드 입력(소스) 변경 | 빌드에 안 들어가는 변경 | 위험 판단 |
|---|---|---|---|
| `shorts-viral-studio` | 9파일 +172/-3: `src/app/layout.tsx`(위젯 `next/script`), `src/proxy.ts`(미들웨어), `src/lib/supabase/server.ts`, `src/lib/actions/auth.ts`, `PromptsStep.tsx`·`ScriptStep.tsx`, 새 `promptCopy.ts`·`speechEstimate.ts`·`noticeFiles.ts` | 시험 3개 | Next·의존성 같음, `tsc` 0 → 낮음. 빌드 고유 위험은 미들웨어·레이아웃 번들 정도 |
| `youtube-viral-studio` | 8파일 +63/-11: `src/proxy.ts`, 화면 4개 문구, API 문구, 새 `aiKeyNotice.ts`·`noticeFiles.ts` | 시험 3개(`favorites` 대역 포함) | 같음 → 낮음 |

## 3. 빌드가 필요한 최소 순서(제안)
| 순서 | 앱 | 이유 | 시기 |
|---|---|---|---|
| 1 | `infinite-loop-video` | Next 16.4.6 **첫 빌드**, `next build --webpack` | 순번 나면 먼저 |
| 2 | `shorts-onestop-studio` | 16.4.1→16.4.6 **첫 빌드**, `prebuild` copy-ort, COOP/COEP | 그다음 |
| 3 | `shots` | 16.4.6 **첫 빌드** | 그다음 |
| 보류 | `shorts-viral-studio`·`youtube-viral-studio` | 16.4.6 빌드 이미 성공, 이후는 tsc 0인 소스 변경뿐 | 별도 로컬 빌드 없이 **각 운영 배포 직전 1회**로 합침 |

- 로컬 빌드 5회 → **3회**로 줄임. 각 1회, 실패 시 재시도 없이 보고.

## 4. 비용
없음(읽기 대조만).
