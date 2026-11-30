# 음악

작업 시작·보고·인수인계 때 [개발 문서 관리 운영](../guidelines/DEVELOPMENT.md#개발-문서-관리-운영)을 따른다.

## 현재 담당 (2026-11-28)

Claude-music(`CC-MUSIC-01`)은 음악 프로그램과 공용 엔진의 음악 기능·설치판을 맡는다. 현재 단말은 [팀 등록부](../../.ai/TEAM.md)에서 확인한다. 사용자가 그림 모델과 그림 전용 기능을 Claude-ebiz에게 이관했다(`msg_8e9664ccb939`). [그림 엔진 인수인계](../../.ai/results/HANDOFF-ENGINE-IMAGE-MODELS-FROM-CC-MUSIC-20261128.md)에 코드와 시험 후보가 있다. 음악과 그림 양쪽이 쓰는 파일이나 설치판을 작업할 때 Codex-master가 점유 범위와 실행 순서를 조정한다.

공개 엔진은 0.9.2, 무료음악 웹은 v1.77이다(엔진 시작 확인 창 표시명은 0.9.2에서 「AIMaster-MyPC-Engine」으로 처리·검수 끝). music은 v1.69 운영, v1.70 빌드 승인·순번 대기, 하단 플레이어 주소 만료 2차 후보 맥 재검수 대기.

## 담당 인계 이력

> **담당 복귀 (2026-11-27 주인님 지시: 「지금까지 작업 하던것을 Clude-music에게 인수 인계 하도록 해」)**: 음악 업무를 **Claude-music**(이전 Claud(Music), `claude-win-20261024-music`, 팀 ID `CC-MUSIC-01`)이 다시 맡는다. 연락 주소 GT1_MEGA `term_9b147e74-bc0e-453f-b1e7-a95118c98857`. Codex(Music) 반납서 `msg_5228edfc4e7c`(보낸 단말 `term_d958d917-…`), 고정 후보·검수 자료는 `D:\Tools\fms-engine089-*`(패치·git pack, 저장소 미커밋)이며 해시 6개 일치 확인. 다음 첫 단계: Windows v3 저널 독립 NTFS 검수 결과 확보 + 보호 설치 경로·서명자 확정(Master 배정 확인 뒤).
>
> ~~**임시 담당 (2026-11-26 주인님 지시)**~~ (2026-11-27 반납). **Codex(Music)**이 음악 업무를 이어 맡는다. 팀 ID `CC-MUSIC-01`, 역할 `music`. 현재 회신 주소는 GT1_Mega의 `term_024a6a8c-55a7-440d-add0-60a57ef77103`이다. Master 알림은 `msg_fcb8de8631e5`. 이전 진행 기록과 Claude 복귀 시 반납 절차는 [엔진 0.8.9 인수인계](../../free-music-studio/docs/HANDOFF_20261126_ENGINE089_TO_CODEX_MUSIC.md)를 따른다.

- 기존 담당: **Claud(Music)** — Claude Code(윈도우) `claude-win-20261024-music`. **음악 관련 작업 총괄**(2026-11-16 주인님 지정: 「너의 이름은 Claud(Music) 음악관련 작업을 총괄해」) — 음악 프로그램 개발·배포 순서·다른 세션의 음악 작업 확인·인계를 이 역할이 맡는다
- 맡은 폴더: `free-music-studio/`(엔진 포함) `ai-music-studio/` `music/` `lyric-video-studio/` `playlist-channel-studio/` `music-video-studio/` `ai-mastering-studio/` 등(쇼츠·shots의 음악 부분 포함)
- 카테고리: 음악
- 메인 지침: [`docs/MUSIC_AUTOMATION_POLICY.md`](../MUSIC_AUTOMATION_POLICY.md) — 음악 작업 전에 먼저 읽는다
- 주력 업무: 음악 프로그램 개발·배경음악 공용화·외부 분석 인계 처리. 대기 목록: `docs/MUSIC_OWNER_QUEUE_20261024.md`
- 마지막 갱신: 2026-11-30 Claude-music(CC-MUSIC-01). music v1.69 운영, v1.70 입력표 확정·빌드 승인/순번 대기, 하단 플레이어 주소 만료 격리 후보 `6ec76492a` 제출, 유료 시험 2건 순번 대기.
- 역할 안내: Master는 `msg_fcb8de8631e5`를 확인하고 새 주소를 등록했다(`msg_18d974c698a4`). eCommerce·Video·Blog·Workspace·SNS·B2B·Windows Tester·MacMini Tester의 열람을 확인했다. Antigravity는 전달됐고 열람 대기다. Admin·Sub는 Orca 호스트 무응답, Support는 현재 주소 미확인, Realty는 사용자 휴식 지시 상태다.

> **작업 지시 요청 규칙 (2026-11-20 주인님 지시: 「왜 쉬고 있지 작업이 끝났으면 master에게 다음 작업지시 요청을 해서 작업을 할당 받거나 너가 해야될 다음 작업을 찾아서 master에게 작업지시 해달라고 요청해」)**: 작업·회신이 끝나 손이 비면 쉬지 않고 같은 턴에 ① Master에게 다음 작업 지시를 요청하고 ② 내가 할 다음 일(역할 파일 대기·IMPROVEMENTS 미처리·미배포·검수 잔여 등)을 찾아 범위·비용·승인 필요 여부를 붙여 「이 일을 지시해 달라」고 함께 요청한다. 승인된 무료 작업이 있으면 요청 뒤 이어서 한다. 유료·빌드·운영 쓰기는 여전히 승인 뒤. **보강(같은 날 주인님 「master가 다음 작업 지시를 주지 않으면 직접 다음 작업 진행할 것을 찾아보고 작업진행하겠다고 master에게 보고 하고 다음 작업을 진행해. 특별한 경우가 아니면 쉬고 있지마」)**: 지시가 오지 않으면 직접 다음 일을 골라 Master에게 「진행하겠다」고 보고하고 바로 진행한다(특별한 경우 = 유료·빌드·운영 쓰기·남의 점유·금지 범위만 승인 대기).

## 지금 하는 일
| 프로그램 | 작업 | 시작 | 상태 |
|---|---|---|---|
| `music` | v1.69 운영(`dpl_4oGtm1yGuWavZj4SLEMKFNxATFmx`) · **v1.70 입력표 확정**(메뉴 이동 뒤 다음 곡 `5beeb1aa4` 3경로 + 버전, 최종 트리 `c699ab4f`, 가사 `02fa56c47` 제외 — `.ai/results/MUSIC-V170-RELEASE-INPUT-CC-MUSIC-01/`) · **격리 후보**: 하단 플레이어 서명 주소 만료 대응 `6ec76492a`(34/34·527+39, `.ai/results/MUSIC-PLAYER-URL-EXPIRY-CANDIDATE-CC-MUSIC-01/`) | 2026-11-30 | v1.70은 빌드 1회 주인님 승인·Master 순번 대기. 만료 후보는 Master 검토·맥 독립 검수 대기. Claude-music |
| `free-music-studio` | ✅ 공용 엔진 0.9.2(`31ad47e25`, sha256 `5e03c7fd…d90b`) Admin 덮어 설치·확인 창 검수 끝 · 무료음악 v1.77 배포 끝(`dpl_3oXjvXdRiY4Gww6HejNwVPuXTTb4`, 별칭·DB 확인) | 2026-11-30 | Master 확인(`msg_de676a3f9ba2`). GT1 기존 엔진 유지. 추가 빌드 순번 없음. Animagine 실기는 Master 결정. Claude-music |
| 2026-11-24 | 무료음악 앨범 표시·공용 엔진 표시명/탭·엔진 0.8.7 검수용 설치판 | 앨범 상태 안내 `008d64fec`·`8097f733b`, 공용 엔진 UI `ce3ca535a`·`f34355e20`, 0.8.7 후보 `6616e2a75`(sha256 77c732c5…) | 모두 미공개 — Admin 실물 검수 대기 |
| 2026-11-24 | 오늘 배포 7개 | ego lite 실화면 확인 8화면: 새 버전·위젯·오류 없음, music 옛 GPT-4.1 선택지 0 | 비용 없음 |
| 2026-11-24 | music v1.65 · AI 음악 스튜디오·마스터링·플레이리스트(✅ 배포 `music-4lo8qtc7t`) | gpt-4o-mini·gpt-4.1 종료 대비 gpt-6-luna 교체(GPT-6 매개변수 규칙·옛 선택지 변환), 실제 호출 3회 통과, music 리믹스 동기화 정리와 함께 배포 | 빌드 1회, 3개는 미배포 대기 |
| 2026-11-24 | 뮤직 플레이어 v1.10·LP v1.16·Audio v1.16·마스터링 v1.18·무료음악 v1.68·플레이리스트 v1.44 | 공통 보완·0번 규칙 고지 예외 묶음 배포, 운영 robots/ai.txt 200·DB 버전 확인 | 빌드 6회(승인 7회, 뮤직비디오는 v1.32에 포함) |
| `music` | 옛 `remixSync` 죽은 코드 정리 완료(`46e211648`, ✅ v1.65 배포) | 11-23 | 다음 첫 단계: Master 지시 확인 → 없으면 마스터 개발플랜에서 음악 몫 찾기 |
| — | 그 밖 진행 중인 개발 없음 | — | 최근 배포: music v1.63(11-23) · 플레이리스트 v1.43(11-19) · 가사 영상 v1.19(11-23) · AI 음악 스튜디오 v1.17 · 마스터링 v1.17(11-16) / 무료음악 v1.67·엔진 0.8.5(11-14). ~~미배포 대기: 가사 영상 L5·U3(`8f1eae339`, 재생 실패 안내·휴대폰 PC 안내 — 다음 가사 영상 기능 배포 때 함께, Master 결정)~~ → ✅ 가사 영상 v1.18(11-22)부터 포함. **2026-11-27 Claude-music 점검: 음악 미배포 대기 0건**(최신 배포 music v1.65·AI 음악 스튜디오 v1.19·마스터링 v1.19·플레이리스트 v1.45·뮤직 플레이어 v1.10(11-24) / 무료음악 v1.71·엔진 0.8.8(11-25)) |

## 대기 중 (주인님 승인·결정 대기 포함)
| 프로그램 | 작업 | 기다리는 것 | 근거 문서 |
|---|---|---|---|
| `music` | 실호출 시험: 보컬 추가·다른 언어 새 작사 2건(Suno 2·OpenAI 최대 4). 자동 연장은 합성 검수로 대체 완료(15/15, `.ai/results/MUSIC-EXTEND-CHAIN-SYNTH-CC-MUSIC-01/`) | 주인님 승인 받음(2026-11-30) — Master 별도 순번 대기 | `music/docs/evidence/remix-v163-retest-20261123.json` |
| `music` | **다음 릴리스 범위 확정 때 독립 항목으로 제시**: 연장 가사 언어 확인 `02fa56c47`(Master 반영, 미배포 — 한국어 선택인데 새 연장 가사가 영어뿐이면 유료 연장 안 함). 제한: 로마자만으로 쓴 한국어 새 가사도 막힘. v1.69 묶음(배지 `0da71889d`·카드 파형 `311572f57`·재생 실패 패치)과 별개 | Master 릴리스 범위 결정 | `.ai/results/MUSIC-EXTEND-LYRICS-LANG-CANDIDATE-CC-MUSIC-01/RESULT.md` (Mac 독립 24/24 `msg_318ebbe0e485`) |
| `free-music-studio` | B-6 LeVo 2 v2-medium | 공식 코드 `tencent-ailab/SongGeneration` 공개(아직 404) — **공개되면 바로 진행**(2026-11-10 주인님 「이건 나오면 진행」, 공개 확인 시 플랜부터) | 백로그 「보관」 B-6 |
| `ai-music-studio` | ⏸ Mureka 켜기(코드 준비됨·숨김) | 주인님이 필요해 충전하실 때(10-23 지시) | `ai-music-studio/docs/IMPROVEMENT_BACKLOG.md` |
| `free-music-studio` | D-2 앨범 그림 모델 이름 따라 바꾸기 | `ai-image-studio` 모델이 바뀔 때만(상시 점검) | 백로그 D-2 |

## 나중에 할 일 (장비가 바뀐 뒤 — 지금은 손대지 않음)
| 프로그램 | 작업 | 언제 | 근거 |
|---|---|---|---|
| `lyric-video-studio` | Apple Silicon 맥 실물 MP4 확인(「파일로 바로 저장」 가속 멈춤 대체의 실제 하드웨어 확인 — 원래 5% 멈춤 사례 장비) | Apple Silicon 장비가 준비되면(2026-11-18 주인님 「이건 준비가되면 하는것으로 완료해」) — 그때 `REQUEST_20261118_MACMINI_V116_MP4.md` 그대로 실행 | `lyric-video-studio/docs/REQUEST_20261118_MACMINI_V116_MP4.md` |
| `free-music-studio` | A-6 Apple Silicon 맥 엔진 설치 파일(DMG는 엔진 0.7.7 이상으로) | 장비가 Apple Silicon 맥으로 바뀐 뒤(2026-11-10 주인님 「나중에 장비 바뀌면 할꺼니까 나중에 하는 걸로」) | 백로그 「보관」 A-6 · `free-music-studio/docs/MAC_MINI_DMG_PROMPT_20261108.md` |

## 최근 완료 (최근 10개)
| 날짜 | 프로그램·버전 | 한 일 | 배포 |
|---|---|---|---|
| 2026-11-27 | 무료음악 v1.72 · 공용 엔진 0.8.9(옮기기 끈) | 주인님 최우선 무료음악·무료이미지 공용 설치판 공개 — 고정 LF 사본(43d3b93cc) 빌드 ddfda663, 메인 PC test.1 위·Admin 0.8.8 위 덮어쓰기 PASS(재부팅 검수는 주인님 지시로 생략), 공개 0.8.9 바이트 해시 일치·0.8.8 보존, DB v1.72 | `free-music-studio-c524mv75d` Ready · 빌드 1회 |
| 2026-11-24 | 미배포 대기 7개(music-player·vinyl·audio·mastering·free-music·playlist·music-video) | 배포 전 무료 점검: tsc 7개 종료 0, 단위 시험 5개 309/309 통과(vinyl·audio는 시험 없음), pending-check 빠진 공통 항목 0, Next 14.x 음악 프로그램 0 | 미배포 대기(빌드 별도 승인) |
| 2026-11-24 | music-player·vinyl-lp-studio·ai-audio-analyzer / ai-mastering-studio·free-music-studio | 공통 보완(위젯·signOut local·서버 UA) `f01f976d7`, robots.txt·ai.txt 로그인 예외(운영 307 확인) `0a4bed812` | 미배포 대기(PENDING_DEPLOYS) |
| 11-23 | music v1.64 · AI 음악 스튜디오 v1.18 | Next.js 14.2.35 → 15.5.29·React 19(Server Action CPU 소모 권고 해결), 원곡 묶음 목표 길이 `88711f7f9` 합류 | `music-kixfw5if3` · `ai-music-studio-lt9kp235a` |
| 11-23 | music v1.63 · 가사 영상 v1.19 | 리믹스 지시문 가사화 해결·재실측 통과 | `music-9xr1fx4nf` · `lyric-video-studio-nlbkbq4t7` |
| 11-23 | AI 음악 스튜디오 v1.17 | 외부 이미지 변환 잠금 | `ai-music-studio-epw4xmyp5` |
| 11-23 | music v1.62 | 자동 연장 지점·실패 처리 + 리믹스 실제 생성 실측 | `music-c7gm1wkql` |
| 11-23 | 가사 영상 v1.18 | 리믹스 가사 읽기·L5·U3 | `lyric-video-studio-fz6mmfpdp` |
| 11-22 | music v1.61 | 리믹스 저장 본 연결·30일 정리 폴더 | `music-7ondmmite` |
| 11-20 | 리믹스 저장 W2~W8 미연결 | 저장 흐름·콜백 핵심·화면 매핑·연장 요청·파일 저장·카드 표시·끝단 재알림 시험을 미연결 모듈로 만들고 Master·Mac 반례마다 보완(insert/연장/업로드 응답 불확실 경계, 시간 경계, 토큰 경로, 내부 표시 가림). 최종 통합 체크리스트 `d20d1cd10` | 미배포(연결 0) |
| 11-20 | 리믹스 저장 잠금 로컬 실측 | 격리 Docker(공식 PostgREST v12.2.3, 전용 네트워크·고유 컨테이너, 운영·Lab 미접촉)로 실측: 잡기 갱신+or 필터가 400/42703로 실패하는 불일치 발견 → 잡기를 AND 조건 시도 4개로 교체. 필터 24경우·CAS 0/1행·허용 거절 5조합·동시 잡기/저장 중복 0·옛 소유자 0행·구형 DB insert/select 7/7, music 156+11. 만든 자원 정리 — `93faca8f0` | 미배포(연결 0) |
| 11-20 | 리믹스 가사 보존 설계~시험 | 운영 실측(보컬 추가 시간 가사 빈 값, 원인 = Suno 곡별 가사 미저장) → 설계 0절 통일 계약·1차 인계표, 합성 표본 70+34개, 미연결 순수 모듈 `music/lib/remixLyrics.ts`(16 시험)·`music/lib/remixVariantInsert.ts`(36 시험), music 전체 129/129. 뮤직비디오 루프·이미지→영상 실호출 1회 정상 | 미배포(연결 0) |
| 11-20 | 무료 음악 문서 정리 | 「미배포 대기」로 남은 개선 문서 7줄(71·72·80·83·96·114·121)·요청서 1줄·인수인계 §10을 배포 번호·포함 커밋 근거로 정정(`5f63a072b`·`7293f7641`·`84f7b91c9`·`b3c5c853f`), 운영 parent FK 읽기 확인 | 문서만 |
| 11-20 | music v1.59 | 리믹스 카드 「플레이리스트 영상 만들기 →」 — 버전 `af14ca3e0` | `music-1l6k8gsjh` |
| 11-19 | 플레이리스트 v1.43 | SUNO 리믹스 결과 받기(`?remix=`) — 버전 `ca1a4a8ac` | `playlist-channel-studio-hnmaikj36` |
| 11-19 | 가사 영상 v1.17 배포 | 취소 안내 `fe402b1df` + 공용 인코더 탭 단위 멈춤 기억 사본 `2b9a06c9c` — 버전 `4e022046e`, 배포 `lyric-video-studio-eiliu83hu` Ready·DB v1.17, 운영 ego 메뉴 v1.17·취소 안내·재시도 MP4 5초 4.0MB 확인, 주인님 승인 빌드 1회 |
| 11-19 | MUSIC-20261119-IMG-COMPAT | IMG-P1 PR-A 엔진(`bc946e04c→2131089b7`) 음악 기존 5흐름 읽기 호환 검토 — 146/146, 회귀 없음(취소 직후 「작업 중」만 안전 방향 소폭 변경), 결과 `eadc3dc57`·정정 `b5bd23d75`, Master 수락. PR-A 중간 인계 `63307bdba` |
| 11-18 | 가사 영상 v1.16 맥 실물 | QA002 시험 A(메모리 방식) **PASS** — `D:/PDS/mus-mac/mac-memory.mp4` h264 1920×1080 30fps 600프레임·aac 2ch·20초, 전체 디코드 오류 0, 유음. Intel 맥(Chrome 156) 12.0초 완료·진행 정지 없음·「기본 방식으로 다시 만드는 중」 없음. **실제 가속 인코더 사용 여부는 미확인**(진단의 「그래픽 가속 가능」은 사전 점검값일 뿐 — Master 정정 반영). 시험 B(파일로 바로 저장)는 저장 창 단계 미완료로 미판정, Apple Silicon은 장비 준비 뒤 | 해당 없음 |
| 11-14 | 음악 자동화 v1.57 | 기존 프리셋 461개에 Suno 공식 장르 연결 — Style 조합 22→161, 기본값 pop 113→10, 카드 「🔗 공식 장르」 배지 | ✅ `music-h7adu4ta4` |
| 11-14 | 플레이리스트 | 첫 30일 자동 정리 예약 실행 확인 — 11-14 04:20:34 `GET /api/cron/cleanup` 응답 200(지울 자료가 없으면 `usage_logs` 기록 없음이 정상) | 해당 없음 |
| 11-14 | 음악 자동화 | 왼쪽 메뉴 두 개 동시 선택(`/plannings/new`가 `/plannings`에도 걸림) — 가장 구체적인 메뉴 하나만 켜기 | ✅ v1.58(11-16) `music-b8m2pihnu` — `db08afdd6`은 배포 기준 커밋 `f78967bad`에 포함(merge-base 확인, 11-18 정정) |
| 11-14 | 무료 음악 v1.67 · 엔진 0.8.5 | 끝 자동 줄이기 곡선 `hsin`(`388b00b23`) 설치 파일 빌드·배포. 실제 곡 끊긴 끝 0.5초 -46.8 → -61.2dB, 운영 설치 파일 해시 일치, ego `/engine` 0.8.5 확인 | ✅ `free-music-studio-eaf18nsd6` |
| 11-14 | 무료 음악 v1.66 | 웹 미배포 3건 배포 — 스마트 앱 컨트롤 설치 안내(`c1663672f`) · 끝 이어 만들기 가사 미리 채우기(`76d9bab83`) · 공통 보완(`b4403e8bd`). ego 운영 `/guide` v1.66 확인 | ✅ `free-music-studio-d940zqcgj` |
| 11-13 | 음악 자동화 v1.54~v1.56 | 쉽게/디테일 두 박스, 디테일 결과 미리보기, Suno 공식 장르 225개 | ✅ `music-91uepa8po` |
| 11-13 | 음악 자동화 v1.53 | 정밀 기획 스튜디오 AI 버튼 404(10-23 복구 때 옛 주소로 돌아감) 수정, 안내 화면에 고정 | ✅ `music-97h7ogmyg` |
| 11-13 | 음악 자동화 v1.52 | 새 기획 세부 설정(칩 5종·후렴 구절·단어·피할 말·길이) → 가사까지 기획 → 수정·확정 → 노래 생성, 스타일 온도 0.7 | ✅ (v1.51 미배포 2건 함께) |
| 11-13 | 음악 자동화 v1.51 | 기획 상세 가사 생성·수정·저장 → 저장 가사로 보컬 생성, 스튜디오 가사 칸 아래 생성 버튼 | ✅ `music-qs47n803e` (가사 정리·버튼 문구는 미배포) |
| 2026-11-13 | `lyric-video-studio` v1.14 | 3차: 채널 로고·프레임 4종 + 유튜브 제목·설명 AI 제안(회원 본인 키, 저가 모델). 플레이리스트 원본 번들 사본 삭제, 공용 인코더 반영 제안은 영상 담당께 | 배포 |
| 2026-11-13 | `playlist-channel-studio` v1.41 | 30일 자동 정리(cron 04:20, `retention_exempt` 제외) + 업무·캘린더 보내기 실제 검수(비공개 1편 → 기록 → 받은 업무 → 콘텐츠 캘린더, 영상 삭제). 첫 예약 실행 11-14 확인 남음 | 배포 |
| 2026-11-13 | `playlist-channel-studio` v1.39 | 유튜브 올리기 기록 저장(표 `playlist_youtube_uploads`, 회원 채널 확인 뒤 저장, 워크스페이스 캘린더 연동 전제) + 로그아웃 local·서버 UA·저장공간 위젯. ego 시험 계정 v1.39·가짜 기록 거절 확인 | 배포 |
| 2026-11-12 | `free-music-studio` | Admin PC 실물 확인 1·2번 모두 통과 — 마스터링 「AI 설정 제안」 오류 없음·EQ·압축 칸 11개 중 9개 바뀜·대기열 저장 / 연주곡 「AI 작곡 기획」 재즈 피아노 트리오 장르 지킴·프리셋 242→8개로 좁힘·곡 저장 (`3a423b222`, 미리 듣기 버튼은 창에 없음) | 해당 없음 |
| 2026-11-12 | `music` v1.50 | 리믹스 결과 카드 → 가사 영상 링크(Admin PC `6d5f6d711`) + 저장공간 위젯(`5e9fea2d2`). ego lite 시험 계정으로 링크 2개·💾·가사 영상 쪽 곡 받기 확인 | 배포 |
| 2026-11-11 | `free-music-studio` | B-4 닫음 — 2번째 곡(후렴 3번·22줄) 자동 맞추기를 주인님이 듣고 고친 줄 0(22/22, 반복 12줄 포함), 「반복 가사 줄은 확인 필요」 규칙 넣지 않음(윈도우 미니PC 세션이 진행, 음악 담당이 증거 파일·운영 DB 읽기로 재확인 후 커밋) · 「내 자료함」 연동(트리거 `member_assets_sync_fms`, 코드 변경 없음) 안내를 `IMPROVEMENTS.md` 맨 위로 옮김 | 해당 없음 |
| 2026-11-10 | `ai-mastering-studio` v1.16 | 미배포 3건 묶음(Gemini 2.5 제거 `946660f65` — 12-01 종료 대비, API 키 문구, 권한 판정 동시 조회). ego 운영 v1.16·`gemini-2.5` 없음 | 배포 |
| 2026-11-10 | `free-music-studio` v1.65 | 트로트·성인가요 장르·프리셋 3개(C-17) + 엔진 업데이트 안내 넓히기(상태 막대·곡 메뉴) | 배포 |
| 2026-11-10 | `free-music-studio` 엔진 0.8.4 | 주인님 이음새 듣기 「자연스럽게 넘어가」 — 끝 이어 만들기 실물 확인 끝, 음량 보정 안 함(인수인계서 24절) | 해당 없음 |
| 2026-11-10 | `free-music-studio` 엔진 0.8.4 | Admin PC 재시험 통과 — 끝 이어 만들기 211초(곡 중간 무음 0곳)·끝 자동 줄이기 -14.9→-34.5dB(인수인계서 23절) | 해당 없음 |
| 2026-11-10 | `free-music-studio` | C-17 트로트·성인가요 장르(세부 4) + 노래 프리셋 3개 — Admin PC 3곡 시험, 주인님 「셋다 트로트 답다」(인수인계서 22절, `462596896`) | 미배포 대기 |
| 2026-11-10 | `free-music-studio` v1.64 · 엔진 0.8.4 | 0.8.3 끝 처리 실패(ffmpeg 자리에 참·거짓 전달) 고침 | 배포 |
| 2026-11-10 | `free-music-studio` v1.63 → 쇼츠 원스톱 v1.47 · shots v1.46 | D-4·D-6 무료음악 곡 → 쇼츠 원스톱·shots 배경음악 보내기 — Admin PC 실제 곡 시험 두 갈래 모두 통과(인수인계서 17절, 커밋 `d0055ed43`) | 이미 배포됨 |
| 2026-11-10 | `free-music-studio` | WAV 원음 FLAC 통일 — 주인님 「안할꺼야」로 대기 목록에서 지움(하지 않음) | 해당 없음 |
| 2026-11-10 | `free-music-studio` v1.63 · 엔진 0.8.3 | 곡 끝 처리 — 끊긴 끝 3초 자동 줄이기·「끝 이어 만들기」(ACE-Step 부분 수정 30·60·90초)·가사 길이 경고 + 마스터링 창 넓힘 | 배포 |
| 2026-11-09 | `free-music-studio` v1.60 · `ai-music-studio` v1.15 | 연계 D-4 보내는 쪽·D-8 댄스·월드 프리셋·D-9 참고곡 스타일·D-10 EQ·시각화·속도·D-11 유료 모델 비교 + 재생 강조 2곳 + 그림 기본 판 복구 | 배포 |
| 2026-11-09 | `free-music-studio` v1.59 | 곡 만들기 화면 왼쪽 메뉴·모든 화면 이동 먹통 수정(`MultiVersionPanel` `useEffect` 무한 반복 → `useMemo`, v1.57부터 있던 버그) + 「작업 대기열」 링크. 재발 방지 `docs/ERROR_LESSONS.md` 2026-11-09 | 배포(커밋된 코드만) |
| 2026-11-09 | `free-music-studio` v1.58 | 연주곡 장르 2단계(9개·세부 49개, AI 작곡 기획·프리셋 연동) + 단계 막대·AI 작사 접기(C-36) + 넓은 화면 배치(C-35) | 배포 |
| 2026-11-09 | `ai-image-studio` v1.34 | 「내 PC (무료)」로 그린 그림 갤러리 자동 저장(`/api/local-result`) | 배포 |
| 2026-11-09 | `playlist-channel-studio` v1.38 | P-6 추가 스티커 최대 3개(미리보기·MP4) | 배포 |
| 2026-11-09 | `free-music-studio` v1.57·엔진 0.8.1 · `ai-image-studio` v1.33 · `playlist-channel-studio` v1.37 | 여러 버전 한 번에(C-34)·넣을 프로젝트(C-33)·이미지 자동화 연결(D-3) / 「내 PC (무료)」 카드 / P-6 스펙트럼 3종·팔레트·파티클 | 배포 |
| 2026-11-09 | `free-music-studio` v1.55~v1.56·엔진 0.8.0 | YuE2 커버(원곡 멜로디 받아 적기, B-5 마스터PC 확인) + 커버 기록 버그(C-31)·AI 작사 옵션 접기(C-32) | 배포 |
| 2026-11-09 | `free-music-studio` v1.52~v1.54·엔진 0.7.8~0.7.9 | 노래 장르 2단계(대분류 12·세부 59) · 그림 메모리 부족 안내·자동 재시도 · 곡 만들기 두 칸·분위기 탭(C-22~C-26) | 배포 |
| 2026-11-08 | `free-music-studio` v1.41~v1.51·엔진 0.7.4~0.7.7 | 글 AI 모델 계정 저장·음악앨범 화면·VIP 새 프로그램 자동 체크(운영 DB `0057`)·FLAC 표지·금지어 계정 저장 등 | 배포 |
| 2026-11-07~08 | `free-music-studio` v1.35~v1.40 | 음악앨범(곡과 따로 그림 만들기·모아 보기)·그림으로 곡 만들기·PC 검사 정리 | 배포 |

더 앞의 이력은 각 프로그램 `AGENTS.md` 버전 기록에 있다(`free-music-studio/AGENTS.md` §4 등).

## 다음 첫 단계
1. (2026-11-29 갱신) 가사 영상 L5·U3는 v1.18에 이미 실려 끝. 지금 음악 미배포는 `music` v1.68 묶음 하나(위 「지금 하는 일」 첫 줄) — 배포 승인·순번을 받으면 묶음 고정값(`.ai/results/MUSIC-V168-RELEASE-INPUT-CC-MUSIC-01/RESULT.md`)을 다시 대조한 뒤 배포.
2. **음악 표 칸 이름을 바꿀 때 주의(2026-11-11)**: `free_music_tracks`·`ams_generations`·`music_track_variants`는 메인 「내 자료함」 트리거(`member_assets_sync_fms/ams/suno`, 마이그레이션 0059)가 읽는다 — 칸 이름·저장 경로를 바꾸면 트리거도 함께 고친다(트리거 오류 = 원본 저장 실패)
3. 새 작업이 오면: `node scripts/dev-requests.mjs list --role music` → 백로그 확인 → 플랜 → 구현. 화면을 크게 바꾼 뒤에는 배포 전에 `next dev`로 「Maximum update depth」 경고를 확인한다(2026-11-09 교훈)

## 주인님께 여쭐 것
- (없음 — 2026-11-27 Claude-music 확인: 리믹스 자동 연장 잠금 경합은 v1.65 `music-4lo8qtc7t`에 토큰 잠금·작업 번호·연장 단계 조건부 저장·저장 중 표시(`047aad92b`·`12167a302`·`6d520791a`)로 이미 고쳐져 배포됨, 실패 표시 함수는 첫 요청 실패에만 쓰여 RACE-03 해당 없음)
