# GT1 Codex-Test — Windows 전용 독립 검수

작업 시작·보고·인수인계 때 [개발 문서 관리 운영](../guidelines/DEVELOPMENT.md#개발-문서-관리-운영)을 따른다.

- 담당: GT1_Mega **Codex-Test**(이전 Claude-test) · Orca `term_13a58427-01af-4320-becb-0a1915e0be8b` · [인수인계](tester-win-HANDOFF-20261128-claude-test.md)
- 팀 ID: CX-QA-WIN-01
- 역할 ID: tester-win
- 맡은 폴더: 배정된 Windows 전용 검수 범위만
- 카테고리: 전체
- 주력 업무: Windows에서만 가능한 GUI·설치·데스크톱 앱 또는 GT1 전용 환경 시험. 프로그램 기본 테스트·디버깅·기능 개선 제안은 [맥미니 Codex-mactest](mac-mini.md)가 맡는다. Master가 지정한 Windows 범위만 수행한다.
- 마지막 갱신: 2026-11-28 (Claude-test 자신 갱신)

## 지금 하는 일
| 프로그램 | 작업 | 시작 | 상태 |
|---|---|---|---|
| 2026-11-24 | AI 인플루언서 게시 표식 게이트(92407f6a3) | Master 배정, 메인 PC aww-pg-test 격리 16/16 PASS, 임시 DB OID 4140610 생성·삭제 확인. `.ai/results/QA-AIF-MARKPOSTED-GATE-CX-QA-WIN-01.md` | 미배포 |
| 2026-11-24 | 미배포 대기 46개 프로그램 npm test 회귀 | 3,075/3,076 통과 → lyric 사본 어긋남은 음악 담당 680fb45cd로 해결·재확인 57/57(기록 fb335eddf), 워크스페이스 0개 실행 참고. `.ai/results/QA-PENDING-DEPLOY-NPMTEST-SWEEP-CX-QA-WIN-01.md` | 해당 없음 |
| 2026-11-24 | B2B 0108·0109 격리 점검(4c0569cef·2f67f50c0) | 메인 PC aww-pg-test: SQL 통과, 후보 원본 실행기 결함(0109 R3·0108 R2), 미커밋 실행기로 25/25·14/14 ×2. `.ai/results/QA-B2B-0108-0109-LOCAL-CX-QA-WIN-01.md` | 미배포 |
| 2026-11-24 | AI 인플루언서 PLAN6 §3-1 후속(a3d09bf88) | 앞선 지적 반영 PASS, 열린 P3 2건. `.ai/results/QA-AIF-PLAN6-MP4-R2-CX-QA-WIN-01.md` | 해당 없음 |
| — | 없음 | — | — |

## 대기 중 (주인님 승인·결정 대기 포함)
| 프로그램 | 작업 | 기다리는 것 | 근거 문서 |
|---|---|---|---|
| — | 없음 | — | — |

## 최근 완료 (최근 10개)
| 날짜 | 프로그램·버전 | 한 일 | 배포 |
|---|---|---|---|
| 2026-11-28 | Workspace WS-TABLE-GT1-REGRESSION(d7a2f92b1 앱 c54ba03d) | 정확 사본 1,187개 대조 후 npm test 44/44·640/640, viewName 6/6 PASS. 브라우저 합성 회귀 NOT_RUN(주인님 마무리 지시). `.ai/results/QA-WS-TABLE-GT1-REGRESSION-CX-QA-WIN-01.md` | 해당 없음 |
| 2026-11-25 | Workspace C 유휴 스냅숏(701074ed2 고정) | 첫 바퀴 계측 1건 — 미시도 0/2,311, 편집 5쪽 약 75초, 한 주기 평균 219ms, 25분 상한 미도달. 새 DB OID 4268252 생성·삭제(Master `msg_6c9c2257a125`). `.ai/results/QA-WS-C-IDLE-LAP-CX-QA-WIN-01.md` | 해당 없음 |
| 2026-11-25 | Workspace v1.67 `detachMemberTx`(701074ed2 고정) | 독립 실DB 검수 D49~D52·C15(D53~D60) 12/12 — aww-pg-test 새 DB OID 4267651 생성·삭제, DB 9 복귀(Master `msg_fee0f242bf24`). `.ai/results/QA-WS-V167-DETACH-CX-QA-WIN-01.md` | 해당 없음 |
| 2026-11-25 | `scripts/safe-commit.mjs` 공용 스테이징 경계(Windows 격리) | 두 번째 mergeOnto에 r.f 1줄(B7) — 모호한 staged 표에서 커밋 보존·⚠ 경고·인덱스 바이트 불변(B6은 MINE을 남의 스테이징 표로 옮김). 패치 `07ca36bf…`(Master `msg_9e562f55f18a`). `.ai/results/QA-SAFECOMMIT-SUBMIT-B7-CX-QA-WIN-01.md` | 해당 없음 |
| 2026-11-25 | `scripts/safe-commit.mjs` 제출용 패치(Windows 격리) | B6 정리(QA_TRACE·미사용 변수 제거, 표 소속 검사 .md 한정) — 패치 `dc081fef…`, 적용 결과 `20191099…`, .md D5 중단·비Markdown B3 동일·기존 16/16(Master `msg_a259860a89b7`). `.ai/results/QA-SAFECOMMIT-SUBMIT-B6-CX-QA-WIN-01.md` | 해당 없음 |
| 2026-11-25 | `scripts/safe-commit.mjs` G2 안전장치(Windows 격리) | Mac D5 입력 분기 계측(fallback, merge-file 구분줄 정렬이 원인) + B5안(제목·표 머리글·순번) 지정 시험 8/8, 모호 3건 보고(Master `msg_351b4fe11535`, 회신 `msg_2aaedc3e872b`). SHA 고정(B3 6a19… = 패치 파일). `.ai/results/QA-SAFECOMMIT-G2-CX-QA-WIN-01.md` | 해당 없음 |
| 2026-11-25 | `scripts/safe-commit.mjs` 두 표 오분류(Windows 격리) | 경로 계측 합성 184조합(Master `msg_1786063636dd`, 회신 `msg_8e975bd1694e`) — 다른 표로 들어감 0(Mac 반례 미재현, 입력 요청), patchOnto 0회. 안전장치 G(B4안 +57/−2) 제안: 기존 16/16. `.ai/results/QA-SAFECOMMIT-TWOTABLES-CX-QA-WIN-01.md` | 해당 없음 |
| 2026-11-25 | `scripts/safe-commit.mjs` B안 보강(Windows 격리) | 중복 줄·HEAD 전용 항목 D1~D6·LCS 자원 측정(Master `msg_7210df4bdbdb`, 회신 `msg_d98c19c1753e`) — 추천 B3안(앞뒤 공통 줄 덜어내기 + 200만 칸 상한 중단, +37/−1), 기존 16/16. `.ai/results/QA-SAFECOMMIT-BLANKLINES-FIX2-CX-QA-WIN-01.md` | 해당 없음 |
| 2026-11-25 | `scripts/safe-commit.mjs` 교정 후보(Windows 격리) | 빈 줄 교정 6안 검증(Master `msg_d3c8904a5259`, 회신 `msg_e87991add5fa`) — 추천 B안(위치 기반, +29/−1): 누출·내 간격·HANDOFF 간격 해결, 기존 16/16. 현재 판 HANDOFF 빈 줄 소실 결함 발견. `.ai/results/QA-SAFECOMMIT-BLANKLINES-FIX-CX-QA-WIN-01.md` | 해당 없음 |
| 2026-11-25 | `scripts/safe-commit.mjs`(Windows 격리 재현) | 공용 표 빈 줄 2개 재현 성공(Master `msg_be25bd86ca25`, 회신 `msg_6aba6452d8f9`) — 다른 세션 미커밋 「빈 줄 2 + 행」과 내 변경이 같은 충돌 덩어리일 때 205행 자동 풀이가 빈 줄을 남김, LF/CRLF 무관. `.ai/results/QA-SAFECOMMIT-BLANKLINES-CX-QA-WIN-01.md` | 해당 없음 |
| 2026-11-24 | AI 인플루언서 PLAN6 §3-1 MP4 판정(d7634ceb3) | 문서 독립 검토: 경로 PASS, 부모 범위·Opus 목적지 판정 P2 수정 필요. `.ai/results/QA-AIF-PLAN6-MP4-CX-QA-WIN-01.md` | 해당 없음 |
| 2026-11-24 | 쇼츠 v1.44 npm test 스크립트(b47ef728a) | 윈도우 cmd에서 npm test 60/60×2 PASS(담당 NOT_RUN 보완). `.ai/results/QA-MOV-SHOTS-NPM-TEST-CX-QA-WIN-01.md` | 미배포 |
| 2026-11-24 | ai-auto-blog v1.91 이미지 누락 안내 재렌더(2f88499da) | 담당 시험 10/10 + ego 격리 fixture PASS, 실제 화면은 CX-QA-01 몫. `.ai/results/QA-BLOG-AUTO-IMAGE-RERENDER-CX-QA-WIN-01.md` | 운영 v1.91 |
| 2026-11-24 | 쇼츠 떡상 v2.02 CMD-033 실제 창 | 주인님 「진행해」 뒤 ego 창을 직접 줄여 실제 화면 1377×780에서 PASS(로그아웃 713~739 화면 안), 위젯 겹침 P3. `.ai/results/QA-MOV-SVS-CMD033-REALWINDOW-CX-QA-WIN-01.md` | 해당 없음 |
| 2026-11-24 | AI 인플루언서 C9k P3(eee2e99d8·e946e26af) | 격리 PG 12/12×2·9/9×2 PASS, 역순 원복 거절·C9k-1 지문 대조 확인. `.ai/results/QA-AIF-W00-S5-C9K-P3-CX-QA-WIN-01.md` | 미배포 |
| 2026-11-24 | AI 인플루언서 C9k-1·C9k-2 | 격리 PG 12/12×2·7/7×2 PASS, DB 정리 확인, P3 3건 제안. `.ai/results/QA-AIF-W00-S5-C9K-CX-QA-WIN-01.md` | 미배포 |
| 2026-11-24 | Tistory 이미지 재조회 | 격리 브라우저 fixture PASS, 실제 글 페이지 BLOCKED 결과를 Master에 제출하고 캡처를 보존 | 미배포 |

## 다음 첫 단계
1. 작업이 끝나면 쉬지 않고 Orca 받은 메시지 → `node scripts/dev-requests.mjs list` → 마스터 플랜의 Windows 실행 필요 검수 순으로 찾아 Master께 착수 보고 후 진행한다(2026-11-24 주인님 지시). macOS 가능 항목·RTX 실측은 각 기존 Tester에게 둔다.

## 주인님께 여쭐 것
- 없음

## 범위와 검수 기준
- MacMini Codex(Tester, CX-QA-01)가 할 수 있는 macOS 검수는 기존 담당이 수행한다. AdminPC Tester는 RTX 로컬 모델 실측을 맡는다.
- 맡는 일은 Windows 전용 build/dev·로컬 서버·ego lite(주 브라우저)/Chrome(보조) 실화면, Windows 데스크톱·setup.ps1 설치 마법사, Windows에서만 재현되는 문제다. 배정된 경로와 단계만 수행한다.
- 결과는 docs/AI_TEAM_TESTER.md 및 docs/AI_TEAM_QA_STANDARD.md를 따르고 PASS/FAIL/NOT_RUN/BLOCKED와 재현 근거를 구분해 ready_review로 제출한다. DONE은 Master만 확정한다.
- build/dev는 각 배정에 적힌 조건에서만 수행한다. 운영 DB 쓰기, 공개 콘텐츠 변경, 배포, 유료 호출, 환경변수 변경은 별도 승인 범위가 없으면 하지 않는다.
