# 리믹스 Suno 엔진 선택 칸 — 플랜·결과 (2026-11-29, [역할: music] CC-MUSIC-01)

주인님 지시(2026-11-29): 「리믹스 화면에도 Suno 모델을 고르는 칸 추가 (작은 화면 수정이라 다음 배포 때 함께 내보냄)」 — 「진행해」.

## 1. 문제
- 곡 생성 화면은 V6·V6 Wild·V6 Mini를 고르지만(v1.19), 리믹스는 `lib/actions/remix.ts`에서 `DEFAULT_SUNO_MODEL`(V6) 고정.

## 2. 근거(2026-11-29 확인)
- sunoapi.org 공식 문서: `upload-cover`(커버)·`add-vocals`·`add-instrumental` 모두 `model`에 V6·V6_WILD·V6_MINI(기본 V6). `upload-cover`의 `duration`도 이 셋에서 유효.
- `mashup`은 문서 페이지가 404라 모델 값을 확인하지 못함 → **매시업은 V6 고정**(선택 칸 숨김, 서버도 V6).
- 운영 DB: 곡 23건·리믹스 10건 모두 V6 — Wild·Mini 실제 사용 기록 0.
- 자동 연장(`lib/remixExtendRequest.ts`)은 저장된 `suno_model`을 그대로 씀 → 고른 모델로 연장도 이어짐(Suno 규칙: 원곡과 같은 모델).

## 3. 구현
| 파일 | 내용 |
|---|---|
| `lib/remixModel.ts`(새) | 화면·서버 공용 목록 `REMIX_MODEL_OPTIONS`, `pickRemixModel(raw, mode)`(모르는 값·빈 값·매시업 → V6), `remixModelSelectable(mode)` |
| `lib/actions/remix.ts` | 폼 `sunoModel`을 `pickRemixModel`로 → `suno_model` 저장, 커버·다른 방식 Suno 요청에 `model` 전달. `DEFAULT_SUNO_MODEL` import 제거 |
| `components/remix/RemixForm.tsx` | 개수 칸 위에 「Suno 엔진」 선택(기본 V6), 매시업이면 「매시업은 Suno V6 엔진으로 만듭니다」 안내 |
| `tests/remixModel.test.mjs`(새) | 6개 — 목록이 `SUNO_MODELS`와 같음, 고른 값 통과, 잘못된 값 V6, 매시업 V6, 액션·화면 연결, 연장이 저장 모델 사용 |

## 4. 검수
- `npm test` 472 + 22 통과, `npx tsc --noEmit` 0, eslint(바뀐 3파일) 0.
- 화면 확인·Suno 실호출: **안 함** — 미배포 대기(다음 music 배포 때 함께, 버전 +0.01). 내 PC는 `.env.local`에 Supabase 값이 없어 로컬 화면 확인 불가. 배포 뒤 ego lite로 「새 리믹스」 화면 선택 칸·매시업 안내 확인.
- 남는 위험: Wild·Mini 리믹스는 실제 호출 기록이 없음. 첫 실제 사용 때 결과 확인 필요(문서상 지원).

## 5. 비용
- 없음(코드·시험만). 빌드·배포·DB 변경 0.
