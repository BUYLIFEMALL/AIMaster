# PLAN 2026-11-26 — Perplexity 기준 첫 재사용 (티스토리)

- 작성: [역할: blog] Claude(Blog) CC-BLOG-01(윈도우)
- 출처: Master msg_c37d55ec0cf7 — AI 자동 블로그(ai-auto-blog)에서 Mac 검수까지 끝난 Perplexity 기준(8b5e0682f)을 13개 확대 대상 중 다음 한 앱인 tistory-auto-blog에 로컬 재사용
- 상태: **로컬 구현·모의 검증 완료, 미배포.** 실계정·유료 호출·빌드 비용·운영 배포·다른 11개 편집 0. v2.02 배포분·원고 보호 보완과 묶지 않음.

## 0. 인증 전 제출 잠금 로컬 반영 점유

2026-11-27 Codex-master 등록. Codex(Blog) `CC-BLOG-01`만 `tistory-auto-blog/app/candidates/page.tsx` 한 경로를 반영한다. 기준 blob `8de84f22b4f7ddf2e6a04d5e6eef99a75323a142`, 기대 blob `a0cbbcd7ad0c708c6b6e0aa82675d1da4ee223cd`, 패치 SHA-256 `637593587abe89bf558fad3d358162217baddc2ec2dd83d0694c3e99631da5cb`. MacMini가 고정 후보 `345bc333`에서 합성 회귀 6/6을 독립 재실행했다(`msg_f5bbc7f41df8`).

기존 공용 작업표의 변경을 보존한다. 편집 직전 다른 작성자, Git 상태, 기준 blob 및 패치를 다시 확인하고 한 경로 커밋과 기대 blob, 점유 해제를 보고한다. 브라우저·Flight·실계정·배포는 별도 검수다.

**점유 해제.** Codex-master가 `2b9baff9c5e1e400804e093bc10b51136592aa8a`의 한 경로와 결과 blob이 독립 검수 후보와 일치함을 확인했다. 작성자는 점유를 해제했다(`msg_b739be412b26`).

**격리 브라우저 검수.** 고정 `345bc333`의 Windows Edge에서 연속 제출 시 인증 한 번·모의 수집 한 번, 응답 전 잠금과 응답 뒤 해제를 확인했다는 담당 보고와 결과 지문을 확인했다(`msg_6cc9c53960f9`). 실제 수집 API와 운영 계정 검수는 미실행이다. 운영 기준과 복귀 후보를 대조한다(`msg_b2e9a00f72ae`).

## 1. 공통과 앱별 경계

| 구분 | 파일 | 방식 |
|---|---|---|
| 공용 사본(글자까지 동일, `node scripts/check-shared-modules.mjs --module perplexity-shared`) | `utils/ai/perplexityModels.ts`(Orchestrator 모델 49개·최소 등급·검증·방식별 비용 안내) · `utils/ai/perplexityErrors.ts`(원문 없는 오류 분류) · `utils/memberScreenGate.ts`(화면 주인 회원·늦은 응답 무시) · `utils/expectedMember.ts`(화면 확인 회원 = 서버 인증 회원) | 기준 `ai-auto-blog/` 같은 경로. 고칠 때는 기준만 고치고 `--sync` |
| 티스토리 소유 | `utils/ai/perplexitySetting.ts`(브라우저 저장 키 `tistory-auto-blog:perplexity-setting:<회원 id>`) · `utils/collectDraft.ts`(탭 저장 접두사 `tab.collectDraft.`) · `components/settings/PerplexityPreference.tsx` · `app/settings/page.tsx`·`ApiKeyRow.tsx`(회원 id 전달·카드) · `app/candidates/page.tsx`(티스토리 표 `tistory_candidates`·`tistory_categories`, `getErrorMessage`, 쇼츠 안내, 글감 번호 전달 유지) · `app/api/candidates/perplexity/route.ts`(후보 저장 `tistory_candidates`) · `app/api/perplexity/models/route.ts` · `utils/ai/collector.ts`(Perplexity 부분만 기준과 같게) | 기준 앱 동작을 옮기되 저장 키·회원 인증·후보 저장·앱 주소는 이 앱 것 |

기준 앱 쪽 변경: 공유를 위해 `ai-auto-blog/utils/ai/perplexityModels.ts`에서 앱 전용 브라우저 저장 부분을 `ai-auto-blog/utils/ai/perplexitySetting.ts`로 떼어냄(동작 같음, 불러오기 경로만 변경).

## 2. 유지·검증한 동작
- 회원 본인 키, 저장 설정이 없으면 지금 Sonar 요청과 바이트 동일, 잘못된 모델·설정은 제공자 요청 전 설정 오류(400 `setting`)
- 설정 카드: 검색 방식(현재 Sonar/검색만/검색+선택 모델)·Tier 0 / Tier 1 이상 묶음·Tier 2 이상 필요 표기·모델별 가격·방식별 비용 안내·「내 키로 사용 가능 모델 확인」(거절·빈 목록은 원인 단정 없이 「검색만으로 바꾸기」)
- 명시적 재시도만(자동 재시도·자동 다른 모델 대체 0), 원문·키 비노출
- 같은 브라우저 회원별 설정·설정 왕복 입력 복원·요청 직전 회원 재확인·서버 `x-expected-member` 일치(새 방식·새 경로 필수, 예전 Sonar 호환)·화면 계정 전환/로그아웃 격리·늦은 응답 무시
- 모의 종단(외부 호출 0): 설정 선택 → 입력 보존 → 수집 → 실제 요청 주소·본문

## 3. 검증
- 새 시험 5개 파일(기준 앱 시험 그대로) 46/46, 티스토리 전체 328/328, tsc 0, 바꾼 파일 ESLint 오류 0, 로컬 `next build --webpack` 통과(`/api/perplexity/models` 생성)
- 기존 `tests/blc12-collect.test.cjs`의 모듈 연결에 새 모듈 2줄 추가(수집 함수가 새로 불러오는 파일)
- 공용 사본 `--module perplexity-shared` 4개 OK

## 4. 남은 일
- Mac 국소 검수(Master 배정) → 실계정 검수·배포는 별도 승인. 다음 배포 때 버전 +0.01(확장 변경 없음, manifest·ZIP·DB 버전만).
- 로컬 Turbopack 빌드 캐시에 작업 중 잠깐 깨졌던 package.json이 남아 Turbopack 빌드만 실패함(webpack 빌드는 통과). 다른 세션과 겹칠 수 있어 `.next`를 지우지 않음 — 다음에 로컬 빌드하는 세션은 `.next/cache`를 비운 뒤 빌드.
