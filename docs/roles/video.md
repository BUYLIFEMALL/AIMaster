# 영상

작업 시작·보고·인수인계 때 [개발 문서 관리 운영](../guidelines/DEVELOPMENT.md#개발-문서-관리-운영)을 따른다.

> **현재 담당 Claude-video**. 사용자 지시 전달 msg_49eb5518460c로 term_24c8cab8이 영상에 복귀했고, 2026-11-28 현재 Orca 주소는 팀 등록부와 같은 `term_04e0c718`이다(Master 확인 msg_8302c436cf3c). 블로그 인계 33a7350eb, 후임 수락 msg_53d7694d423d. 원스톱 v1.62 배포(11-28), MVS v1.34 배포 순번 대기.

- 담당: **Claude-video**(`CC-MOVIE-01`, `video`, `claude-win-video`). GT1_MEGA `term_04e0c718-197d-4bdc-9f03-5fb778e32edd`(2026-11-28 기준, 이전 `term_24c8cab8-06b6-4288-b3c7-661414b7ccd5`). Codex(Video)가 인수한 기존 범위는 Codex-master가 별도 인계 순서를 지정할 때까지 유지한다.
- 임시 작업 세션: `codex-win-20261126-video`(GT1_Mega, Edge 실제 창) · 현재 Orca `term_d732e990-a67f-4dff-ba40-9afb58e7a55d`(회신 `msg_4ac6e78fedde`) · Master 인수 보고 `msg_85413da28a47`
- 맡은 폴더: `ai-video-studio/` · 공용 `ai-video-*` 기준 코드 · 영상 합치기 공용화(`video-edit-composer` 예정) · `infinite-loop-video/` · 내 PC 렌더러 영상 쪽(`video-to-gif/local-renderer` 영상 명령) · 실제로 함께 맡아 온 폴더: `shorts-onestop-studio/`(v1.62) · `shots/`(v1.52) · `music-video-studio/`(v1.33, 음악 담당과 겹침) · `video-to-gif/`(v1.33) · `youtube-viral-studio/`(v1.30) — 버전은 2026-11-18 코드 `version.ts`·이 파일 배포 기록 기준
- 카테고리: 유튜브·멀티미디어(영상)
- 주력 업무: 영상 연동 레퍼런스·영상 합치기·무료 브라우저/내 PC 렌더
- 마지막 갱신 2026-11-30 · Claud-video(GIF v1.36 운영 반영·GIF·WebP 왕복 완료·원스톱 v1.63 입력 고정·v1.62 실화면 확인 착수). 그 전 2026-11-29(GIF V4 길이·색 수정 커밋 3개, Master 개발 문서 관리 운영 지침 `msg_5f9a22eae13d` 적용). 이전 갱신 2026-11-28 · Claude-video. [임시 인수](../HANDOFF_20261126_VIDEO_TO_CODEX.md)

## 2026-11-27 진행 및 검수

- **뮤직비디오 자동화 v1.33 운영**. 왼쪽 보관함과 파일당 300MB를 반영했다. 시험 계정의 50.5MB와 300MB 합성본은 저장 완료됐고, 300MB+1바이트 요청은 거절됐다. Edge에서 300MB 재생·다운로드·SHA-256 일치와 시험 데이터 정리 후 빈 목록을 확인했다. 작품 화면의 최종 렌더·저장 버튼 경로와 한글 다운로드 파일명은 후속 확인 대상이다. [운영 검수](../../.ai/results/MOV-MVS-ARCHIVE-300-RELEASE-PREP-CC-MOVIE-01.md)
- **GIF 개인정보 가림 M4 후보** `b2acfd842`. 시험 59/59·타입 검사와 Edge의 네 유형·취소·교체·모바일 폭을 검수했다. Codex-test가 고정 영역의 WASM MP4 출력·재생을 확인했다. 후속 합성 Edge 검수 `e3bba8517`에서 샘플에 걸친 0.24초 노출을 검출했고 샘플 사이 0.20초 노출은 놓쳤다. 이동 글자는 세 시각에서 후보로 나왔으며 이동 경로 전체 가림은 미검증이다. 미배포. [검수](../../.ai/results/MOV-M4-GIF-PRIVACY-READ-CC-MOVIE-01.md)
- **Scribe M3 시험** `4a059ce84`. 지정 계정의 합성 한국어 60초 한 건을 2.50초에 받아썼다. 정규화한 169글자 차이 0개, 58개 낱말 시각 범위·순서 통과. AVS와 원스톱 제품 연결은 후속 범위다. [시험 기록](../../.ai/results/MOV-M3-SCRIBE-PREFLIGHT-CC-MOVIE-01.md)

## 작업지시 요청 지침 (2026-11-20 주인님 지시: 「왜 쉬고 있지 작업이 끝났으면 master에게 다음 작업지시 요청을 해서 작업을 할당 받거나 너가 해야될 다음 작업을 찾아서 master에게 작업지시 해달라고 요청해 작업지시 요청 지침으로 등록하고 앞으로 지키도록 해」)
- **작업 결과를 Master에게 보고(ready_review)한 같은 턴 안에서 바로 다음 작업지시를 요청한다. 보고만 하고 대기 상태로 멈추지 않는다.**
- 요청 방법: 첫째, Master 배정 대기열에 이미 잡힌 다음 작업이 있으면 그 작업 배정을 요청한다. 둘째, 없으면 이 파일 「대기 중」·「다음 첫 단계」, 담당 프로그램 `docs/IMPROVEMENTS.md`·`IMPROVEMENT_BACKLOG.md`, `docs/PENDING_DEPLOYS.md`에서 **지금 승인 범위 안에서 바로 할 수 있는 다음 작업 후보 2~3개**를 골라(근거 파일·예상 범위·비용 유무·선행조건 포함) 추천 순서와 함께 「작업지시 해 달라」고 요청한다.
- 요청은 `orca orchestration reply`(보고 메시지와 같은 회신 또는 바로 이어서)로 보내고, 채팅 보고에도 「다음 작업 요청: ○○」를 적는다.
- 주인님 손이 필요한 일(로그인·녹화·결제·승인)만 남아 있어도 그것만 기다리지 않고, 그와 독립적인 다음 작업을 함께 요청한다.
- 배정을 받으면 기존 하네스 규칙(작업 ID·허용 경로·점유 확인)대로 시작한다. 비용·운영 쓰기·새 사업 기능은 여전히 사전 승인.
- **지시가 없으면 직접 찾아 진행한다 (2026-11-20 주인님 2차 지시: 「master에게 작업보고후 master가 다음 작업 지시를 주지 않으면 직접 다음 작업 진행할 것을 찾아보고 작업진행하겠다고 master에게 보고 하고 다음 작업을 진행해. 특별한 경우가 아니면 쉬고 있지마」)**: 요청 뒤 No messages.에 새 배정이 없으면 기다리지 않고, 승인 범위 안(무비용·영상 담당 경로·설치/빌드/배포/운영 쓰기 없음) 후보 하나를 골라 Master께 「○○를 진행하겠습니다(범위·허용 경로)」라고 알린 뒤 바로 착수한다. 점유 등록·결과 문서·ready_review는 그대로. 승인이 필요한 일은 준비(읽기·조사·문서)까지만 하고 승인 요청을 붙인다. 진행 중 Master 배정이 오면 그 배정을 우선한다.

## 지금 하는 일
| 프로그램 | 작업 | 시작 | 상태 |
|---|---|---|---|
| `shorts-onestop-studio` | **v1.63 배포 입력 고정**(카드 6경로 + 안전 구역 4경로 + 시험 목록 1줄, 179/179) — 격리 `D:/PDS/_tmp/mov-onestop-v163-input` | 2026-11-29 | 빌드 지시 대기(주인님 승인·Master 순번). 버전 줄·DB SQL은 승인 뒤. [입력 고정](../../.ai/results/MOV-ONESTOP-V163-EXACT-INPUT-CC-MOVIE-01/RESULT.md) |
| `shorts-onestop-studio` | Gemini 낱말 시각 1원 시험 PASS 결과를 백로그로 옮기기 · 보류였던 유료 시험 2건(Vidu 약 360원 · 상품 장면 AI 영상 변형 약 $0.25) | 2026-11-28 | 낱말 시각은 11-25에 이미 백로그 20행 반영(할 일 없음). 유료 시험 2건 Master 순번 요청 `msg_dcddb7ad67f7` 대기 — 시험 계정 vidu·fal 키·ego 로그인 확인 |
| `shots` | SHOTS-V152-RELEASE 읽기 대조 `f96032e4c` | 2026-11-26 | Master: 운영 v1.52 기록 확인·재빌드 없음, 0079는 중앙 0077 선행 이력·독립 SQL·승인 실행자 미확인으로 차단 유지(`msg_4d358c7e3536`). [대조 결과](../../.ai/results/SHOTS-V152-RELEASE-CC-MOVIE-01.md) |
| `shorts-onestop-studio`↔`shop-detail-page` | MOV-20261119-01 상품 영상 연결 — A3는 A5/A6로 대체(구버전). A6 받는 쪽 적용·운영 왕복 PASS `961478fa7`·`cb964f955`, 수정 2건 운영 포함(원스톱 v1.61·상세 v1.49) | 2026-11-20 | Master 최종 판정 대기(`msg_dcddb7ad67f7`). NOT_RUN: 로그아웃→로그인 같은 카드·권한 없는 계정·무료 음성 여러 줄·내보낸 파일 실물. Claude-ebiz 구현 요청 철회 `msg_824acb4c0d82` |

## 대기 중 (주인님 승인·결정 대기 포함)
| 프로그램 | 작업 | 기다리는 것 | 근거 문서 |
|---|---|---|---|
| `ai-video-studio` | v1.39 큰 내레이션 감쇠 운영 실기 (단위 시험만 통과) | Master: 범위 확인 전 0회, 성능 장비 순번 별도(`msg_4d358c7e3536`) — Codex-Test 보류 통지 `msg_20fffa569195` | `.ai/results/MOV-AVS-M22-RELEASE-READINESS-CC-MOVIE-01.md` |
| 공용 `browser-mp4-encoder` | 탭 단위 가속 멈춤 기억 `2b9a06c9c` — 윈도우 실기기 통과, Apple Silicon만 남음 | 연결된 맥미니는 Intel x86_64 — Apple Silicon 적격 장비 대기, 요청 문서 보존(`msg_4d358c7e3536`) | `.ai/requests/MOV-ENCODER-APPLE-SILICON-QA-REQUEST.md` |
| `video-to-gif` | GIF Host 표기 수정 `7bcbabc3f` | 다음 GIF 배포 때 함께 | `video-to-gif/docs/IMPROVEMENTS.md` |
| `video-to-gif` | 「상세페이지로」 버튼으로 변환 결과를 보내는 경로·창 사이 전달 실클릭 | 미검증으로 유지(Master `msg_0abb664bce82`), 실상품 추가 변경 금지 | `.ai/results/MOV-GIF-WEBP-ROUNDTRIP-CC-MOVIE-01/RESULT.md` |
| `shorts-onestop-studio` | 자막 안전 영역 아래 구간 수정 `a382ece62`(시험 171/171, `package.json` 시험 목록 등록은 다른 세션 미커밋으로 보류) | 다음 원스톱 배포 때 함께(Master: 입력 보존만) | `.ai/results/MOV-ONESTOP-SAFEAREA-LOWER-BAND-FIX-CC-MOVIE-01/RESULT.md` |
| `video-to-gif` | V4 「화면에서 바로 녹화」 실제 확인 | 주인님 직접 클릭(요청함 8c1819a8) | `video-to-gif/docs/IMPROVEMENTS.md` |
| `shorts-onestop-studio` | v1.62 음량 맞춤 실제 화면 확인(시험 계정으로 켬 렌더) | 주인님 로그인 | `.ai/results/MOV-ONESTOP-V162-OFFLINE-RENDER-RESULT-CC-MOVIE-01/RESULT.md` |
| 영상 자동화 플랜 | 신기술 승인됨(11-28) · M1 완료(AVS v1.39, 원스톱 사본 보류 수락 `msg_1fa40d8770b1`) · N1 확장 코드는 시작 금지, Windows 시험 프로필·네이티브 호스트 준비 확인 뒤 Master가 배정 조정 | Master 배정 | `docs/PLAN_20261125_VIDEO_AUTOMATION_TECH.md` |
| `shorts-onestop-studio` | 음성 자막 낱말 시각 2027-01-05 재확인 | 날짜 | `shorts-onestop-studio/docs/PLAN_20261111_WORD_TIMING_AFTER_WHISPER.md` |

## 최근 완료 (최근 10개)
- 2026-11-30 원스톱 v1.62 운영 화면 읽기 확인 PASS — 버전 v1.62, 음량 맞춤 기본 꺼짐, 안전선 없음(v1.63 몫), 375px 메뉴 숨김·가로 넘침 0. 쓰기·비용 0. [결과](../../.ai/results/MOV-ONESTOP-V162-SCREEN-CHECK-CC-MOVIE-01/RESULT.md)
- 2026-11-30 GIF·WebP 상세페이지 실제 왕복 1회씩 — 시험 상품 #01 버전 4→6, 버전 5 GIF·버전 6 WebP 해시가 시편과 같음, 최종 활성 버전 1로 원복. eBiz 독립 대조 통과(`msg_a8fd89bb3714`). 커밋 `fd1b26769`. [결과](../../.ai/results/MOV-GIF-WEBP-ROUNDTRIP-CC-MOVIE-01/RESULT.md)
- 2026-11-29 GIF **v1.36 운영**(DB `video-to-gif` v1.36·확장 v1.36). 이어서 GIF Host 표기 수정 `7bcbabc3f`(미배포).
- 2026-11-29 원스톱 안전 구역 시험 목록 등록 179/179(격리, 패치만) · v1.63 배포 입력 고정(파일 244개 목록 `e1e77c54…`).
- 2026-11-29 GIF V4 길이·색 수정 공용 반영 — 렌더러 길이(녹화 중 크기 변화) `db433a541`, 브라우저 색상표(끝에 검정 1장 + diff) `24ec890b3`, 렌더러 색상표(캔버스 경로 full) `e8c5c22f5`. 윈도우·맥 독립 검수 통과, 방식 통일은 엔진별 화질 차이로 하지 않음(`MOV-GIF-V4-PALETTE-UNIFY-CHECK`). 문서 `85411352b`. 미배포.
- 2026-11-28 원스톱 쉼 컷 효과 측정(MOV-ONESTOP-M1-EFFECT-READ) `75fc4bb9c` — 합성 표본 5종, 기본 1.2초에서 장면당 0초 절감 → 원스톱 사본 보류, Master 수락 `msg_1fa40d8770b1`. 재검토: 회원 녹음 경로 또는 음성 업체 변경 때.
- 2026-11-28 원스톱 「넘겨받은 상품 요약」 카드 구현 `d845dc2eb`·맥미니 지적 보완 `c193d9f37` — 독립 재검수 10/10, Master 수락 `msg_ef52a6c22e5e`, 미배포 대기 `b7fe8c099`. 같은 날 MVS v1.34 배포(`music-video-studio-41l80y31m`), Vidu 1회 크레딧 부족 거절(비용 0), Wan 시험은 주인님 결정으로 완성 후 보류.
- 2026-11-28 원스톱 **v1.62 운영 배포** — `shorts-onestop-studio-pks5hokf2` Ready, `icn1`, DB v1.62, Master 순번 `msg_8c55e2ddb6e3`. 격리 시험·빌드 `2fe4a1136`, 끔/켬 실렌더 PASS `c4f8b21c7`, 버전 `59ec9f52b`, 대기 정리 `a1f163ee4`.
- 2026-11-28 남은 일 정리 — 각 담당 요청(Master `msg_93b2abb4bdf2` · Claude-ebiz `msg_0f8401554572` · Codex-Test `msg_3c64f9f0f0ee` · 맥미니 문서 `.ai/requests/MOV-ENCODER-APPLE-SILICON-QA-REQUEST.md`).
- 2026-11-25 Admin 실기기 원스톱 소리 섞기(MOV-ONESTOP-AUDIO-ADMIN) **NOT_RUN**(msg_aab161869133, `.ai/results/MOV-ONESTOP-AUDIO-ADMIN.md`): 운영 v1.61 시험 대본 음성 0/5 — 무료 음성 WAV 운영 Storage 업로드·MP4 완료 시 /api/usage 기록이 생겨 현 운영 쓰기 조건으로 미실행. Master msg_0821ab7186d3 「재배정 없이 기록」.
- 2026-11-25 AVS v1.38 배포(종료 모델 이름표·asset 500 대체 안내) · 이용권 없음 안내 `40e37e71c`+`463a3d48f`(Mac 검수 통과, **영상 쪽 유일한 미배포 대기**) · 영상 자동화 개발 플랜 `docs/PLAN_20261125_VIDEO_AUTOMATION_TECH.md` · 이미 배포된 「미배포 대기」 표시 정리(AVS·원스톱·Shots·GIF, 커밋 조상 대조).
- 2026-11-18 유튜브 떡상 분석 v1.30 AI 기획안 운영 1회(주인님 승인 「진행해」): 시험 계정·같은 「자취요리」 재검색(채널 68개 중 67개 캐시 재사용, 약 408유닛) → 시험 계정 본인 Claude 키·가장 저렴한 Claude Haiku 4.5로 1회, 60초, 결론·시청자 각도·제목 공식·썸네일 패턴·쇼츠/롱폼 전략·영상 기획안 표시, 오류 0. 비용 약 $0.03(추정, 회원 키).
- 2026-11-18 유튜브 떡상 분석 v1.30 운영 실검색 1회(주인님 직접 지시 「진행해」, 시험 계정 `buylifemall@naver.com` 기존 ego 로그인): 「자취요리」·쇼츠/롱폼 전체·30일·한국 → 11초, 영상 118개·떡상 11개·기회 지수 28·결론 표시. 화면 「검색 4/100회 · 조회 110유닛」 = 운영 DB `yvs_youtube_usage`(quota_day 2026-11-17 태평양 기준, search_calls 4, units 110) 일치, `yvs_channel_uploads_cache` 68줄(새로 계산 68과 일치). 유료 0(회원 본인 YouTube 무료 할당 약 510유닛).
- 2026-11-17 공용 MP4 인코더 탭 단위 가속 멈춤 기억 `2b9a06c9c` — 대체 성공 뒤에만 기억, 같은 탭 다음 내보내기 기본 방식부터, 모의 시험 9/9, 맥 QA032 소스 PASS. 미배포(다음 실제 기능 배포 묶음).
- 2026-11-17 유튜브 떡상 분석 DB 2표·정책·함수·매일 정리 예약 운영 적용(주인님 실행·읽기 확인).
- 2026-11-16 유튜브 떡상 분석 v1.30 운영 배포 `youtube-viral-studio-i71hni371`(`dpl_6ZW5BA88C1vb6cfUtmUY2u5QcJR3`) — 떡상 시장 탐색 + 저장공간 위젯·로그인 정책, DB 버전 맞춤.
- 2026-11-16 boks-youtube-finder(MIT) 1단계 이식 구현 `87ebcae7d` — 평소 대비 중앙값 판정·관련성/종교 거르기·기회 지수·트렌드 결론·사용량/채널 캐시 표·Claude 기획안, 쇼츠 180초 통일 — **v1.30으로 배포됨**(`1fe195bdf`, 11-16).
- 2026-11-16 GIF 변환 v1.33: 상세페이지로 보내기 결과 종류(GIF/WebP)대로·10MB 사전 차단·한 호출당 자동 전송 1회(QA-02 P1 수정 `2ae34fbdc`, QA-03 PASS), 배포 `video-to-38pox5t03`·DB/확장 v1.33 검증 OK (MOV-20261116-01~03)
- 2026-11-15 GIF 변환 v1.32: 맥미니 검수 P1(상품 영상 5% 정지·멈추기 무반응 — 공용 인코더 대기 반복 고침)·P2(고속 변환 감지 시간 제한)·P3(사이드바 버전 고정) 수정 배포, `44db8e230`
- 2026-11-15 원스톱 v1.59: Gemini 낱말 시각(B안) 배포, `a61100cdb`
- 2026-11-15 `shorts-onestop-studio` v1.58·`music-video-studio` v1.31 배포: 「내 자료함」 음악 검사식 역슬래시 버그 `70528df0f`(자료함 음악 8곡 표시 확인) + 원스톱 화면 수정 2건 + 뮤직비디오 위젯·로그인 정책·서울 지역
- 2026-11-15 `shorts-onestop-studio` v1.57 배포(`shorts-onestop-studio-hr4wf7vab`, DB v1.57, `584ca0d4e` 외): 메이커 후속 M3-② 상품 숏폼 템플릿 4종·검증 다시 쓰기 1회·단어 강조 자막 3종·합성 효과음 박자 맞춤·버전 되돌리기 — ego 시험 계정 Haiku 5.5 4회·실제 MP4 확인
- 2026-11-15 `video-to-gif` v1.30·v1.31 배포(`video-to-b5ch93cuq`, DB·확장 v1.31): 메이커 후속 M2 「🛍 상품 사진 영상」 — 사진 1~6장 → MP4·상세페이지 WebP(10MB), 상품코드 일괄·ZIP. 운영 실제 파일 확인. 「상세페이지로」 WebP는 이커머스 이미지 담당께 요청.
- 2026-11-15 `shorts-onestop-studio` v1.56 배포(`shorts-onestop-studio-7axgp8ug3`, DB v1.56, `0807cf180`): 메이커 후속 M3-① 광고 고지 띠(쿠팡 파트너스·제휴·협찬·직접 입력)·AI 제작 표기·설명란 첫 줄 고지·유튜브 합성 콘텐츠·게시 전 확인 4가지. 운영 MP4 프레임 확인. 시험 계정 ⑥ 체크 화면 남음.
- 2026-11-15 `video-to-gif` v1.29 배포(`video-to-lbnh8gr5q`, DB v1.29): 다운로드 센터 「선택」 표시·접기, 렌더러 연결 크롬·크로미움·엣지·웨일 4곳 등록, 로그인 정책 2건·저장공간 위젯. ego lite에서 확장 설치·「로컬 렌더러 가동 중」·실제 GIF 변환 확인. 남은 대기: 왼쪽 메뉴 낡은 「최신 v1.26」 글자 수정(미배포).
| 날짜 | 프로그램·버전 | 한 일 | 배포 |
|---|---|---|---|
| 2026-11-13 | `shots` v1.48 | 30일 정리 첫 실행 확인: 03:30:17 KST 실행·오류 없음·지운 행 0. 30일 지난 대본 1개는 장면을 10-22에 고쳐서, 후보 1개는 그 대본이 써서 설계대로 보호(대본은 11-21 이후 정리 대상) | 없음(조회만) |
| 2026-11-13 | `shorts-onestop-studio` v1.52·v1.53 | 메이커 1단계 구현: 상품 사진 배경(원본 그대로·AI 이미지 막기·AI 영상 기본 잠금)·추가 필드 6개 받기·상품명 원문 고정·설명란 상품 주소·30일 정리 `product/`. 시험 63·tsc·build, ego 운영 확인(인트로 겹침 → v1.53 수정) | 배포 2회 |
| 2026-11-13 | `shorts-onestop-studio` v1.51 | 메이커 후속 D 영상 연계 검토: 받는 것 글자 4개뿐·사진/ID/옵션/주소/설명/권리 미구현·보내는 버튼 0건 확인 → 기존/미구현 표·최소 계약·외형 보존·보관·재호출·검수·비용 플랜 | 없음(읽기 전용, 비용 0) |
| 2026-11-13 | `shorts-onestop-studio` v1.51 | U10 실제 확인: MP4 브라우저 생성 → 유튜브 비공개 업로드(`TH6NxZzJIcA`) → 보내기 → 워크스페이스 받은 업무 도착 | 없음(시험만, 비용 0) |
| 2026-11-12 | 영상 개선 묶음 | 「내 자료함」 연결(영상 스튜디오 사진·원스톱 배경음악·뮤직비디오 곡/이미지), video-to-gif 남은 시간, shots 장면 순서·렌더링 미리보기·썸네일, 무한 루프·떡상 재점검, 워크스페이스 유튜브 기록 요청 답 | 11-12 배포 완료: `ai-video-studio` v1.36 · 원스톱 v1.50 · 뮤직비디오 v1.30 · video-to-gif v1.28 · shots v1.49(빌드 5회) |
| 2026-11-12 | `shots` v1.48 | 대본·주제 후보 행 30일 정리 + 매뉴얼 문구 + 저장공간 위젯 + 공용 영상 사본 + 서울 지역 | `shots-607ynfsog` Ready, DB v1.48, `icn1` 확인 |
| 2026-11-12 | `shorts-onestop-studio` v1.49 | 첫 30일 정리(11-12 03:30) 결과 확인 — 지운 것 0건(예상대로), 30일 넘은 행 0개 남음 | 운영 DB 읽기 전용 조회 |
| 2026-11-11 | `ai-video-studio` v1.35 | 영상 합치기 배경음악을 「내 자료함」으로(AI 음악 스튜디오·Suno·무료음악 한 목록, 옛 편집 호환), 서버 서울 반영 확인 | 빌드 1회 `ai-video-studio-5qu1otlm0` |
| 2026-11-11 | 영상 6개 서버 지역 | 측정: DB 서울, 함수 미국 동부(iad1) → 주인님 「서울로, 다음 배포 때 함께」로 `vercel.json` `regions: ["icn1"]` 6개 설정 | 빌드 0 |
| 2026-11-11 | 구글 연결 매뉴얼 | 공용 매뉴얼 글 2개 다시 씀(앱 게시·확인되지 않은 앱·오류 대처), 유튜브 떡상·유튜브 댓글 문구·링크(미배포), 블로그·워크스페이스 담당께 요청 파일 | 빌드 0 |
| 2026-11-11 | `youtube-viral-studio` v1.28 | 이름 「AI 유튜브 떡상 분석 자동화」(주인님 선택) + 쇼츠/일반 영상 표시·7일 끊김 안내·다시 연결 버튼. 시험 계정 실제 연결·지표 확인, 구글 앱 프로덕션 게시(주인님) | 빌드 1회 `youtube-viral-studio-j7cm0leh3` |
| 2026-11-11 | `youtube-viral-studio` v1.27 | V6 「📈 내 채널 진짜 지표」 — 회원 본인 구글 앱 연결(공용 연결 재사용), 분석 API 7개 보고서·숫자 힌트, 설정·매뉴얼, 운영 DB 연동 목록 analytics 추가, 시험 38. 인스타 쪽은 인스타 담당께 요청 | 빌드 1회 `youtube-viral-studio-mi4tyfu7t` |
| 2026-11-11 | `ai-video-studio` v1.34 | v1.28 리뉴얼 회귀 수정(사진·비율 값 이름·응답 읽기·모델 고르기 칸) + 운영 DB `avs_generations` 업체 제한에 runway·vidu 추가. 실생성: Runway gen4_turbo 5초 완성 ✅, Vidu는 크레딧 부족 거절(정상 안내) | 빌드 1회 `ai-video-studio-dm0t0thdn` · 생성 $0.25 |
| 2026-11-11 | `ai-video-studio` v1.33 | Runway(gen4.5·gen4_turbo)·Vidu(viduq3-turbo·pro) 직접 연동 — 운영 DB 키 허용 목록, 공용 기준 코드·사본 4곳 동기화, 매뉴얼 2건, 시험 109, 운영 ego 설정·탭 확인. 실생성은 키 등록 대기 | 빌드 1회 `ai-video-studio-63uwl0qzd` |
| 2026-11-11 | 미배포 3건 연속 배포 | `ai-video-studio` v1.32(Claude haiku-5-5) · `youtube-viral-studio` v1.26(메뉴 이름) · `music-video-studio` v1.29(장면 맞춤 사본) — 각 운영 화면 버전 확인. V1 소리 확인(원본 소리 렌더 -21.6dB, 0원) | 빌드 3회 |
| 2026-11-11 | 남은 일 정리 | `ai-video-studio` 구간 고르기 Claude `claude-haiku-5-5`(생각 끔·effort low, 관리자 키 시험 1회 정상, 미배포) · `insta_auto_poster` 담당께 whisper 종료 대비 메모 · 쇼츠 낱말 시각 플랜(2027-01-05 재점검) | 없음 |
| 2026-11-10 | `shorts-onestop-studio` v1.48 | 레퍼런스 받아쓰기 모델 선택(Gemini 3.8 Flash 기본·Flash Lite·OpenAI gpt-transcribe) + 「문장 다듬기로」 조사, 운영 ego 7.5초 확인, 시험 53 | 빌드 1회 `shorts-onestop-studio-5tr3q3m40` |
| 2026-11-10 | `ai-video-studio` v1.31 | 받아쓰기 모델 선택(Gemini 3.8 Flash 기본·Flash Lite·Whisper) — Claude는 음성 입력 없음·OpenAI는 시각 주는 모델이 whisper-1뿐(공식 문서), 긴 소리는 5분씩 조용한 곳에서 잘라 Gemini에. 운영 ego: 해설 받아쓰기 22.3초·긴 영상→쇼츠 18.8초 정상. 시험 108 | 빌드 1회 `ai-video-studio-1e670xxcf` |
| 2026-11-10 | 무료음악 → 쇼츠 5단계(엔진 꺼짐 3분) | 해당 없음으로 닫음 — 엔진이 꺼지면 보내기 메뉴가 꺼져 누를 수 없음(앞단 차단), 이 PC 50곡은 음원이 다른 PC에 있어 엔진 켜져도 메뉴 꺼짐. 엔진 끄지 않음, 비용 0. 시험 요청서 결과 칸 | 없음 |
| 2026-11-10 | 시험 계정 실제 확인(2순위) | ego·본인 키 각 1회: 원스톱 AI 대본 15.8초·「문장 다듬기」 10.2초 정상, 영상 스튜디오 일본어판 번역 5.5초·`Noto Sans JP` 자막 정상. 해설 받아쓰기는 시험 계정 OpenAI 429(잔액)로 못 함. 원스톱 「문장 다듬기으로」 조사 오류 찾아 수정(미배포 대기) | 없음(시험만) |
| 2026-11-10 | `youtube-viral-studio` v1.25 | 🤝 협업 크리에이터 찾기(A4) — 채널·영상 설명의 공개 연락처(이메일·전화·SNS·주소·웹사이트) 카드·CSV·즐겨찾기, 공용 엔진 사본 그대로·추가 할당량 0, 시험 30. 운영 ego 「캠핑」 1회: 31채널·102유닛·7개 | 빌드 1회 `youtube-viral-studio-lpfk3r7hp` |
| 2026-11-10 | `shots` v1.47 | 무료음악 곡을 같은 영상에 다시 보내도 곡 목록·파일이 쌓이지 않게(제목·길이 같으면 기존 곡 선택, 새 파일 지움) `f39885773`, 시험 18 통과. 시험 계정 영상 `06cfbbe7…` 시험 곡 1개 삭제(주인님 승인), 쇼츠 원스톱 시험 대본 배경음악은 그대로 | 빌드 1회 `shots-bdcid4dpl` |
| 2026-11-10 | `shorts-onestop-studio` v1.47 · shots v1.46 | 무료음악(v1.63) 곡 → 배경음악 실물 시험 통과(마스터 Admin PC): 쇼츠 1~4단계(받기→`/render`→③ 칸 저장→MP4 19.1초, 배경음악 평균 -25.2dB 측정), shots 6~8단계(받기→영상에 넣기→원래 곡으로 되돌림). 5단계(엔진 꺼짐 3분 안내)는 생략·미검수. 요청함 a20367c7 닫음 | 없음(시험만) |
| 2026-11-10 | `ai-video-studio` v1.30 | 백로그 3차(장면 맞춤·후처리 3종·내 영상 올리기) + 개선 4건 `a077f865c`(업스케일 1920×1080 안 배율·배경 제거 안내·멈춘 올리기 정리·편집본/내 프롬프트 예외 계정 표시), 시험 102, 운영 ego 확인 | 빌드 1회 `ai-video-studio-a8imcacg9` |
| 2026-11-09 | `shots` v1.46 무료음악 곡 받기(D-6) | 받기 화면 `/fms-bgm`(`shs-ready`) → 곡 받기 → 영상 고르기 → 회원 폴더 업로드 → 곡 저장·선택 `5c15584c5`, 운영 흉내 시험 통과·시험 곡 삭제·원래 곡 복원 | 빌드 1회 `shots-q0kp69yjy` |
| 2026-11-09 | `shorts-onestop-studio` v1.47 D-4 수정 + V7 | 받기 전용 `/fms-bgm`(격리 헤더 없음) → sessionStorage → `/render` `989c7bc1c`, V7 장면 구간·48시간 안내·해시태그 3단 `a97a9de74`, 운영 헤더·3단 표시 확인 | 빌드 1회 `shorts-onestop-studio-1w4ozq084` |
| 2026-11-09 | `shorts-onestop-studio` 무료음악 곡 받기(무료음악 백로그 D-4) | `/render#fms=` → `sos-ready` → `fms-audio` 받아 배경음악으로(출처·보낸 창 확인), 업로드 상한 15MB, tsc·시험 42 통과, ego 운영 확인 | v1.46 배포(`shorts-onestop-studio-jukcy51cw`) |
| 2026-11-06 | `shorts-onestop-studio` V2 각색 강도 | 내 대본 「✨ AI로 다듬기」 3단(맞춤법만·문장 다듬기·구성까지 새로), 회원 키 1회, 줄 수 유지, 되돌리기, 시험 40개·빌드 통과 | v1.45 배포(`shorts-onestop-studio-f1i2zbcg1`) |
| 2026-11-06 | `ai-video-studio` V2 해설 교차편집 | `/narrate` — 해설 녹음+촬영본 → 받아쓰기 → 문장마다 컷 배치 → 영상 합치기(해설 소리 칸), 실행 기록 `narration-cut`, 시험 93개·빌드 통과 `42f743503` | v1.29 배포(`ai-video-studio-op4n162e7`) |
| 2026-11-06 | `ai-video-studio` V2 언어판 | 「🌐 언어판 만들기」(영·일·중·베, 회원 키 번역, 언어별 글꼴, 권리 기록) + 공용 `renderTrace` 사본 등록으로 기준·사본 어긋남 해소, 시험 89개·빌드 통과 | v1.29 배포(`ai-video-studio-op4n162e7`) |
| 2026-11-06 | `ai-video-studio` v1.28 | EDL·실행 기록 정리는 디자인 세션의 v1.28 배포(`ai-video-studio-j0ao4kzka`)에 함께 나감, DB 버전 v1.28로 맞춤 | 배포(다른 세션) |
| 2026-11-06 | `video-to-gif` v1.26 · `shorts-onestop-studio` v1.44 | 승인 빌드 2회(`video-to-ddad3w65y`·`shorts-onestop-studio-4gt4hlp2d`) — V4+V5 / V3 1단계 배포, DB·확장 ZIP 버전 맞춤, 운영에서 V5 지우기 1회 확인 | 배포 |
| 2026-11-06 | `video-to-gif` V5 | 「🧽 내 영상 일부 지우기」 `/erase` — ffmpeg.wasm `delogo`, 사각형 최대 3곳, 60초·100MB, 권리 체크 2개, `own_content_rights_log` 기록(넣기 정책 운영 적용) `d71f6be9e` | v1.26 배포 |
| 2026-11-06 | `ai-video-studio` V2 일부 | 컷 목록(EDL) 내보내기 `944338e0c`, 실행 기록 표 `own_content_rights_log` 운영 적용·30일 정리 `7adc0e000` | 미배포 |
| 2026-11-06 | `ai-video-studio` v1.27 | V1 「긴 영상 → 쇼츠」 배포 `ai-video-studio-bg1c1uy1t` — 운영에서 받아쓰기·구간 3개·영상 합치기·MP4 17.9초 끝까지 확인(관리자 계정 본인 키) | 배포 |
| 2026-11-06 | V1 사전 검증 | 한국어 리뷰 2분 6초: 받아쓰기 98.4%·문장 경계 정확·낱말 시각 최대 0.7초 오차·구간 3개(준비 멘트 제외), 실제 비용 약 22원 | —(저장소 밖) |
| 2026-11-06 | `shorts-onestop-studio` V3 1단계 | 상품 홍보(15초 6비트) 구성·상품 정보 칸·과장 금지 규칙·`#product-name=` 받기 `ea6bdead1` | 미배포 대기(v1.44) |
| 2026-11-06 | `video-to-gif` V4 | 화면에서 바로 녹화(최대 15초) → 대기열 `a0f04a3da` | 미배포 대기(v1.26) |
| 2026-11-03 | `shots` v1.45 | DUP-4 + API 키 안내 문구 배포(승인 빌드 1회 `shots-bl2l6rixx`), 크롬 v1.45·「미게시」 배지 확인 — 「확인 필요」·확인 창은 채널 연결 회원 화면에서 확인 남음 | 배포 |
| 2026-10-29 | `shots` DUP-4 | 유튜브·인스타 업로드 중복 방지(서버 선점·불확실 유지·재발송 확인 창) `7da2cb688` | v1.45로 배포 |
| 2026-10-26 | 맥미니 v1.25 재측정 | 기본 `cpu` 4.2~4.4초·형식 확인 1초 정상(PLAN §18) — 맥 막힘 해결 확인. `gpucanvas`도 크롬 재시작 직후 2.6초라 기본값은 `cpu` 유지 | — |
| 2026-10-26 | `ai-video-studio` v1.25 | 맥 렌더 막힘 해결: GPU 2D 캔버스 원인 확정(맥미니 플래그 시험) → 맥은 메모리 쪽 캔버스 기본·형식 확인 적용·6초 제한 실제로 끝남 | 배포 |
| 2026-10-25 | `ai-video-studio` v1.24 | 맥 인코더 35초 대기 대책: `?render=realtime`·인코더 대기열 trace·막힘 안내 15초·정리 새로고침 안내 | 배포 |
| 2026-10-25 | `ai-video-studio` v1.23 | 맥 렌더 3단계: `?render=trace|nopace|htmlcanvas`·멈추기 3초 보장·30초 막힘 안내(맥미니 v1.22 재측정 반영) | 배포 |
| 2026-10-25 | `ai-video-studio` v1.22 | 맥 렌더 2단계: 맥 소프트웨어 디코딩 기본·`?render=` 스위치·`msPerFrame` 진단·「멈추는 중…」·남은 시간 수정 | 배포 |
| 2026-10-24 | `ai-video-studio` v1.21 | 영상 만들기 진단 1단계·갤러리 서명 한 번에·화질 균형 | 배포 |
| 2026-10-24 | 내 PC 렌더러 1.30 맥판 | 맥미니 실물 확인 모두 통과(터미널 8경우+loop, 크롬 화면 3곳) — 로드맵 「맥 확인 남음」 지움 | — |
| 2026-10-24 | `ai-video-studio` | 갤러리 「작게 줄이기(720)」 화질 → 「균형」(주인님 결정, 시험 55·tsc) | 미배포 대기 |
| 2026-10-24 | 운영 DB | 요청함 마이그레이션 0044 실행(주인님 승인), 작업 결과 4건·해 줄 일 3건 요청함에 올림 | — |
| 2026-10-24 | `ai-video-studio` v1.20 | 게시판 진행 중 배지(디자인 리뉴얼 배포에 함께 실림) — 운영 확인 0.06초 표시·2.4초 갱신 | 배포 |
| 2026-10-24 | `ai-video-studio` v1.19 | 관리자 계정 화면 편집 확인(고치기·숨기기·다시 공개, 되돌림, DB 24개 대조 0) | — |
| 2026-10-24 | 지침 | 맥미니 역할 = 맥용 프로그램 개발·실물 테스트(플레이북 §0, CLAUDE.md 원칙 18) | — |
| 2026-10-24 | `ai-video-studio` v1.19 | 영상 프롬프트 게시판 A안(관리자 편집 + 내 프롬프트, 운영 DB 표 2개) | 배포 |
| 2026-10-24 | 내 PC 렌더러 | 맥 실물 확인 절차·합성 시험 영상(`MAC_CHECK.md`), 렌더러 없을 때 화면 확인 | — |
| 2026-10-24 | `ai-video-studio` v1.18 | 갤러리 카드 「⚡ 내 PC로」 GIF·작게 줄이기 | 배포 |
| 2026-10-24 | 실행기 1.30 · `ai-video-studio` v1.17 | `normalize`·`compress` + 영상 합치기 연결 | 배포 |
| 2026-10-24 | 실행기 1.20 · `infinite-loop-video` v1.08 | 내 PC 렌더러 단계 A `loop` | 배포 |
| 2026-10-24 | `infinite-loop-video` v1.07 | 소리 없는 영상 실패 수정 | 배포 |

## 작업 진행 때 참고할 분석·플랜 (분석 담당 `analysis-planning` 작성 — 2026-10-27 다시 읽음)
- **V1~V7 기준 문서**: `docs/analysis-ecommerce-bundle-20261024/HANDOFF_20261024_VIDEO.md` — 절대 지시 D1~D6(영상 기능은 영상 프로그램만 열어도 끝까지 쓸 수 있게, 쇼핑몰 흐름 연결은 선택), V2·V5는 본인 사용 한정 공통 장치 4가지(권리 체크·회원 파일만·실행 기록 30일·고지), 하지 않을 것(남의 영상 다운로드·저작권 표시 제거·중복 탐지 회피·양산 루프·과장 대본·숫자 조작).
- **V1**: 회원 본인 파일 → 회원 본인 키 받아쓰기 → LLM 구간 선택(점수·이유, 회원이 고침) → 무음 제거 → 브라우저 렌더(공용 `browser-mp4-encoder`·영상 합치기 엔진) → SRT·MP4. 첫 단계는 사전 검증 페이지 1회(수십 원, 실행 전 보고).
- **V3**: 15초 6비트 구성·CTA, `shop-detail-page` 「쇼츠로 만들기」(이커머스 E9)에서 넘어오는 **받는 화면과 값 형식은 영상 담당이 정해 이커머스 담당과 맞춘다**(`trending-product-finder/lib/shopDetailLink.ts` 방식, 짧은 값만·원가 제외).
- **V4**: `video-to-gif`에 `getDisplayMedia` 화면 녹화 입력만 추가(최대 15초, PC 전용). **V5**: ffmpeg.wasm `delogo`, 코어 라이선스(LGPL/GPL) 확인 필요.
- **DUP-4**: 기준은 `youtube-auto-reply/lib/comments/post.ts` 46~59행 조건부 선점. 완료 기준 — 불확실하면 자동 재발송 안 함·서버에서 상태 먼저 잡기·같은 대상 재발송은 회원 확인 창·시험은 모의(실발송 1건은 승인 뒤).
- **2026-10-27 Program_dev 묶음**: 영상 관련 새 개발 없음(Movavi 데스크톱 편집기는 제외). 유튜브 A4 「협업 크리에이터 찾기」만 `youtube-viral-studio` 병합 후보(연락처는 채널에 공개 등록된 비즈니스 이메일만, 마케팅 예외 지침 §3 적용).

## 다음 첫 단계 (2026-11-29 정리)
1. Master가 GIF v1.36 재실행을 지시하면: 같은 격리 앱 `D:/PDS/_tmp/mov-gif-v4-release-input/src/video-to-gif`에서 직전 팀 대기열 0건 확인 → `vercel deploy --prod` 1회(재시도 0) → 새 dpl Ready·공식 도메인 대조 → DB `video-to-gif` 한 행 v1.36 → `check-extension-release` → ego 실화면(v1.36·렌더러 1.31 안내·보통 영상 회귀) → 릴리스 파일만 정확 경로 커밋.
2. 원스톱 자막 아래 구간 `a382ece62`은 다음 원스톱 배포 때 함께, 그 전엔 입력 보존만.
3. 회신이 오면 처리: Shots 0079/0077 · 상품 영상 연결 판정 · AVS 감쇠 실기 · Apple Silicon MP4 · GIF·WebP 실제 왕복.

## 영상 담당 프로그램 현황 (2026-11-28 운영 DB `programs.version` 기준)
| 프로그램 | 운영 버전 | 최근 한 일 | 남은 것 |
|---|---|---|---|
| `shorts-onestop-studio` | v1.62 (11-28) | 음량 맞춤 선택(기본 꺼짐) — 격리 시험 161/161·끔/켬 실렌더 PASS, `shorts-onestop-studio-pks5hokf2` | 실화면 확인 · 낱말 시각 백로그 정리 · 유료 시험 2건 · 상품 영상 연결 |
| `shots`(`auto-shorts-posting`) | v1.52 (11-24) | 로그인 정책·Next 16.4.6·배경음악 음량·IG/YT 연결 기록 | 0079/0077 순번 회신 |
| `ai-video-studio` | v1.39 (11-27) | 트랙별 소리 크기 M2-2 | 큰 내레이션 감쇠 운영 실기 |
| `music-video-studio` | v1.34 (11-28) | 보관함 300MB · 버킷 300MB 적용 확인(314,572,800바이트) | 없음 |
| `video-to-gif` | v1.35 (11-20) | 크기 변경 녹화 GIF 고정 캔버스 · (미배포) 길이·색 수정 3커밋 | v1.36 배포(생성 실패로 중지) · 상세페이지 실제 왕복 · Apple Silicon MP4 |
| `youtube-viral-studio` | v1.31 (11-24) | 참고 사본 이모지 자르기 | — (2·3단계 별도 배정) |
| `shorts-viral-studio` | v2.02 (11-24) | 좌측 메뉴 계정 위치 | — |
| `infinite-loop-video` | v1.11 (11-24) | 공통 3가지·서울 지역 | — |

## 주인님께 여쭐 것
- (없음)
