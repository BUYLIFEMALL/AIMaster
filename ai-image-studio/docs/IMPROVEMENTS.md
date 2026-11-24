# AI 이미지 스튜디오 (ai-image-studio) 개선사항 관리 대장 (IMPROVEMENTS.md)

> **📮 이미지 담당께 — Omni 1.2 전환 대비, 영상 공용 사본 2개 맞추기 부탁 (2026-11-24, 영상 담당 `CC-MOVIE-01`), 요청만**: 구글이 12-03부터 `gemini-omni-1.1-flash` 요청을 1.2로 자동 연결·1.2 단가로 청구합니다(공식 Omni 문서). 1.2는 길이를 `response_format.duration`("5s")으로 받고 **빠지면 10초로 만들어** 5초를 골라도 10초 값이 나갈 수 있어, 공용 기준 `videoModels.ts`·`videoProviders.ts`를 미리 바꿨습니다 — 기본 모델 1.2·단가 $0.07/초, 1.2 요청에 `duration` 추가(1.1 요청은 예전 그대로), 예전 1.1 이름은 `OMNI_LEGACY_ID`로 찾아도 1.2 줄로 연결(저장된 프로젝트 보호). 이 폴더 `lib/video/videoModels.ts`·`lib/video/videoProviders.ts`를 기준(`ai-video-studio/lib/video/`)에서 그대로 복사해 주세요(앞서 요청한 Seedance·Kling 줄도 함께 맞춰짐). **배포 전 조건**: 시험 계정 본인 Gemini 키로 1.2 실제 요청 1회(5초, 약 $0.35·500원 — 주인님 승인 뒤)로 길이·청구 확인. 12-03 전에 배포해야 효과가 있습니다.

> **📮 이미지 담당께 — 공용 영상 목록 사본 맞추기 부탁 (2026-11-24, 영상 담당 `CC-MOVIE-01`), 요청만·이 폴더 코드 변경 없음**: 공용 기준 `ai-video-studio/lib/video/videoModels.ts`(`video-models`)에서 fal **Seedance 1.5 Pro** 줄을 뺐습니다 — fal 모델 페이지에 「2026-11-11 제거·API 요청 불가」 공지(영상 담당 확인). 그 자리에 주석만 남김(이전 Kling v2.1 제거와 같은 방식). 이 폴더 사본 `lib/video/videoModels.ts`는 아직 옛 줄이 남아 있어, 화면에서 이 모델을 고르면 업체 오류가 납니다. 기준 파일을 그대로 복사해 맞추고(차이: Seedance 1.5 Pro 줄 제거, 같은 날 Kling O3 단가 $0.14 → $0.084/초) 다음 배포 때 함께 내보내 주세요. 확인: `git diff --no-index ai-video-studio/lib/video/videoModels.ts ai-image-studio/lib/video/videoModels.ts`.

> **🗂️ 「내 자료함」 연동 안내 — 이미지 담당께 (2026-11-11, 세션 `claude-win-rea`, 주인님 지시)**: 운영 DB `supabase/migrations/0060_member_assets_images.sql`로 이 프로그램의 생성물(공용 `usage_logs`의 이미지 생성 줄 `metadata.image_path`)이 공용 자료 목록 `member_assets`에 자동 등록되고, **원본 줄을 지우면 자료함 줄도 함께 지워집니다**(보관 기간 = 이 프로그램 정리 규칙). **이 프로그램 코드·배포는 바꾸지 않았습니다.** 칸 이름이나 저장 경로 규칙(`{user_id}/…`)을 바꾸면 트리거 함수(`member_assets_sync_*`)도 함께 고쳐 주세요. 트리거는 실패하면 원본 저장도 실패하므로 날짜 변환 같은 처리를 넣지 않았습니다. 화면: https://www.buylife.xyz/library?kind=image · 플랜 `docs/PLAN_20261111_MEMBER_LIBRARY.md` §8

> **기준일자**: 2026-10-17  
> **프로그램**: AI 이미지 스튜디오 (`ai-image-studio`)  
> **현재 버전**: `v1.11` → `v1.12`  
> **규칙**: 발견된 모든 기술적 제약, 버그, UI/UX 개선사항을 기록하고, 상태를 관리한다.

---

## 1. 개선 과제 관리 목록

| ID | 구분 | 우선순위 | 상태 | 제목 및 핵심 내용 | 관련 파일 |
|:---:|:---:|:---:|:---:|---|---|
| `UI-01` | 디자인 | 높음 | 진행중 | **전체 화면 단일 배경색 `#09090b` 일체화 및 크리에이티브 아틀리에 스타일 적용**<br>- 대시보드, 갤러리, 프롬프트, 키 설정 등 모든 화면의 다크 글래스모피즘 테마 통일 | `app/globals.css`, `app/(dashboard)/layout.tsx` |
| `UI-02` | 사용성 | 높음 | 진행중 | **사이드바 `📖 연동 & 사용 매뉴얼` 메뉴 추가 및 5단계 비주얼 가이드북(`/guide`) 신설**<br>- 5단계 파이프라인, 4대 골든 팁, 4종 FAQ, 개인 키 보안 안내 및 비로그인 공개 열람 | `components/layout/Sidebar.tsx`, `app/(dashboard)/guide/page.tsx` |
| `UI-03` | 인증표준 | 높음 | 진행중 | **공식 표준 `[로그인] / [회원가입]` 2버튼 탭 토글 레이아웃 적용**<br>- 24px 다크 골드 격자 모눈 배경, 탭 토글 바, 이용약관 푸터 | `app/login/page.tsx` |
| `LOGIC-01` | 기능 | 보통 | 대기 | **최근 생성 이미지 간이 비교 스플릿 뷰어(A/B Comparison)**<br>- 두 모델 간(예: Gemini vs FLUX) 생성된 이미지를 좌우 슬라이더로 직접 비교하는 기능 | `components/ImageResultViewer.tsx` |
| `LOGIC-02` | 기능 | 보통 | 대기 | **프롬프트 네거티브 키워드 원클릭 프리셋 칩 탑재**<br>- 저화질 방지, 텍스트 제외, 워터마크 제외 등 자주 쓰이는 제외 키워드를 원클릭으로 추가 | `components/Step1PromptEnhancer.tsx` |
| `COLLAB-01` | 연계 | 보통 | 대기 | **AI 올인원 그래픽(`allinone-graphic`) 및 쇼츠 스튜디오(`shorts-onestop-studio`)로 에셋 직접 전송**<br>- 생성된 이미지를 다운로드하지 않고 플랫폼 내 타 서브프로그램으로 원클릭 전송 연동 | `components/ImageResultViewer.tsx` |
| `COLLAB-02` | 연계 | 보통 | 대기 | **이미지 스타일 분석기(`style-dna-analyzer`) 역방향 연동**<br>- 스타일 분석기에서 추출한 프롬프트를 AI 이미지 스튜디오로 즉시 전송하여 재창작 | `components/Step1PromptEnhancer.tsx` |

---

## 2. 처리 이력

- **2026-10-17 (`v1.12`)**:
  - `UI-01`, `UI-02`, `UI-03` 착수: 크리에이티브 아틀리에 스타일 전면 리뉴얼, 비주얼 가이드북 신설, 표준 탭 토글 로그인 레이아웃 적용.

| 2026-10-17 | ① 로직 | `scripts/test-access.cjs`가 핸드폰 필수 정책(2026-10-12 `88f2dff1`) 이전 기준이라 FREE 회원 통과 검사(76행)에서 실패한다 — 가짜 회원 정보에 핸드폰 번호 추가 필요. 운영 코드 문제 아님 | `scripts/test-access.cjs` | 낮음 | 제안(미구현) — Claude Code 윈도우 발견 |

## 2026-10-21 Claude Code(윈도우) — v1.23 보안 보강 결과·발견
- ✅ 결과 버킷 비공개 + 서명 주소, 30일 정리 cron 이전(갤러리 열람 때 전체 회원 삭제 제거).
- ⚪ 미사용 표 `user_image_generations`(0012)와 정리 함수(0014) 정리 여부 판단 필요(코드 참조 없음).
- ⚪ 업로드 실패 시 공급사 주소(만료됨) 또는 data URL을 기록에 그대로 남김 — 큰 data URL이 `usage_logs.metadata`에 들어갈 수 있음. 실패 시 재시도 또는 기록 생략 검토.

## 2026-10-23 발견 (Claude Code 윈도우, v1.28 검수 중)
- [x] (2026-10-23 처리, 미배포 대기) 다시 저장한 그림(`image_import`) 카드의 플랫폼 배지가 `getProviderLabel("image-convert-studio")` 기본값으로 「IMAGE-CONVERT-STUDIO」 영문 그대로 나옴 → 「이미지 변환 스튜디오」로 라벨 추가(작은 수정 — 미배포 대기로 모을 것).

## 2026-10-23 ⏸ 미배포 대기(정리 기록) — Claude Code(윈도우), 커밋 `8ad8ea2e5` · `f53021369`
- 생성 기록 30일 정리가 회원별 `usage_logs` `cleanup_expired`(images=이미지가 있던 기록 수) 기록 — 공용 `cleanup-usage-log` 사본. 공용 사본 `cleanupUsageLog.ts`는 직접 고치지 말 것(기준 `four-cut-comics/src/lib/cleanupUsageLog.ts`, `--sync`). 메인 관리자 「운영 상태」 정리 기록 진행률에 들어감. 기록 실패해도 정리는 계속.
- 작은 소스 수정이라 배포하지 않음 — **다음에 이 프로그램을 배포하는 CLI가 함께 내보내고 버전 +0.01**, 이 항목을 「배포됨(버전)」으로 바꾸고 `docs/PENDING_DEPLOYS.md` 줄도 정리.


## 2026-11-06 다른 프로그램 연계 메모 — 내 PC 그림 모델 공용 폴더 ([역할: music], 주인님 「이미지 모델은 나중에 이미지 자동화에서 사용할수 있으니 따로 폴더를 관리」)
- AI 무료음악 엔진 0.7.1부터 회원 PC 그림 모델(stable-diffusion.cpp + Z-Image Turbo·FLUX.2 klein 4B, Apache-2.0)을 음악 모델과 따로 **독립 폴더**에 둔다: 기본 `<음악 모델 폴더 드라이브>\AIMaster\ImageModels`(음악 모델 폴더가 기본이면 `%LOCALAPPDATA%\AIMaster\ImageModels`), 회원이 고르면 `<고른 폴더>\AIMaster-ImageModels`. 위치는 엔진 설정 `%LOCALAPPDATA%\FreeMusicEngine\engine-settings.json`의 `imageDir`.
- 폴더 구조: `install-state.json`(엔진 `exeRel` 상대 경로·받은 판 `variants`·기본 판 `defaultId`), `runtime/master-956-1b0ba10/<빌드>/sd-cli.exe`, `models/<가족>/…gguf`·`models/text-encoders/…`. 판 목록·SHA-256은 `free-music-studio/engine/src/imageArt.mjs` `IMAGE_FAMILIES`.
- 이 프로그램에 「내 PC(무료) 그림」을 넣을 때는 같은 폴더·같은 기록 형식을 읽어 **모델을 다시 받지 않게** 하는 것을 권장(검토 대기).

## 이미지 담당께 — 실사 인물 모델 레퍼런스와 fal 어댑터 (2026-11-23, [역할: sns] CC-SNS-01, 대기)
- 이미지 모델을 추가·교체하기 전에 [실사 인물 이미지 모델 레퍼런스](../../docs/HANDOFF_20261123_IMAGE_REALISM_MODELS.md)를 본다(주인님 지시).
- `lib/providers/adapters/fal.ts`는 참고 사진(`image_urls`)·`aspect_ratio`·보관 끄기 머리글을 보내지 않는다. MAI 2.7·Seedream 5.0 Pro·Grok 2.0 편집 모델을 넣을 때 보강한다.

## 이미지 담당께 — 실사 모델 연계, 구체 요청 (2026-11-23, [역할: sns] CC-SNS-01, 주인님 「이어 갑니다」 지시, 담당 배정 대기)

위 항목을 구체화한 것이다. 모두 코드와 2026-11-23 공식 명세를 읽어 대조했고 실제 호출은 하지 않았다.
참고 구현: `ai-influencer-studio/src/lib/hostedImage.ts`(커밋 `6fc2fecaf`), 시험 `ai-influencer-studio/tests/hostedImage.test.mjs`.

| 순서 | 자리 | 지금 | 고칠 것 |
|---|---|---|---|
| 1 | `lib/providers/registry.ts` | MAI Image 2.7 없음 | fal `microsoft/mai-image-2.7/text-to-image`·`/edit`(사진 5장) 추가. Replicate에는 없음 |
| 2 | 같은 파일 Grok 2 | `output_format`·`seed` 선택지가 있고 `quality`·`resolution`이 없음 | 공식 입력대로 `quality`(low·medium)·`resolution`(1k·2k). 앞의 두 칸은 명세에 없음 |
| 3 | `adapters/replicate.ts` | 참고 사진을 `image_input`으로만 보냄 | Grok 2는 `image` 한 장. 편집 때 비율 칸은 무시된다고 안내 |
| 4 | Seedream 5 Pro | `size`에 1.5K·auto | 일반 생성은 1K·2K만(나머지는 레이어 분해 때만). 지시문 4000자 |
| 5 | `adapters/replicate.ts` | 50초에 시간 초과 | 유료 작업이 끝나기 전에 포기할 수 있음. 함수 한도 안에서 늘리고 `Cancel-After`를 맞춤 |
| 6 | `adapters/replicate.ts` | 응답의 `urls.get`으로 키를 보냄 | 조회 주소를 작업 번호로 직접 만들거나 도메인 확인 |
| 7 | `adapters/fal.ts` | `image_urls`·`aspect_ratio`를 보내지 않고 `num_inference_steps`·`guidance_scale`을 늘 보냄 | 모델별 입력만 보냄. `X-Fal-No-Retry`·`X-Fal-Store-IO`·파일 만료 머리글 |
| 8 | `adapters/fal.ts` | `json.images \|\| json.image ? [json.image] : []`의 우선순위 오류 | 괄호로 묶음(지금은 뒤의 보조 조회 덕에만 동작) |
| 9 | 두 어댑터 | 공급자 오류 원문을 그대로 던짐 | 고정 한국어 문장으로 바꿈 |

검수: 모의 요청 본문 대조 → 회원 본인 키로 모델별 1장(유료, 주인님 승인 뒤). 기준 프로그램이므로 고친 뒤 사본·사용처도 확인.
