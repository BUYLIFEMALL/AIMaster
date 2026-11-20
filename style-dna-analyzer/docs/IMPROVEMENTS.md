# 추가개선 제안 리포트 (IMPROVEMENTS.md) — 23번 이미지 스타일 분석기

> **프로그램명**: 이미지 스타일 분석기 (`style-dna-analyzer`)  
> **공식 URL**: https://style-dna-analyzer.buylife.xyz  
> **현재 버전**: `v1.22`  
> **작성 일시**: 2026-10-19  
> **작성 에이전트**: Antigravity CLI (agy)

---

## 1. 프로그램 로직 및 기능 개선 (Logic & Feature)
1. **멀티 레퍼런스 스타일 융합 (DNA Blend Engine)**:
   - 현재는 단일 이미지 1장만 업로드하여 분석하지만, 2~3장의 참조 이미지를 동시에 업로드하여 이미지 A의 색감 팔레트와 이미지 B의 카메라 구도/조명을 교차 결합(Crossover Synthesis)하는 하이브리드 DNA 추출 로직 도입 필요.
2. **프롬프트 가중치 자동 슬라이더 (Token Weight Optimizer)**:
   - 미드저니/FLUX/SD의 문법에 맞춰, 추출된 핵심 키워드에 대해 `(studio lighting:1.3)`, `(cyan glow:1.2)` 등의 가중치를 시각적 슬라이더로 조절할 수 있는 정밀 제어 엔진 구현.
3. **네거티브 프롬프트 프리셋 라이브러리 탑재**:
   - 인물화, 제품 사진, 풍경, 3D 렌더 등 장르별로 최적화된 기본 네거티브 프롬프트(왜곡 방지, 과노출 방지 등)를 원클릭 주입하는 기능 추가.

---

## 2. 사용자 인터페이스 / UI 가독성 및 사용편리성 개선 (UI/UX)
1. **스플릿 비교 뷰어 (Before & After 인터랙티브 슬라이더)**:
   - 3단계 결과 테스트 페이지에서 원본 이미지와 AI 생성 이미지를 가로/세로로 겹쳐두고 마우스 드래그로 실시간 비교할 수 있는 2-Way 이미지 비교 위젯 추가.
2. **컬러 팔레트 원클릭 복사 & 다운로드 (HEX / ASE / PNG)**:
   - 추출된 5개 팔레트 색상을 개별 클릭 시 클립보드에 복사할 뿐만 아니라, 포토샵/일러스트레이터용 팔레트 파일(`.ase`) 및 PNG 컬러 스와치 이미지로 한 번에 내려받는 기능 제공.
3. **영한 대역 툴팁 (Dual-Language Interactive Blueprint)**:
   - 영문 마스터 프롬프트 상의 각 단어(예: `rim light`, `bokeh`, `cinematic grain`)에 마우스를 올리면 한국어 설명과 시각적 예시를 팝오버로 보여주는 인터랙티브 가이드 툴팁 구축.

---

## 3. 현재 만들어져 있는 다른 자동화 프로그램과의 연계가능한 기능 (Cross-Program Integration)
1. **`ai-image-studio` (AI 이미지 자동화) 및 `banana-canvas` 연계**:
   - `style-dna-analyzer`에서 완성된 마스터 프롬프트와 컬러 팔레트 데이터를 클릭 한 번으로 `ai-image-studio`의 생성 파이프라인으로 전송하여 즉각적인 고해상도 이미지 양산 가능.
2. **`seo-thumbnail-pro` (22번 SEO 썸네일 프로) 연계**:
   - 인기 유튜브 썸네일 이미지를 본 분석기에 입력하여 검증된 클릭 유도형 조명/색감 DNA를 추출하고, 이를 `seo-thumbnail-pro`의 템플릿 스타일로 직접 임포트하여 적용.
3. **`cardnews-studio` 연계**:
   - 트렌디한 인스타그램 카드뉴스 표지 비주얼을 분석하여, 동일한 브랜드 톤앤매너 색상 세트를 카드뉴스 편집기에 자동 테마로 적용.

## 2026-10-21 Claude Code(윈도우) — v1.23 보안 보강 결과·발견
- ✅ 원본 버킷 비공개 + 서명 주소, 생성일 30일 정리 cron.
- ⚪ 분석 화면에서 저장된 기록으로 「다시 분석」하면 클라이언트가 이미지 주소(`record.imageUrl`)를 보내는데 서버(`api/analyze`)는 data URL만 받아 실패한다(v1.23 이전부터). 서버가 기록 id를 받아 저장소에서 원본을 읽도록 고치는 것을 제안.

- ✅ 2026-10-21 v1.24 「다시 분석」 버그 수정(서버가 기록 id로 원본을 읽음).

## 2026-10-22 (Claude Code 윈도우) — L2 연결 후 발견
- [ ] 「이미지 스튜디오에서 생성」으로 넘기는 프롬프트에 `[INSERT SUBJECT HERE]`·`[첨부 이미지]` 자리 표시가 남음 — 보내기 전에 주제를 입력받아 바꿔 넣거나(결과 테스트 화면의 `SUBJECT_PLACEHOLDER_EN` 처리 재사용), 이미지 스튜디오가 참고 이미지를 받게 하는 연결 검토. 근거: 2026-10-22 크롬 확인(409자 프롬프트).

- (2026-10-22, Claude Code) 「스플릿 비교 뷰어」 v1.28로 구현·배포 완료(`src/components/dna/CompareSlider.tsx`). 남은 제안: 비교 상자 안 같은 자리의 색(HEX)을 선 위치에서 바로 보여 주는 「색 집게」, 세로 분할 전환.
- (2026-10-22, Claude Code) 색 집게·결과 화면 접기 v1.30 완료. 남은 제안: 세로 분할 전환, 색 집게 위치를 여러 개 찍어 평균 차이를 내는 「점검 지점 저장」.
- **✅ 배포됨 v1.37(2026-10-23) — 이전 「미배포 대기」(커밋 `22c6cda35`)**: 좌측 메뉴 계정·로그아웃이 화면 맨 아래로 밀리던 것을 마지막 메뉴 바로 아래(8~16px)로 — `docs/SIDEBAR_LAYOUT_STANDARD.md` 「계정 이메일·로그아웃 위치」(메뉴 `flex-1`/틀 `justify-between`/계정 `mt-auto` 제거). 클래스만 바꿈, tsc 통과. **다음 배포 때 함께 내보내고(버전 +0.01) 데스크톱·휴대폰 폭에서 계정 위치 확인 후 이 줄과 `docs/PENDING_DEPLOYS.md` 줄 지우기.** (Claude Code 윈도우, YOUTUBE Shots v1.38과 같은 수정)

## 2026-10-23 ✅ 배포됨 v1.37 — 이전 「미배포 대기(정리 기록)」 — Claude Code(윈도우), 커밋 `8ad8ea2e5` · `f53021369`
- 분석 30일 정리가 회원별 `usage_logs` `cleanup_expired`(images) 기록 — 공용 `cleanup-usage-log` 사본. 공용 사본 `cleanupUsageLog.ts`는 직접 고치지 말 것(기준 `four-cut-comics/src/lib/cleanupUsageLog.ts`, `--sync`). 메인 관리자 「운영 상태」 정리 기록 진행률에 들어감. 기록 실패해도 정리는 계속.
- 작은 소스 수정이라 배포하지 않음 — **다음에 이 프로그램을 배포하는 CLI가 함께 내보내고 버전 +0.01**, 이 항목을 「배포됨(버전)」으로 바꾸고 `docs/PENDING_DEPLOYS.md` 줄도 정리.

> **2026-11-01 미처리 인수인계:** API 키 「암호화」 문구가 실제와 다를 수 있음, 주인님 결정 대기. 상세: [`docs/HANDOFF_20261101_MVS_DEPLOY_AND_API_KEY_WORDING.md`](../../docs/HANDOFF_20261101_MVS_DEPLOY_AND_API_KEY_WORDING.md)

---

## 2026-11-20 🟡 미배포 대기 — 다른 계정 이식용 배포 키트 `Style_DNA_Analyzer_Kit_v1.01` (Claude Code 윈도우 · 세션 `claude-win-20261120-analyzer-kits`)
- 주인님 지시: 「3개의 프로그램을 배포키트 형태로 만들어줘 다른 계정에 이식할수 있도록」「aimaster 관련 정보와 내용은 싹 빼」「api키 정보, 연동값도 싹 빼」「이전한 플랫폼에서 다른 이름으로 이식할거야」.
- 원본: 독립 모드 스위치 `src/lib/deployment.ts`(`NEXT_PUBLIC_STANDALONE_MODE=true`일 때만) — 권한=로그인만(`access.ts`), 자체 가입 `signUpAction`+`/api/auth/confirm`, 로그인 화면·로그아웃·사이드바 카탈로그 링크·매뉴얼 팝업·리버스 프롬프트/이미지 스튜디오/바나나 링크 독립 분기, 탭 제목 `brandTitle`. **운영(변수 없음)은 동작 같음** — 다음 배포 때 함께 나감(버전 +0.01은 그때).
- `KIT/` 신규: `kit.json`(`checkTable` `sda_analyses`, `"debrand": true`)·`schema.sql`·`env.example`·`vercel.json`(하루 1번 정리)·`README.md`·`PLATFORMS.md`·**`debrand.json`+`debrand/files/`**(포장 때 펼친 사본에서만 AIMaster 흔적 제거 — 공용 도구 `scripts/kit-debrand.mjs`).
- 원본을 고치면: `KIT/debrand.json`의 `find` 문장이 원본과 어긋나면 포장이 멈춘다 → 규칙을 맞춘 뒤 `python scripts/make_lecture_kit.py --version v1.02 --name Style_DNA_Analyzer_Kit --programs style-dna-analyzer --out D:\PDS\AIMater_KIT`.
- 검수: tsc 0, 포장(흔적 0줄·비밀값·DB 대조), Lab DB 임시 스키마 실행 후 되돌림(표 3·정책 3·버킷 1), 새 폴더 `npm ci`·`npm run build`·`next start`(`/login` 200·흔적 0·`/dashboard`→로그인·정리 401·로그아웃→내 로그인). 실제 설치 마법사 리허설·AI 실호출은 미실시.
- 발견: Next.js `16.4.2` 빌드 때 보안 취약점 안내로 한 번 멈춤(재실행 통과) — 다른 프로그램처럼 `16.4.6` 갱신 필요(별도 작업).
