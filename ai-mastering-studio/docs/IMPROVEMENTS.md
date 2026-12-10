# AI 마스터링 스튜디오 — 개선사항 및 제안 (IMPROVEMENTS.md)

> **🧪 음악 담당께 — 스튜디오 「v1.10 MASTER CONSOLE」 고정 글자 (2026-12-10, Claude-mactest `CC-QA-MAC-01`, 운영 v1.20 화면 검수 중 발견, 미구현 제안)** — `src/components/studio/MasteringStudio.tsx:228` 배지가 「v1.10」으로 고정돼, 같은 화면 사이드바 `{APP_VERSION}`(v1.20)과 다르게 보인다. `APP_VERSION`을 쓰거나 버전 글자를 빼는 것을 권장, 다음 배포 때 함께(작은 수정).

> **✅ 배포됨 v1.17(2026-11-16 `ai-mastering-studio-ogvm79lj1`)** — 원래 표시: **⏳ 미배포 대기 (2026-11-13, [역할: music] `claude-win-20261024-music`, 커밋 `b4403e8bd`)**: 공통 보완 — 로그아웃 `signOut({ scope: "local" })` 2곳 · 서버 클라이언트 `User-Agent` 전달 · 저장공간 위젯 한 줄. tsc·기존 시험 통과, 버전은 올리지 않음. 다음에 이 프로그램을 배포할 때 함께 나가며 그때 버전 +0.01. 근거 `docs/HANDOFF_20261113_LOGIN_POLICY_ROLLOUT.md` · `docs/HANDOFF_20261111_STORAGE_WIDGET_ROLLOUT.md`.

- **대상 프로그램**: AI 마스터링 스튜디오 (`ai-mastering-studio`, 77번)
- **작성 일자**: 2026-10-19
- **작성 기준 버전**: `v1.10`

---

## 1. 프로그램 개발 및 유지보수 관점 (기능 / 로직 / 안정성 / 재사용성)
1. **EBU R128 통합 라우드니스 (LUFS) 및 True Peak 실시간 계측 모듈 도입**:
   - 현재 단순 RMS 및 피크 dBFS 계측을 넘어, 스포티파이/애플뮤직 공식 기준인 -14 LUFS 통합 라우드니스와 4x 오버샘플링 True Peak 인터샘플 클리핑을 실시간 측정하는 Web Audio AudioWorklet 모듈 구축.
2. **24-bit / 32-bit Float 무손실 WAV 및 FLAC 포맷 인코딩 지원**:
   - 상업 방송 및 마스터링 음반 납품 규격에 맞는 고해상도 24bit WAV 및 무손실 압축 FLAC 출력 파이프라인 추가.
3. **Audio Worklet 기반의 멀티스레드 오프라인 렌더링 최적화**:
   - 대용량 트랙(10곡 이상 또는 30분 이상) 일괄 렌더링 시 메인 UI 스레드 블로킹을 방지하기 위해 Web Worker 및 AudioWorklet을 통한 백그라운드 렌더링 아키텍처 적용.

---

## 2. 디자인 및 사용자 경험(UX) 관점 (가독성 / 조작성 / 작업 흐름)
1. **인터랙티브 파라메트릭 EQ 주파수 응답 커브 드래그 컨트롤러**:
   - 단순 슬라이더 조작뿐 아니라, 오디오 스펙트럼 비주얼라이저 위에서 노드를 직접 드래그하여 Low/Mid/High 주파수와 게인, Q를 시각적으로 조작할 수 있는 인터랙티브 EQ 그래프 캔버스 제공.
2. **A/B 실시간 바이패스 스위칭 및 음량 매칭 (Level Match A/B)**:
   - 마스터링 전(Original)과 후(Mastered)의 음향을 원클릭으로 비교할 때, 음량이 커져서 소리가 더 좋게 들리는 심리음향 효과를 배제할 수 있도록 동일 피크 레벨 자동 보정 A/B 비교 스위치 구현.
3. **듀얼 다이내믹스 미터 (Gain Reduction & Stereo Correlation Meter)**:
   - 컴프레서의 실시간 게인 리덕션(GR) 미터와 스테레오 위상 상관도(Correlation Meter: -1 ~ +1)를 네온 바 형태로 시각화하여 모노 호환성 확인 편의성 극대화.

---

## 3. 기존 AIMaster에 없던 구현 가능한 사용자 중심 창의적 자동화 시스템
1. **레퍼런스 트랙 기반 자동 타깃 매칭 (AI Match Mastering)**:
   - 사용자가 자신이 원하는 상용 음원(예: 아이유, 빌리 아일리시 음원)을 '레퍼런스'로 업로드하면, AI와 DSP가 레퍼런스 트랙의 주파수 스펙트럼과 다이내믹스 곡선을 3초 만에 분석하여 내 곡의 5대 랙을 최적의 프로필로 자동 보정하는 **지능형 타깃 매칭 자동화 시스템**.
2. **원클릭 다중 플랫폼 타깃 동시 익스포트 (Multi-Platform Mastering Batch)**:
   - 한 번의 렌더링으로 [유튜브용 -14 LUFS], [클럽/사운드클라우드용 -9 LUFS], [쇼츠/틱톡용 음성 강조 -12 LUFS]를 각각 자동 튜닝하여 3개의 프리셋 버전으로 동시 렌더링 패키징하는 자동화 파이프라인.
3. **스마트 노이즈 플로어 억제 및 자동 보컬 디에싱 (Smart Vocal D-Esser)**:
   - 홈 레코딩 음원의 치찰음(sibilance)과 험 노이즈를 AI가 감지하여 중고역대 대역통과 필터로 지능적으로 정리해 주는 자동 클린업 프리셋 시스템.
- **✅ v1.12로 배포됨(2026-10-23, 크롬 데스크톱·390px 확인) — 예전 미배포 대기(2026-10-23, 커밋 `22c6cda35`)**: 좌측 메뉴 계정·로그아웃이 화면 맨 아래로 밀리던 것을 마지막 메뉴 바로 아래(8~16px)로 — `docs/SIDEBAR_LAYOUT_STANDARD.md` 「계정 이메일·로그아웃 위치」(메뉴 `flex-1`/틀 `justify-between`/계정 `mt-auto` 제거). 클래스만 바꿈, tsc 통과. **다음 배포 때 함께 내보내고(버전 +0.01) 데스크톱·휴대폰 폭에서 계정 위치 확인 후 이 줄과 `docs/PENDING_DEPLOYS.md` 줄 지우기.** (Claude Code 윈도우, YOUTUBE Shots v1.38과 같은 수정)
- **✅ v1.13으로 배포됨(2026-10-23, 크롬 메뉴 높이 42px 한 줄 확인) — 예전 미배포 대기(2026-10-23, Claude Code 윈도우 · 세션 claude-win-20261023-bgm)**: 좌측 「연동 & 사용 매뉴얼」 메뉴가 두 줄로 꺾이던 것 → 아이콘과 겹치던 📖 이모지 제거 + 한 줄 고정(`whitespace-nowrap`, 글자 `truncate`, 아이콘·배지 `shrink-0`). 운영 화면 흉내 측정: 높이 58→38px, 글자 잘림 없음. 다음 배포 때 v1.13.
- **✅ v1.14로 배포됨(2026-10-24, 크롬 금색 배지·10px 확인) — 예전 미배포 대기(2026-10-24, Claude Code 윈도우 · 세션 claude-win-20261023-bgm)**: 좌측 「GUIDE」 배지 클래스 `text-[10px]bg-gradient-to-r`에 띄어쓰기가 빠져 글자 크기·금색 배경이 안 붙던 것 → `text-[10px] bg-gradient-to-r`(`src/components/layout/Sidebar.tsx`). 클래스만 바꿈. **다음 배포 때 함께 내보내고(버전 +0.01) 크롬에서 배지 금색 배경 확인 후 이 줄과 `docs/PENDING_DEPLOYS.md` 줄 지우기.**
- **v1.15로 배포됨(2026-10-31, 커밋 `a7746f979`)**: AI 제안 모델 추가(Gemini 3.8 Flash·3.5 Flash-Lite·4 Argon, GPT-6 Luna·6.1 Terra·6.1 Sol·6 Astra, Claude Opus 5.5·Fable 5.1), 플랫폼별 묶음, 기본값 3.8 Flash. 호환: Gemini 생각 끄기는 2.5에만, Claude 출력 한도 16000. 시험 22개·`tsc`·모델 조회 15개 통과. 새 모델의 실제 생성 호출은 미시험(유료, 주인님 승인 대기).
- v1.15 검수: 새 모델 9개를 운영 호출 코드로 각 1회 실제 호출해 모두 통과(1.2~8.3초, 시험 계정 본인 키). 크롬에서 목록 15개 표시 확인. 화면 캡처 실패로 묶음 모양 미확인, 운영 화면에서 AI 제안 버튼 실행 미확인.
- 화면 머리글의 「v1.10 MASTER CONSOLE」 표기가 실제 버전과 다름(미수정). 다음 배포 때 번호를 빼는 것을 권장.

## 2026-11-24 ✅ 배포됨(v1.18, 같은 날 운영 robots/ai.txt 200 확인) — 0번 규칙 고지 파일 로그인 예외 ([역할: music] `claude-win-20261024-music`)
- 운영에서 `/robots.txt`·`/ai.txt`가 로그인 화면으로 넘어감(307) 확인 → `src/proxy.ts` matcher 제외 목록에 `robots\.txt$|ai\.txt$` 추가(playlist·music-video `34b3994ec`와 같은 방식).
- 검수: `apply-source-notice --check` 0건, `tsc` 0. 배포 뒤 `curl -sI <주소>/robots.txt`·`/ai.txt` 200 확인. 다음 배포 때 함께, 버전 +0.01.

## 2026-11-24 ⏳ 미배포 대기 — gpt-4o 계열 종료 대비 교체 ([역할: music] `claude-win-20261024-music`, 커밋 `6cbab7a4f`)
- 2027-01-14 종료 예정 OpenAI 모델을 정리했습니다(플랜·결과 `music/docs/PLAN_20261124_GPT4O_RETIREMENT.md` 7절). 다음 배포 때 버전 +0.01로 함께 나갑니다. 2026-12 말까지 배포가 없으면 종료 전에 묶어서 배포를 요청합니다.
