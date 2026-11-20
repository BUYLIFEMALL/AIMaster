# video-to-gif v1.34 배포 후보 — 고정 범위·되돌리기·배포 뒤 브라우저 확인 순서 — Claude(Movie) `claude-win-video` [역할: video]

| 항목 | 값 |
|---|---|
| 지시 | Master msg_5bab32bba193(e5c092a3f 국소 검수 수락 — 범위·롤백·미실행 확인 순서만 정리) |
| 현재 운영 | v1.33 — 배포 `video-to-38pox5t03`(2026-11-16 18:27), 코드 기준 `d221de40e`, DB `programs.version`·`extension_version` v1.33 |
| 상태 | 문서만. **빌드·배포·버전 변경 없음** — 주인님 빌드 1회 승인 + Master 단일 배포 순번 뒤 실행 |

## 1. 고정 범위(v1.33 배포 이후 video-to-gif 실제 변경 — `git log d221de40e..HEAD -- video-to-gif`, 문서 제외)
| 커밋 | 내용 | 회원 영향 | 검증 |
|---|---|---|---|
| `9d26cf18d` | 화면 녹화본(중간에 크기 바뀜) 변환이 0바이트 「완료」 → `-reinit_filter 0`, 빈 결과 오류 처리 | **버그 수정(높음)** | 같은 녹화본·운영 wasm 종료코드 1→0, 0B→17.6MB |
| `e5c092a3f` | 두 단계 종료코드 단계별 확인·임시 파일 정리·GIF 최소 구조 검사(A2) | 버그 수정 | 맥미니 격리 8/8·추가 9/9·세 크기 합성 성공(msg_47612936bfbe) |
| `4936c5e72` | 공용 `browser-mp4-encoder` 사본 — 파일로 바로 저장 시 그래픽 가속 멈춤 대체 | 안정화 | 공용 사본 점검 OK(11-16) |
| `2b9a06c9c` | 공용 `browser-mp4-encoder` 사본 — 탭 단위 가속 멈춤 기억 | 안정화 | 9/9(11-17) |
| `d15c93983` | 사용법(`app/guide`) 상세페이지 보내기 문구를 v1.33 계약과 맞춤 | 문구 | — |

- 바뀐 소스 5개: `components/ConverterWorkspace.tsx`, `lib/gifArgs.ts`(새)·`lib/gifArgs.test.ts`(새), `lib/mp4Encoder.ts`(공용 사본), `app/guide/page.tsx`. **확장(`extension/`)·내 PC 렌더러(`local-renderer/`) 코드 변경 없음.**
- `pending-check video-to-gif`: 공통 경고 0, 대기 = 위 버그 1줄 + 공용 인코더 사본 3건(모두 이 범위에 포함).
- 범위 밖(다음): 내 PC 렌더러 쪽 `-reinit_filter 0`(렌더러 재배포 필요 — 이번엔 빈 결과면 브라우저로 넘어감).

## 2. 배포 순서(승인·순번 뒤, 빌드 1회)
1. 직전 확인: `docs/ACTIVE_WORK.md`·팀 빌드 중 배포 없음, `git status --porcelain -- video-to-gif` 0, 고정판 = 위 범위 HEAD.
2. 버전 v1.34 한 번만: `lib/version.ts` `APP_VERSION`, `extension/manifest.json` `version` 1.34.0·`version_name` v1.34(핵심 원칙 10 — 코드 변경 없어도 버전 일치), 확장 ZIP 다시 만들기(`scripts/build-local-renderer.mjs`), 새 SQL `supabase/migrations/20261120_v1_34_screen_record_fix.sql`(`version`·`extension_version` v1.34, `extension_download_url` 그대로).
3. 로컬 확인(무료): `npx tsc --noEmit`, `node --test lib/*.test.ts`(49/49), 필요하면 `npm run build`.
4. 배포 `node scripts/deploy.mjs video-to-gif --go` → Ready 확인(`vercel inspect`).
5. DB SQL 실행 → `node scripts/check-extension-release.mjs video-to-gif` OK.
6. 커밋(버전·SQL) — push는 Master 순서.

## 3. 되돌리기(롤백)
- **코드**: Vercel 대시보드 또는 CLI로 이전 배포 `video-to-38pox5t03`을 다시 운영으로(Promote/rollback). 확장 ZIP·`version.json`도 배포에 포함돼 함께 v1.33으로 돌아감.
- **DB**: `update public.programs set version='v1.33', extension_version='v1.33', updated_at=now() where slug='video-to-gif';` 뒤 `check-extension-release` OK 확인.
- **회원 PC 확장**: 이번 확장 코드 변경 없음 → 되돌려도 회원이 다시 받을 필요 없음.
- 되돌릴 판단 기준: 아래 B2(보통 영상 변환)가 실패하거나 변환 오류가 새로 늘면 즉시. B3만 실패하면 되돌리지 않고(예전보다 나빠지지 않음 — 예전엔 0바이트 「완료」) 원인 조사.

## 4. 배포 뒤 브라우저 확인 순서(ego lite, 시험 계정, 지금은 미실행)
| # | 확인 | 방법 | 기대 |
|---|---|---|---|
| B1 | 버전 | `/dashboard` 좌측 버전 | v1.34 |
| B2 | 보통 영상 회귀 | 짧은 mp4(크기 고정) 넣고 변환 | GIF 정상·다운로드 열림·크기 표시 |
| B3 | 크기 바뀌는 영상(사용자 녹화 없이) | 크기가 다른 두 조각을 이어 붙인 합성 webm(2초)을 파일 입력으로 넣고 변환 | 「완료」·0KB 아님·GIF 열림 |
| B4 | 빈 결과 차단 | (단위 시험으로 고정 — 화면에서는 일부러 만들기 어려움) | — |
| B5 | 상세페이지로 보내기 | B3 결과로 「상세페이지로」 | 「비어 있습니다」 안 뜸 |
| B6 | 실제 화면 녹화 | **필요할 때만** 주인님께 1회 요청(창 크기를 바꿔 가며 5~10초) | 변환 성공 |
| B7 | 내 PC 렌더러 설치 환경 | 설치된 PC가 있을 때만 | 렌더러 결과가 비면 브라우저로 넘어감 |

- B1~B5는 에이전트가 화면에서 할 수 있음(사용자 녹화 불필요). B6은 B3이 통과하면 생략 가능 — 주인님 재녹화 요청은 배포 뒤 꼭 필요한 경우로 한정.

## 5. 비용
지금 없음. 실행 시 Vercel 빌드 1회(승인 필요), AI 0.
