# music v1.69 출시 입력표(읽기만) — CC-MUSIC-01 (2026-11-30)

- 배정: Master `msg_c52055f4d9fa`. 배포·버전 변경·운영 접속·API 실행 0 — 이 문서는 입력·근거·범위 정리만.
- 운영 기준: v1.68 `dpl_DfUkbnkcN1gq2pT9pf3rKN1P7iBt`(music-r80vbcr7h), 고정본 `D:/PDS/_tmp/music-v168/music` 트리 `4e4ca1278b6ebf87b9cb42ecf429c9c35a6215a5`(버전 커밋 `8c173a959`, 4경로 `9c28315fc` 판).

## 1. v1.69에 넣는 것(3개 변경 = 6경로)

| 변경 | 공용 커밋 | 경로 | v1.69 blob |
|---|---|---|---|
| 리믹스 보관 예외 배지 | `0da71889d` | `app/(dashboard)/remix/[sourceId]/page.tsx` | `e75d452a…` |
| 〃 + 리믹스 카드 파형 | `0da71889d`·`311572f57` | `components/remix/RemixCard.tsx` | `3037767c…` |
| 〃 시험 | `0da71889d` | `tests/remixDisplayState.test.mjs` | `c50c5595…` |
| 리믹스 카드 파형 시험 | `311572f57` | `tests/waveformHandoff.test.mjs` | `3bca1c04…` |
| 미니 플레이어 재생 실패 처리 | `32ca77719`(Master, 패치 `a9542b20…`) | `components/player/PlayerProvider.tsx` | `41b098bc…` |
| 〃 시험(새) | `32ca77719` | `tests/playerProvider.test.mjs` | `d3bd13fb…` |

- 기대 트리: v1.69 엄격 후보 `19719216307d8fc50906dbc5219156ed388a48a2`, `music/` 하위 `9b45f5f0e076b925ba7d269c5f514592a09279d3`(파일 324 = 323 + 새 시험 1). 맥미니 독립 대조 일치(`msg_560d7839d0f0`).
- 여기에 버전 커밋 1개(`lib/version.ts` `APP_VERSION` v1.68 → v1.69)만 더한다.

## 2. v1.69에서 빼는 것(분리 항목)

| 항목 | 상태 | 이유 |
|---|---|---|
| 연장 가사 언어 확인 `02fa56c47`(4경로: `lib/remixLyrics.ts` d60e3f7f·`lib/remixLyricsSource.ts` a7bfc345·새 시험 2개) | 공용 반영·미배포, 맥미니 24/24 | Master 지시로 차기 릴리스 독립 항목. 제한: 로마자만의 한국어 새 가사도 막힘 |
| 유료 실호출 2건(보컬 추가·다른 언어 새 작사, Suno 2·OpenAI 최대 4) | 주인님 승인, Master 별도 순번 대기 | 출시와 무관한 확인 시험 |

**주의**: 공용 HEAD `music/` 트리(`da7928aa…`)는 v1.69 기대 트리와 정확히 위 4경로만 다르다(대조 확인). 그러므로 **공용 HEAD를 그대로 배포하면 `02fa56c47`이 함께 나간다** — 기대 트리 `9b45f5f0`(+버전 파일)로 만든 새 격리 사본에서 배포한다.

## 3. 검수 근거

| 근거 | 결과 |
|---|---|
| 엄격 후보 사본 `D:/PDS/_tmp/music-v169-strict` | npm test 498/498 + 22/22, tsc 0, eslint(6경로) 0, build 0 (`.ai/results/MUSIC-V169-CANDIDATE-CC-MUSIC-01/RESULT.md`) |
| 공용 HEAD 기준 사본 `D:/PDS/_tmp/music-v169-check` | 498+22, 집중 31/31 |
| 맥미니 합성 화면 `msg_560d7839d0f0` | 390/1280 배지 표시·예외 숨김, 카드 파형·seek, 이어 듣기 넘김, 자동 다음 곡, 재생 거절·media error 정지 표시·곡 보존, 가로 넘침 0. 인증 라우트·메뉴 이동 NOT_RUN |
| Master GT1 `msg_c52055f4d9fa` | 개발 모드 기준·후보 각 1/6, 후보 로컬 프로덕션 6/6 — 후보에서 새 로그인 오류 없음. 공유 집중 55/55 |
| 맥미니 재생 실패 `task_0fc2011bb9ad` | 모의 5/5·회귀 20/20, 실음원·만료 미검수 |
| 자동 연장 합성(v1.68 기준, v1.69 변경 밖) | 15/15 (`.ai/results/MUSIC-EXTEND-CHAIN-SYNTH-CC-MUSIC-01/`) |

## 4. 빌드·설정 범위

| 항목 | 필요 여부 | 근거 |
|---|---|---|
| Vercel 빌드 | **1회 — 새 비용 항목, 주인님 승인 필요**(v1.68 승인은 1회로 사용 끝) | 프로젝트 `prj_yw9HHgyrDQ2Scav1M3JKD9MRRabo`, 팀 `buylife`, `vercel deploy --prod --skip-domain --yes --scope buylife` 뒤 Master 별칭 전환(v1.68과 같은 순서) |
| 버전 | 코드 `lib/version.ts` v1.69 + DB `programs.version`='v1.69'(slug `music-automation`) | 핵심 원칙 5. DB 쓰기는 Master 순번 |
| 환경변수 | 없음 | 6경로에 `process.env` 추가 0 |
| DB 스키마·마이그레이션 | 없음 | 배지가 읽는 `profiles.retention_exempt`는 `supabase/migrations/0052_retention_exempt_accounts.sql`로 이미 있음(본인 행 select 1회 추가) |
| 패키지·`vercel.json`·`next.config` | 변경 없음 | 바뀐 경로 6개뿐 |
| 확장·데스크톱 | 해당 없음 | music은 웹만 |
| 공통 점검(`pending-check`) | 저장공간 위젯 한 줄·`NOTICE`·`public/ai.txt`·`public/robots.txt` 있음 | 2026-11-30 실행 |
| 배포 사본 | 새 사본 권장 | 엄격 후보 사본에는 시험용 `.next`·`node_modules` 정션이 있음. `.vercel/project.json`은 고정본에서 복사 필요 |

## 5. 배포 뒤 확인(제안)

- D1 별칭·Ready, D2 307 흐름, D3 화면 버전 v1.69, D4 DB v1.69, D5 `/plannings` MISS.
- 시험 계정(보관 예외)에서 리믹스 화면: 배지 숨김 확인. **일반 회원 배지 표시는 운영에서 예외 아닌 계정이 필요 — 미검수로 둠(합성은 통과)**.
- 리믹스 카드 파형·이어 듣기 → 하단 플레이어, 재생 실패 표시(우연히 생길 때만 관찰).
- 되돌리기 대상: v1.68 `dpl_DfUkbnkcN1gq2pT9pf3rKN1P7iBt`, 되돌리기는 Master 지시로만.

## 6. 문서 정리 필요(Master 문서)

- `docs/PENDING_DEPLOYS.md` music 대기 줄에 **이미 배포된 v1.68 세 줄**(`a0ec79e1f`·`9c28315fc`·`bd3934a1e`/`ff3c9e5e8`)이 아직 [대기]로 남아 있음(`node scripts/pending-check.mjs music` 2026-11-30). 다른 세션의 미커밋 변경이 있는 파일이라 손대지 않음.

비용: 없음(읽기·로컬 대조만).
