# SNS (AI 인플루언서·Threads·Instagram)

작업 시작·보고·인수인계 때 [개발 문서 관리 운영](../guidelines/DEVELOPMENT.md#개발-문서-관리-운영)을 따른다.

## 현재 담당 (2026-11-28)

Claude-sns(`CC-SNS-01`)가 제품 업무를 맡는다. 현재 회신 단말은 [팀 등록부](../../.ai/TEAM.md)에서 확인한다. 사용자 범위 확정은 `msg_b945ebf2fe22`다.

- AI 인플루언서 `ai-influencer-studio/`
- Threads `threads/`, `threads-content-ops/`, `threads-affiliate-poster/`, `threads-comment-reply/`, `threads-easy-planner/`
- Instagram `insta_auto_poster/`, `instagram-comment-reply/`, `instagram-dm-reply/` 중 활성 프로그램. DM은 현재 백업으로 확인됐다.

수정 전에 카탈로그 활성 상태와 [파일 점유표](../../.ai/FILE_OWNERSHIP.md)를 확인한다. Design의 UI 작업, Support의 Threads·Instagram 키트, Backend의 제휴 API·권한·SQL 인계는 해당 역할과 Master를 통해 조정한다. AI 웹툰·4컷과 기존 Codex-sns 작업은 아래 인계 기록에서 확인한다. 무료 이미지 작업은 Claude-ebiz에게 연결한다.

현재 운영(2026-12-01): AI 인플루언서 v1.48, 웹툰 v1.36, 4컷 v1.39, INSTA v1.78, Threads Content Ops v2.25(v2.26 고정 입력·격리 화면 검수 통과, 빌드 승인 대기). 로그인 뒤 화면은 승인된 기존 시험 공간이 필요하다. 다음 작업과 근거는 [마스터 개발 플랜](../MASTER_DEVELOPMENT_PLAN_20261116.md)에 기록한다.

## 지금 하는 일 (2026-12-11, Claude-sns `term_75006143`)

운영 DB 읽기(12-11): AI 인플루언서 v1.49 · 웹툰 v1.38 · 4컷 v1.39 · INSTA(`auto-instagram-posting`) v1.89 · Threads(`auto-threads-posting`) v1.43 · Threads Content Ops v2.31 · 쇼핑제휴 v1.95 · 쓰레드 댓글 v1.29 · 쓰레드 간편 기획 v1.52 · 인스타 댓글 v1.37. 백업(작업 안 함): 카드뉴스 v1.33 · 인스타 DM v1.17.

| 순번 | 작업 | 상태 | 다음 |
|---|---|---|---|
| 1 | TCO 사진 키워드 사본 기준 맞춤 | Master·Submaster 검수 통과, GT1 로컬 `684fdf92e`(blob `9e51cbb51` = 기준 `threads/src/lib/photoKeywords.ts`). 원격 `361de5bd9`·`be291b19d` 위 패치 적용 확인 | Master 단일 순번 원격 반영 → 다음 TCO 승인 배포에 포함 |
| 2 | 공용 사본 점검기 줄 끝(CRLF) 맞춤 | 검수 통과, 로컬 `9a978c5ef`. 로컬 파일에는 원격에 없는 사본 등록 4커밋이 섞여 있어 **파일 통째 복사 금지, 패치로만**(Master `msg_c80c714a0d1f`) | Master 순번 반영 |
| 3 | 공용 master 원격 반영 | 로컬·원격 11-30부터 갈라짐(로컬만 1,344·원격만 52). 직접 push 일시 정지, Master 단일 반영(`msg_6eba86238c79`, 전체 세션 공지 완료) | Master 결정대로 |
| 4 | Perplexity 옛 Sonar 호출 | SNS 9개 앱 0건(Threads·TCO·INSTA는 12-06 `/v1/agent` 전환 반영, 나머지는 OpenAI만). `labs/kit-threads`만 옛 방식 — Support 키트 몫 | 없음 |
| 5 | TCO 접근성 `47b83081c` | 내용이 운영 v2.31에 포함(SchedulerModePicker는 방향키·포커스까지 보강된 판) — 12-01 「다음 묶음 후보」 종료 | 없음 |
| 6 | 카드뉴스 사진 키워드 사본 | 백업 카테고리라 보류 | 주인님 재가동 지시 때만 |
| 7 | 쓰레드 댓글·인스타 댓글 공통 적용 3가지 | 저장공간 위젯 한 줄·로그아웃 local·서버 로그인 기기 정보, 로컬 `648011a54`(8파일, tsc 통과, pending-check 「[공통]」 0) | 미배포 대기 — 각 프로그램 다음 배포 때 버전 +0.01과 함께, 원격 반영은 Master 순번 |
| 9 | 쓰레드 간편 기획 공통 적용 3가지 | 위젯은 독립 운영 모드 제외 조건(`!IS_STANDALONE`), 로컬 `95dc7a413`(tsc 통과, 「[공통]」 0). 이로써 SNS 활성 프로그램의 공통 미적용 0(남은 것은 백업인 카드뉴스·인스타 DM뿐) | 미배포 대기 — 다음 배포 때 버전 +0.01, 원격 반영은 Master 순번 |
| 8 | ACTIVE_WORK 옛 SNS 줄 정리 | Claude-master 승인으로 정리 `535c90e28`(카드뉴스 보류 표기·끝난 항목 삭제) | 원격 반영은 Master 순번 |

## 지난 현황 (2026-12-01, Claude-sns `term_76f22608`)

**12-01 현황**

| 순번 | 작업 | 상태 | 다음 |
|---|---|---|---|
| 1 | Threads Content Ops v2.26 | 고정 입력 앱 트리 `5a1d4500`(A agy 4커밋·B v2.25 뒤 커밋·C `41a9f2acd` 카테고리 창·D `8f706ab76` 쿠팡 등록 제외 + 버전 1줄), 시험 54/54+빠진 3개·tsc 0, GT1 격리 화면 재검수 통과(`msg_345c36004453`) | 주인님 비용 승인(요청 `67198db8`) → Master 빌드·DB 버전·배포 뒤 확인. 근거 `.ai/results/TCO-V226-INPUT-PLAN-20261201-CC-SNS-01/` |
| 2 | Threads Content Ops 다음 묶음 | agy 접근성 `47b83081c`(FreePhotoPicker 375px·44px, SendToWorkspaceButton·SchedulerModePicker) — v2.26 입력 밖(Master `msg_3b50884969eb`) | v2.26 배포 뒤 다음 묶음 후보 |
| 3 | 「포스팅됨」 첫 실게시 | 주인님 승인으로 시험 계정 INSTA 피드 1건 `https://www.instagram.com/p/DgZA9Z9jzzJ/`, 기록 1행 Master 수락(`msg_c0679cde962b`) | 다른 앱(인플루언서·웹툰·4컷) 기록 확인은 실게시 승인 범위 따로 |
| 4 | 백필 | 후보 7파일/4글 읽기 고정(인플루언서 1·관리자 INSTA 6, 모두 보관 예외 회원), 4호출 실행안·멈춤 조건 `.ai/results/SNS-BACKFILL-DRYRUN-20261201-CC-SNS-01/` | Master 순번(실행 전 확인 쿼리 7/7·시작 1행) |
| 5 | SNS 7개 운영 대조 | INSTA·Threads 포스팅·AI 기획 운영=저장소, 쇼핑제휴·쓰레드 댓글·인스타 댓글은 매뉴얼만 미배포(모아서 배포) `.ai/results/SNS-PENDING-DEPLOY-AUDIT-20261201-CC-SNS-01/` | 다음 배포 때 함께 |
| 6 | Lab(`AIMaster_dev`) | 현재 로그인 계정의 BUYLIFE-DEV 조직에 프로젝트 없음(`AWW-V170-QA`만), MCP 권한 오류 | 주인님 위치 확인 → R2 회수 응답 모양 시험 |

**11-29 현황 (Claude-sns `term_76f22608`, 개발 문서 관리 운영 적용 — Master `msg_66455dd4e75a`)**

| 순번 | 작업 | 상태 | 다음 |
|---|---|---|---|
| 1 | AIF v1.45 배포(주인님 빌드 1회 승인) | 좁은 후보 트리 `41f74b9c`(운영 `3d945e49` + 30경로: src 19·시험 8·시험 자료 3) Master 수용 `msg_c0f4c8ddbfbe`. 같은 입력 대조 실패 16 동일·후보 전용 0 | Master 빌드 순번(GIF 다음) → v1.45 버전·빌드·DB·캐릭터 생성 「출력 설정」 모델 칸 확인 |
| 2 | 저장 안 된 사진 안내 | 격리 패치 `8ba3314e` Mac 48/48, Master 공유 반영(7경로, 커밋 전) | v1.45에 포함 |
| 3 | 매일 예약 릴스(보관 AI 영상) | 격리 패치 `afc9f7e7` 집중 13/13·tsc 0, 검수 기준 원본 `.ai/results/SNS-AIF-DAILY-REELS-CC-SNS-01/` | Mac 검수 재개 |
| 4 | 인스타 실제 게시 시험 | 성공 1회 `https://www.instagram.com/p/DgUijNojU1a/` | 주인님 앱에서 삭제(요청 `31cdc708`) |
| 5 | 실제 생성 시험 | 이미지 1·영상 1 성공, 약 0.22달러 추정(청구 미확인), 같은 얼굴 미확정 | 없음(영상 모델 값 seedance로 바뀜, 이전 값 미확인) |
| 6 | 틱톡 샌드박스 | 주인님 개발자 사이트 작업 대기 | 요청 `ebd036f0` |
| 7 | 게시 전 자동 재저장 · 원본 「포스팅됨」 표시 · 공용 「포스팅됨」 운영 적용 | 주인님 진행 결정 | 앞 단계 인수 뒤(자동 재저장), Master 운영 순번(포스팅됨) |

**11-28 저녁 현황 (Master `msg_94a16326f3bb` SNS-RELEASE-EVIDENCE-RECONCILIATION)**

| 순번 | 작업 | 상태 | 다음 |
|---|---|---|---|
| 1 | 웹툰 v1.35 외부 대체 동의 v3 | 운영 반영(`edd7399cf`, 앱 트리 `093fb446`), 맥미니 운영 검수 통과 | 없음 |
| 2 | INSTA 주식 초안 가져오기 `26879ba29` | 맥미니 독립 검수 20/20 | 없음 |
| 3 | INSTA v1.77 | 운영 `dpl_4qEdgGT8…`(`802bba988`), DB v1.77 한 줄 | 없음 |
| 4 | 인스타 실제 게시 시험 | 대기, 실발행 0 | 시험 계정·연결 인스타·공개 범위 확정 뒤 맥미니 작업 |
| 5 | 공용 스테이징 잠금(`.git/index.lock` 14:38~) | 대기, 조작 0 | Master 승인 뒤 복구 |
| 6 | 공용 스테이징 맞추기(웹툰·AIF·INSTA 경로) | 대기 | 잠금이 풀린 뒤 |

주인님 지시(11-28): **AI 인플루언서 남은 작업 최우선.** 함께 일하는 검수 세션 — 일반 테스트·재현은 **Codex-mactest**(`CX-QA-01`, 맥미니 `term_2fdeb224`), 윈도우 전용 실행 검수는 **Codex-Test**(`CX-QA-WIN-01`, GT1 `term_13a58427`). 배정·완료 확정은 Codex-master.

| 프로그램 | 작업 | 상태 | 근거 |
|---|---|---|---|
| AI Influencer | v1.44 최소 묶음(갤러리 개별 삭제 보호 + 이관 보완, 틱톡 제외) 후보 앱 트리 `f79b0926` | **완료(기존 v1.44 배포로)** — Master `msg_25f25b7f78d2`: 배포 원본 `3d945e49`와 후보 `f79b0926` 차이는 version.ts 한 줄, 빌드·Mac 재검수 대기 해제(2026-11-29) | `.ai/results/AIF-V144-SCOPED-RELEASE-READINESS-CC-SNS-01/`, `.ai/results/AIF-V144-LEGACY-COMPAT-MOCK-CC-SNS-01/` |
| AI Influencer | 캐릭터 자료 이관·임시 파일 회수 연결 → 저장 스위치 `AIF_PERSONA_STORE=v2` | v1.44 뒤. 실행 위치 Master 결정, 스위치는 운영 환경변수 변경 별도 승인 | `ai-influencer-studio/docs/HANDOFF_20261126_TO_CODEX_SNS.md` §2 |
| AI Influencer | 영상 회원 점유 스위치 `AIF_VIDEO_MEMBER_LEASE` | 꺼짐 유지. 켜기 전 운영에 `aif_video_member_lease_holds` 함수 추가 필요 | 위 결과 문서 §3 |
| Threads Content Ops | 미검수 3커밋 + 카테고리 창(375px 이름·초기 포커스·글감 수집 닫은 뒤 포커스 복귀) 격리 후보 | Codex-mactest 재검수 8/8 통과 → Master 공용 커밋 `41a9f2acd`(12-01), v2.26 입력 C | `.ai/results/THREADS-CONTENT-OPS-CATEGORY-MODAL-FOCUS-RETURN-CC-SNS-01/` |
| Threads·Instagram 6개 | `threads`·`threads-affiliate-poster`·`threads-comment-reply`·`threads-easy-planner`·`insta_auto_poster`·`instagram-comment-reply` 미배포 대기 점검 | 완료(12-01, 위 12-01 현황 5번) | `.ai/results/SNS-PENDING-DEPLOY-AUDIT-20261201-CC-SNS-01/` |

## 담당 인계 이력

> **당시 AI 인플루언서 담당 (2026-11-27 지시)** — Claude-sns(`CC-SNS-01`)는 GT1_MEGA `term_115f7ed6-c046-4f6d-b033-d5f06078dbf4`에서 인플루언서 마무리를 맡는다. 작업표 `d21b58b22`. 이전 SNS 단말의 웹툰 검수는 `7ab5acda7` 인계 후 중단, Codex-sns와 겹치는 제품 범위는 Codex-master 확인 전 편집하지 않는다.

> **앞선 Claude-sns 복귀 기록 (2026-11-27)** — Claude-sns(`CC-SNS-01`, GT1_MEGA `term_8cbca402-ae49-4464-90c0-e69f3ecd71b1`)는 미배정 웹툰·4컷의 다음 업무를 맡는다. Codex-sns(`term_9c2ec534-9aab-4905-a736-10d3479e0412`)는 진행하던 AI 인플루언서 A~D와 v1.41 근거·승인 절차를 이어간다. Codex-master가 맡은 파일과 범위를 조정한다. 블로그의 SNS 겸임은 종료됐다.

> **🔁 이전 담당 겸임 기록 (2026-11-26 주인님 지시: 「너가 sns담당자야」「역활 지침에 추가하고 master와 다른 세션에 전달해」)**: 블로그 담당 Claude(Blog) **`CC-BLOG-01`**(윈도우, Orca 터미널 `term_75d65694-bb37-4a9e-a9ca-4f8b93be7b56`)이 **SNS 담당(`CC-SNS-01` 역할)도 함께 맡는다.** AI 인플루언서(`ai-influencer-studio/`)·`ai-webtoon-studio/`·`four-cut-comics/`의 소스·문서·시험·요청은 이 세션이 직접 처리하고, 「SNS 담당 몫이라 건드리지 않음」으로 미루지 않는다. 아래 `CC-SNS-01` 이름의 기록·점유 줄은 같은 역할의 이력이다(다른 세션이 아직 그 이름으로 작업 중이면 점유를 확인하고 Master가 조정). 보고는 그대로 Master(run_6e348395e1fe)로.

- 당시 호칭은 **Codex-sns**였다(2026-11-27 주인님 지시). 윈도우 메인 PC `GT1_Mega`의 Orca 터미널 `term_9c2ec534-9aab-4905-a736-10d3479e0412`에서 응답했다.
- 맡은 폴더: `ai-influencer-studio/`(공식 표시명 「AI Influencer」), 분석 문서 `docs/analysis-ai-influencer-20261118/`
- 담당 범위(2026-11-23 주인님 「너가 SNS담당자야」): SNS 분야 프로그램 담당. 담당이 비어 있던 `ai-webtoon-studio/`(공용 인스타 게시 코드 기준)·`four-cut-comics/`도 이 역할이 맡는다 — 다른 담당 배정을 요청하지 않고 직접 처리한다.
- 재사용 대상(다른 담당 폴더, 읽기 전용·협의 후 사본): `ai-video-studio/`(Movie), `shorts-onestop-studio/`(Movie)
- 카테고리: 인스타·SNS
- 주력 업무: 실사형 가상 인물 이미지·쇼츠 자동 제작(W00~W09) 설계·구현
- 지정: 2026-11-18 주인님 직접 지시(호칭·개발 담당). Master 작업표 등록은 Master 몫
- 팀 ID: `CC-SNS-01` (Master `CX-MASTER-01` 지휘, 공통 절차 `harness/README.md`·`harness/roles/CLAUDE_CODER.md`)
- 마지막 갱신: 2026-12-11 KST (Claude-sns `term_75006143`, 운영 버전 대조·공용 사본 패치 2건 검수 통과·Perplexity 옛 호출 0건·원격 반영 절차)

## 2026-11-27 진행 기록

- AI 인플루언서 v1.41 운영 전환과 캐릭터 관리의 설명·참고 이미지 모드 검수 완료. Vercel `dpl_DN1sEnTUzx2CMbEXQee6M2wKgHYp`. 운영 카탈로그 마지막 확인 값 v1.40.
- 캐릭터 이관 안전장치 로컬 반영 `01f73aa04`, 집중 시험 34/34. 자료 이관 실행과 임시 파일 회수 및 저장 활성화가 남았다.
- 갤러리 삭제 및 영상 스튜디오 참조의 격리 검증 8개 조건 통과. 화면·쓰기 경로 연결과 운영 검수가 남았다.
- 이미지·영상 실계정 시험 결과는 `D:/PDS/AI-Influencer-Model-QA-20261127/검수-결과.md`. Master 및 관련 담당자에게 결과 전달.

## 2026-11-27 작업표
| 프로그램 | 작업 | 시작 | 상태 |
|---|---|---|---|
| AI Influencer | v1.38 배포 묶음(코드 완료) + 운영 DB 순서 0077 → D2 → 글 저장 표 → v1.38 | 2026-11-26 | 대기 — 0077보다 먼저 진행 가능 여부 Master 판단 대기(`msg_dbe1064ed55b`), 빌드 1회 주인님 승인 보존 |
| AI Influencer | 페르소나·소재 새 저장 방식(1~3단계 코드 완료, 스위치 꺼짐) | 2026-11-25 | Lab 확인 멈춤 — Supabase DEV 연결 권한(주인님 확인 필요) |
| AI Influencer | 개발 플랜 `docs/IMPROVEMENT_BACKLOG.md` 갱신 | 2026-11-26 | 완료 `cd610942e` |

## 대기 중 (주인님 승인·결정 대기 포함)
| 프로그램 | 작업 | 기다리는 것 | 근거 문서 |
|---|---|---|---|
| AI Influencer | ~~D2 운영 SQL~~ — **완료**(운영 `aif_quota_state_d2` 적용, 2026-11-28 확인) | — | docs/APPLY_PREP_20261124_R1_D2.md |
| AI Influencer | ~~플랫폼별 글 저장 표~~ — **완료**(운영 `aif_platform_texts` 있음, 2026-11-28 확인) | — | ai-influencer-studio/docs/APPLY_PREP_20261124_PLATFORM_TEXTS.md |
| AI Influencer | 틱톡 올리기 — 공식 API 초안 보내기(video.upload) 방식 | 주인님 결정 + 시험용 틱톡 개발자 앱(주인님 로그인) | ai-influencer-studio/docs/RESEARCH_20261124_TIKTOK_OFFICIAL_API.md |
| 공용(insta-post-images) | 「포스팅됨」 표식 기록/활성화 분리 — 시험 후보 완료(c4fbe1397·92407f6a3, 격리 16/16, Mac 정적·Windows 독립 통과) | 운영 SQL·백필·활성화 순번은 Master가 아직 열지 않음 | ai-influencer-studio/docs/DESIGN_20261124_MARKPOSTED_RECORD_ACTIVATE_SPLIT.md |
| AI Influencer | ~~페르소나·소재 새 저장 방식 Lab 확인~~ — **종료**: 주인님 「메인 db에서 그냥 작업해」(11-26)·「본서버에서 작업해」(11-28). 운영 DB 응답 모양 확인(P2) 완료, 코드는 v1.43에 포함·스위치 꺼짐 → 「지금 하는 일」의 이관·스위치 줄로 합침 | — | 요청함 12f0acec(닫힘) |
| AI 웹툰 | 무료 대체 그림이 외부 서비스로 줄거리를 보냄(쓸지 회원이 고르게), 원고가 브라우저에만 저장(저장 실패 알림) | 정책 판단(주인님) — 이번엔 외부 전달 안내 문구만 붙임 | ai-webtoon-studio/docs/IMPROVEMENTS.md 2026-11-13 |
| 메인 사이트(다른 담당) | 관리자 회원 삭제 사전 확인에 인플루언서 청구 연결 개수 추가 — 청구 표가 운영에 적용될 때 함께 | Master의 담당 배정(제 범위 밖) | 회신 `msg_4d566748dffa` |
| 저장소 | 미푸시 커밋 푸시 | Master 순번 | 요청함 |
| AI Influencer | 상위 모델 품질 비교(P0) · 원본 저장 운영 ON | 프로그램 완성 후 최종 시험 / 선행 조건 15개(W00_BASELINE §14-B) | W00_BASELINE |

## 최근 완료 (최근 10개)
- 2026-11-25 티스토리로 보내기 두 창 실전송 통과(블로그 담당 시험·Master 수락 msg_c27f2f7681ef) — 네이버·티스토리 블로그로 보내기 둘 다 통과, IMPROVEMENTS 맨 위 기록
- 2026-11-24 공용 「포스팅됨」 게이트 시험 후보 완료(Master 수락 msg_555d31d58ac3): 기록 전용 함수·구 RPC 대상 버킷 자동 등록 생략·등록 표 앱 역할 표/열 쓰기 회수, 활성화는 승인 회차 고정 SQL 틀(개수·길이 접두어 식별값·0건 승인·권한 재취득 중단). 운영 읽기로 service_role 직접 등록 우회 경로 발견·차단 설계.
- 2026-11-24 AI Influencer PLAN6 MP4 순수 검사기(dbb69002d, 실제 mp4-muxer 대조) + 맥미니 반례 보완(556adf3cb).
- 2026-11-24 AI Influencer **v1.37 배포**(클립보드 자동 복사 제거) · 블로그 두 창 실검수(승인 APR-SNS-20261124-BLOG2 1회 사용): 네이버 PASS, 티스토리 받는 쪽 미배포 404.
- 2026-11-24 AI Influencer 남은 작업 1~4 커밋(키 지우기·Header 삭제·ControlPanel 분리·글 저장 표) + 틱톡 공식 API 조사(61823f538) + 푸시 읽기 점검(1,658커밋 중 SNS 143, 대량 삭제 없음).
- 2026-11-24 AI Influencer **v1.36 운영 배포**(ai-influencer-studio-prwnkasu8, 버전 d634fb458·문서 fad92f16b): 인스타 피드 매일 예약·블로그 보내기 준비 신호 수정·단계 표시 수정·저장 용량 검사 사본. 맥미니 단계 표시·매일 예약 화면 PASS.
- 2026-11-24 디자인 「무료음악과 같은 UI」 구현(65b361b3e·aa8f9cf3e) → 주인님 선택으로 배포 전 취소·원래 디자인 복원(b805d5761).
- 2026-11-24 운영 DB **R1**(20261124075137, applied_ok, f99c761d8 기록)·**0078** xAI 키 허용(20261124075515, 값 67·xai 위치 확인·키 336행 불변) 적용, 순번 반환.
| 날짜 | 프로그램·버전 | 한 일 | 배포 |
|---|---|---|---|
| 2026-11-24 | AI 웹툰(미배포) | 설정 창 모델 선택 적용(글 모델·무료 렌더러 선택 시 유료 그림 건너뜀·외부 전달 안내), 시험 32/32·tsc 0 | 미배포 대기 |
| 2026-11-24 | AI Influencer(격리 후보, 미적용) | C9k-2(2f5eb3237): S4 drift 기록 → 시도 되돌림·최대 3회, 소진 시 RESOLUTION_UNSTABLE 0쓰기. 격리 PG 7/7 두 번, 변이 2종 검출 | 미적용 |
| 2026-11-24 | AI Influencer v1.33 | 구글 블로그 사진(공개 저장소·발행 1년) · 블로그로 보내기 A안 · 유튜브 예약 공개 · 블로그 예약 취소 오류 수정(피해 0) · W01y · 움직임 예시 6개. 유튜브 예약 실제 1회 → 12:52 공개 전환 확인(13:03) | 운영 v1.33 |
| 2026-11-23 | AI Influencer v1.32 | 갤러리 생성 정보(모델·프롬프트), 영상 Kling 3.0 추천·Seedance 2.0 제외, 실사 인물 영상 비교 시험·레퍼런스. blog-publish 공용 등록 확인(블로그 담당) | 운영 v1.32 |
| 2026-11-23 | SNS 묶음 4개 배포 | AI 인플루언서 v1.31 · 웹툰 v1.34 · 4컷 v1.38 · INSTA v1.75(로그아웃 범위·저장공간 위젯 포함) | 운영 |
| 2026-11-23 | AI Influencer v1.30 | 워드프레스·구글 블로그 올리기(초안·발행·예약), 워드프레스 초안 실제 성공 | 운영 v1.30 |
| 2026-11-23 | AI Influencer v1.29 | 쓰레드·릴스 예약 게시, 실제 예약 2건 자동 게시 성공 | 운영 v1.29 |
| 2026-11-23 | AI Influencer v1.28 배포 | 실제 시험 전부 성공, 게시 기록 표 적용, 캐릭터별 주간 그래프·갤러리 AI 영상·블로그/영상 합치기 보내기. 빌드 1회 `ai-influencer-studio-mkjv5sd22` | 운영 v1.28 |
| 2026-11-23 | AI Influencer(미배포) | 페르소나 묶음(a06336559) · 매뉴얼 4단계(ef1edcaf5·99cc9b771) · AI 영상(e51d41b30). 시험 653/653·로컬 빌드 통과 | 미배포 대기(v1.28) |
| 2026-11-23 | AI Influencer(미배포) | 프롬프트 템플릿·AI(05b6f8ab2) · 텍스트 모델 선택·네 박스(282701de5) · 플랫폼별 글(dd1ab96a0). 시험 610/610·로컬 빌드 통과 | 미배포 대기(v1.28) |
| 2026-11-23 | AI Influencer(미배포) | 작업 갤러리(7f2e03ce4) · 쓰레드(90e9fc74e) · 쇼츠·릴스(e8dde2049) · 페르소나(06bec4b7e) · cron-job 기본(d6461994f) · 화면 안 연결(46ad46c48) · 틱톡 조사. tsc 0·시험 584/584 | 미배포 대기(v1.28) |
| 2026-11-23 | AI Influencer(미배포) | API키·모델 전용 페이지(d3f9f124e) · 작은 사진 뒤채움·용량 안내(0cc2f86db) · 플랫폼 연동 1단계(7b7fd394f) · 2K/4K 실제 생성 성공. tsc 0·시험 531/531 | 미배포 대기(v1.28) |
| 2026-11-23 | AI Influencer(미배포) | 게시·일과 예약 만료 주소 갱신(68e24fa6a) · 히스토리 작은 사진(d56fa56d2) · 저장공간 위젯 제안. tsc 0·시험 515/515 | 미배포 대기(v1.28) |
| 2026-11-23 | AI Influencer(미배포) | 히스토리 사진 보정 · 실제 값 표시 · 40MB 원본 저장 · 이미지 담당께 실사 모델 요청 9건(77422ce5d). tsc 0·시험 505/505, 실제 생성·화면 미확인 | 미배포 대기(v1.28) |
| 2026-11-23 | AI Influencer(미배포) | 히스토리 원본 저장(3MB 이하) · Replicate/fal 선택 · GPT 첫 인물 · 네 곳 키 창. tsc 0·시험 477/477, 실제 호출·화면 미확인 | 미배포 대기(v1.28) |
| 2026-11-22 | AI Influencer(미배포) | 외부 제작자 푸터와 외부 사이트 버튼 삭제(주인님 지시), tsc 0·시험 450/450. 다른 폴더 2곳은 담당께 넘김 | 미배포 대기(v1.28) |
| 2026-11-22 | AI Influencer(격리 후보, 미적용) | C9k-1(768595cb3): 매핑 쓰기는 전용 함수 하나(결합 잠금 + 계획 행, 계획 없는 INSERT/DELETE/TRUNCATE는 소유자도 거절) · 사용 중 연결(등록부 행·열린 비용) 해제·교체 거절, 일괄은 전부 아니면 0 · 회원 삭제 FK restrict · 청구 대상 기록이 잠금 없이 매핑을 읽던 경합을 결합 공유 잠금으로 막음. 시험 12/12 두 번, 보강 트리거 뺀 변형은 경합 시험 실패 | 미적용 |
| 2026-11-22 | AI Influencer(문서만) | PLAN6 게시 조건표 §3을 공식 문서로 확인(3895885a5) — 쓰레드 사진·영상 조건과 24시간 250건, 릴스 AAC·목차 앞·3초~15분·300MB·1분마다 5분 이내 조회, 인스타 하루 한도 100/50 불일치, 유튜브 쇼츠 분류(정사각·세로 3분 이하). 새 위험: 공용 `encodeMp4`가 AAC 미지원 브라우저에서 Opus로 바꿔 릴스·쓰레드 규격 위반 → 올리기 전 소리 형식 검사 제안 | 해당 없음 |
| 2026-11-22 | AI Influencer(문서만) | PLAN6 R4·R5·R6 재사용 파일 원문 대조(058afd51b·e3e13ff8e) — 영상 3파일은 공용 사본, MiniMax는 fal 경유만, 4.5MB 응답 한도, 쓰레드·인스타 게시 코드는 공용 아님(일부 이식), 릴스 5분 대기는 300초 초과라 접수·확인 분리, 유튜브는 브라우저 직접 resumable 업로드 | 해당 없음 |
| 2026-11-22 | 메인 사이트(읽기만) | 회원 탈퇴 조사 — 스스로 탈퇴 기능 없음, 계정 삭제는 관리자 삭제 하나뿐이며 확인 목록에 인플루언서 청구 연결이 빠짐(회신 `msg_4d566748dffa`) | 해당 없음 |
| 2026-11-20~21 | AI Influencer(격리 후보, 미적용) | W02 원장 격리 후보 U1~U5a·U5b-1, S1~S5(C9l까지) — 단계마다 Mac 검수 반영, 격리 PG 시험만(예: S5 16/16, S4 16/16, S2 26/26). 제품·운영 적용 0 | 미적용 |
| 2026-11-20 | AI Influencer(미배포) | 이미지 모델 선택: Gemini 3개(72f14b895·f02278523) → 사전 읽기 취소·시간 제한(03b0d181d)·키 조회 뒤 취소(ec574b4a5) → 실사 기준 공급자 선별(78baf748c) → OpenAI 편집 3모델(a27ea1426·eb3e615c9) → 비율 검증(1dac686ac). Mac 독립 검수 모두 수락. 시험 450/450 | 미배포 대기(v1.28) |
| 2026-11-20 | AI Influencer(미배포) | 글 생성: 미리보기 모델 교체(9f735bae6) · 모델 목록(5593c783c) · 입력·응답 검사 순수(21e15979b) + 연결(ab213ca33) · 나이·성별 검사(3aa1e2bc9) | 미배포 대기(v1.28) |
| 2026-11-20 | AI Influencer(운영 무변경) | 운영 사전 읽기(R1 대상 모양·한도 판정 17개 점검, 세 함수 지문이 저장소 원문과 일치) + 적용 회차용 읽기 전용 확인 조회문 2개와 격리 시험 10/10(fa18a7640). R1 `apply_migration` 1회 시도는 확인 창 만료로 미실행(운영 무변경 재확인) | 해당 없음(운영 쓰기 0) |
| 2026-11-19 | AI Influencer(후보만, 미적용) | R1 예약 기본값 DB 후보 6판(두 칸·표 2·함수 7, 670c4f6b3) · 저장 한도 판정 수정 후보와 원복(c1c5c92e5) — Mac 재검 통과. 주인님 결정: 요구 6건 순서, 보관 1년·번호 유지·메모 유지 | 미적용 |

## 다음 첫 단계
- **2026-12-11**: 위 「지금 하는 일」 표부터 본다. 원격 반영은 Master 단일 순번(직접 push 금지). 보고·요청 주소는 `orca terminal list`로 살아 있는 Master 주소를 먼저 확인한다(12-11 Codex-master `term_067f88ff`, 옛 `term_3e0cc466`은 꺼짐). TCO가 배포되면 Codex-gt1test(`term_5e8564ec`)에 보이는 창 화면 확인을 요청한다. 아래 11-26 이전 줄은 이력이다.
- **2026-11-26 임시 인계**: Claude(SNS) 크레딧 소진으로 Codex(SNS)가 임시 담당 — 먼저 `ai-influencer-studio/docs/HANDOFF_20261126_TO_CODEX_SNS.md`를 읽는다(오늘 끝난 것·남은 일 순서·틱톡 진행 단계·운영 적용/배포 관례).
- **완료(2026-11-25)**: 매일 반복 예약 11-24·11-25 둘 다 자동 게시 확인 — 매일 예약 통과.
- **페르소나·소재 연결(2026-11-25 주인님 「진행해」)**: 1~3단계 코드 완료·Mac 재검수 반영(1d4e3f510 → 38ae35467 → 87036030a, 스위치 꺼짐). 4단계 Lab 확인은 DEV 연결 권한 복구 뒤.
- 영상 합치기 바로 보내기 화면 확인: 맥미니 Codex 회신 대기(무비용 요청 2026-11-24). 운영 member_assets 등록은 시험 계정 8/8 확인.
- 2026-11-23 이어서: 게시 기록 표 승인되면 SQL 제시 → 예약·기록·플랫폼별 그래프. 실제 시험(영상 포함) 승인되면 시험 → v1.28 배포.
0. `orca orchestration check`로 C9k-1(768595cb3)·C9k-2 검수 결과를 본다. 지적이 오면 그 반영부터(C9k-2는 C9k-1 위에 얹혀 있어 C9k-1을 고치면 C9k-2 시험도 다시 돌린다). 운영 작업 없음. 결정은 주인님이 2026-11-22에 모두 내리셨다.
1. R1 재실행: 주인님이 자리에 계신지 확인 → `aif_r1_scheduler_postcheck.sql`로 `not_applied` 확인 → `apply_migration` 1회 → `applied_ok` 확인 → `supabase/migrations/`에 기록 커밋(push 없음). 한도(D2)는 0077 적용 뒤 별도 회차. 둘을 동시에 실행하지 않는다. **순서 정정(2026-11-23 Master `msg_debf9af98198`): R1 → 0078 → 0077 → D2. 이 줄과 다른 표기의 「한도 먼저」는 이전 순서다. 회신은 새 적용 승인이 아니며, 주인님이 확인 창을 처리할 수 있는 회차를 먼저 맞춘다.**
2. 순번을 기다리는 동안에는 쉬지 않고 승인 범위 안(무비용·내 경로·운영 쓰기 0)의 일을 골라 Master에 알리고 진행한다(주인님 지시 2026-11-20).
3. 아래는 2026-11-18 기준의 예전 후보 목록이다(참고). 원본 자산(W01) 쪽에 남은 후보: G5 근본 해소(저장 ON 뒤 자산 참조 — §21-6 A, 또는 스트리밍 실증 B) · 공급자 등급별 실제 크기 실측(유료 — 주인님 승인 필요) · 저장 안내의 실제 화면 검증(스위치 off라 응답을 흉내 내야 함 — 방법은 Master 확정) · P3 집계의 호출 경로(관리자 확인 라우트 — 운영 절차 확정 뒤) · P4 운영자 승인 전이(운영 절차가 정해진 뒤) · 화면의 저장 결과 표시 · 응답 4.5MB 한도(G5) · 운영 ON 준비(실 DB 적용·권한·실행 시간 실측 — 별도 승인). 어느 것도 임의로 시작하지 않는다. migration 적용·버킷·ON·예약 등록·실 삭제는 하지 않는다.

## 주인님께 여쭐 것
- AI Influencer 플랫폼 올리기 — 게시 기록 표 1개(예약·기록·그래프)·네이버/티스토리 방식(`ai-influencer-studio/docs/PLAN_20261123_PLATFORM_PUBLISH.md`)
- AI Influencer 틱톡 방식 — 내려받기(추천)/AIMaster 앱 예외/샌드박스(`ai-influencer-studio/docs/RESEARCH_20261123_TIKTOK.md`)
- AI Influencer 페르소나 보관 — 중앙 정리 함수에서 `library/` 폴더 제외 한 줄(운영 DB)
- AI Influencer 실제 시험 — 페르소나 같은 얼굴 생성(유료), 플랫폼별 실제 게시 1회, AI 영상 최저가 1회(약 $0.18)
- `ai-image-studio` 담당 세션 배정(2026-10-31부터 비어 있음, Master에 요청 `msg_b53fdbacd3e6`)
