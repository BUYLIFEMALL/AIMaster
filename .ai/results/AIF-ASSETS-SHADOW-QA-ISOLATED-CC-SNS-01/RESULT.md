# 원본 저장 시험 계정 한정 shadow — 격리 코드 후보 (CC-SNS-01, 2026-11-28)

배정: Codex-master `msg_8f1020c8d066` (taskId AIF-ASSETS-SHADOW-QA-ISOLATED). 합성 ID·주입한 서버 설정만. 운영 계정 ID·환경변수 노출/설정·업로드·서명·DB·공용 제품 반영·빌드·배포·활성화 0. 점유: `docs/ACTIVE_WORK.md` 제 줄만 커밋.
정정: 앞선 전제 보고의 「매일 루틴은 전역 off여도 관리자에게 자동 허용」은 부정확 — `src/app/page.tsx:17-20`은 **관리자일 때만** 분기하는 구조다.

## 1. 고정본
- 기준: 공용 HEAD `ai-influencer-studio` 트리 `e3a7e06dba0ae97b5828e7fe53102ae3ffaed730`(미커밋 0 확인)
- 격리 사본 `D:\_tmp_aif_shadow`(`git -c core.autocrlf=false archive`, node_modules 연결)
- **후보 트리 `53057169021c3770b5f0bf7df2b5084145c20b02`** — 10파일 +238 −4
- 패치 `aif_assets_shadow_gate.patch` sha256 `88e80060d21d39509099e8f22311e983912c60cc0598f0620a3a69dd136e2d97`, 기준 트리에 `apply --cached` 재현 일치

## 2. 동작
| 경우 | 모드 |
|---|---|
| 전역 `AIF_ASSETS_MODE`가 off(지금) + 인증된 회원 ID == 서버 설정 `AIF_ASSETS_SHADOW_USER_ID`(정규 소문자 UUID 하나) | **shadow** |
| 다른 회원·관리자 같은 특권 회원·대문자/공백 섞인 ID·여러 개·빈 값·설정 없음 | off |
| 로그인 실패·권한 없음 | 판정 전에 끝(기존 상태·문구), 관리자 클라이언트 0 |
| 요청 본문·머리글(`x-aif-assets-mode`·`x-user-id`)·이메일에 shadow·시험 ID를 실음 | 무시 → off |
| `modeFor`가 던지거나 이상한 값 | off |
| 전역이 off가 아님(shadow/on) | 지금 동작 그대로(판정이 바꾸지 않음) |
| 정리 경로 `api/aif/assets/cleanup` | 판정을 쓰지 않음 → 전역 off 그대로, 예약 미등록 그대로 |
| 화면(`app/page.tsx` 자산 흐름) | 변경 0 — shadow는 화면 흐름을 켜지 않음(`assetFlowEnabled`는 on만) |
- 판정에 내부 열람·보관 열외·관리자·이메일을 쓰지 않음(정적 시험으로 확인).

## 3. 파일(격리 사본 기준 경로 = 반영 시 `ai-influencer-studio/` 아래 같은 경로)
- 새: `src/lib/assets/shadowGate.ts`(`SHADOW_USER_ENV`·`shadowUserIdFrom`·`resolveAssetsMode`·`assetsModeForUser`·`effectiveAssetsMode`), `tests/assetShadowGate.test.mjs`(13개)
- 처리 함수 4개(타입에 선택 칸 `modeFor` 추가, 권한 확인 뒤 `effectiveAssetsMode(deps, userId)`): `src/lib/assets/{generation,generations,upload,read}.ts`
- 라우트 4개(`modeFor: (userId) => assetsModeForUser(AIF_ASSETS_MODE, userId, process.env)`): `src/app/api/{generate-image,aif/generations,aif/assets,aif/assets/[id]}/route.ts`
- 기존 시험 변경 0(`modeFor`가 없으면 `mode` 그대로라 호환).

## 4. 검수
- 새 시험 13/13: 판정 표 전체, 설정 읽기, 실효 모드, 처리 함수(인증된 ID로만 호출·권한 실패면 미호출), **실제 조회 라우트**(합성 ID만 통과, 다른 회원·특권 회원 404·관리자 클라이언트 0), **위조 요청**(업로드 라우트에 머리글·본문·이메일 위조 → off), 설정 없음/빈 값/잘못된 값, 로그인 실패, 업로드 처리 함수, cleanup·라우트 연결 정적 검사.
- 변형: 판정을 「유효 UUID면 shadow」로 → 5 실패, 원복 13/13.
- `tsc --noEmit` 0.
- 전체 시험: 격리 사본 1,263 중 8 실패 → 전부 저장소 밖 위치라 형제 폴더(`docs`·`ai-auto-blog`·`ai-video-studio`·`ai-image-studio`·`scripts`·`threads`·`insta_auto_poster`·`youtube-auto-reply`)를 못 찾은 `ENOENT`. 임시 배치 폴더(읽기 전용 정션, 끝나고 해제)에서 `--preserve-symlinks`로 **1,274 중 1,273 통과**. 남은 1개 `tests/omni12.test.mjs` 「사본이 기준과 바이트까지 같다」는 격리 사본 LF(12,311B) vs 작업 폴더 CRLF(12,454B, CRLF 143줄)의 줄바꿈 차이뿐 — 제가 고치지 않은 파일, 공용 HEAD 폴더에서는 같은 7개 파일 52/52 통과.

## 5. 이후 승인 필요
1. 독립 검수(Master 지정) → 공용 반영(격리 후보 커밋 규칙).
2. 배포 1회(주인님+Master 순번). 배포만으로는 아무도 켜지지 않음(설정 없음 = off).
3. 시험 계정 ID를 서버 환경변수 `AIF_ASSETS_SHADOW_USER_ID`에 넣는 일 — **운영 환경변수 변경 승인**(값은 문서·로그에 남기지 않음). 켜면 시험 계정만 서버 원본 저장 시작.
4. 켠 뒤 시험 계정 실측(업로드·서명 URL·응답 크기·타 회원 404) — 실제 생성은 회원 본인 키 유료 호출이므로 횟수·비용 사전 승인.
- 그대로 막혀 있는 것: 일반 회원 활성화(30일 정리 가동·발행 자료 보호 검토 필요), 추적 등록, 표시 RPC.
