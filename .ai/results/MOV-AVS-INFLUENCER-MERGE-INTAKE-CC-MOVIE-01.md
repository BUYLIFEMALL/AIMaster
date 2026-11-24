# AI 인플루언서 → 영상 합치기 수신 계약 대조 (CC-MOVIE-01, 읽기 전용)

- 요청: msg_b17a28dffc5f (2026-11-23). 이전 결과 없음 → 신규 착수. 코드·DB·빌드·배포·외부 호출 0.
- 근거: `ai-video-studio/docs/IMPROVEMENTS.md` 맨 위 SNS 담당 요청, `ai-video-studio/components/edit/EditStudio.tsx`, `ai-video-studio/lib/memberAssets.ts`, `ai-influencer-studio/src/lib/platformPosts.ts`·`src/lib/assets/paths.ts`·`supabase/migrations/20261118120000_aif_assets_a1.sql`.

## 지금 있는 가져오기 경로

| 경로 | 무엇 | 인플루언서에 쓸 수 있나 |
|---|---|---|
| `/edit?add=<생성 번호>` | 이 프로그램 갤러리(`avs_generations`)만 찾아 넣음 | 아니오 — 다른 프로그램 영상은 목록에 없음 |
| `/edit?from=clip` | 같은 탭 메모리(`takeClipHandoff`)로 넘김(V1·V2) | 아니오 — 다른 도메인 탭 사이로 못 넘김 |
| 자료함 `sourceRef` + `signMemberAssetByRef` | `member_assets`에서 `user_id`로 본인 것만 찾아 새 서명 주소 발급 | 가능(재사용 후보). 지금은 배경 음악에만 씀 |
| 파일 고르기(`onFiles`) | 회원 PC 파일 | 지금 흐름(인플루언서가 MP4 내려받기 → `/edit` 새 탭) |

## 소유 확인

`signMemberAssetByRef(service, userId, sourceRef)`가 `user_id = 로그인 회원`과 저장 경로가 본인 폴더인지(`isOwnPath`) 둘 다 확인하고, 아니면 null. 다른 회원 자료는 열리지 않음 → 받는 쪽 소유 확인으로 그대로 쓸 수 있음.

## 막힌 점

인플루언서 영상 표 `aif_assets`(버킷 `aif-assets`, 경로 `{user_id}/{kind}/{id}.{ext}`)를 `member_assets`로 보내는 트리거가 저장소 마이그레이션에 없음(운영 DB는 이번에 읽지 않음). 그래서 자료함 주소로는 아직 받을 수 없음.

## 추천 계약(구현은 Master 배정·승인 뒤)

1. (SNS 담당 + DB 승인) `aif_assets` 영상 → `member_assets` 동기 트리거(기존 `member_assets_sync_avs_gen` 모양).
2. (영상 담당) `/edit?asset=<sourceRef>` 처리 + 서버 API 하나: `signMemberAssetByRef` → 종류가 video인지 확인 → 서명 주소를 화면에 돌려줌 → `addVideo(fetchBlob(주소), …, { trusted: false })`(다른 업체 인코딩이라 형식 시험 유지).
3. (SNS 담당) 버튼을 `VIDEO_MERGE_URL + "?asset=" + sourceRef`로 바꿈. 서명 주소·토큰은 주소창에 싣지 않음.
4. 실패 처리: 본인 것이 아니거나 지워졌거나 받기 실패 → 「영상을 가져오지 못했습니다. 인플루언서 화면에서 MP4를 내려받아 『영상 넣기』로 넣어 주세요」 안내 + 기존 파일 고르기 유지. 지금의 「MP4 내려받기 + 새 탭」 흐름은 대체용으로 남김.

미검증: 운영 DB 트리거 실제 유무, 저장소 교차 출처 허용(`aif-assets`), 실화면. 비용 0.

## 구현 (2026-11-24, 주인님 채팅 승인 「추천대로 진행해」)

- 영상 담당 몫 완료(미배포 대기): `ai-video-studio/app/api/library/asset/route.ts`(새) + `components/edit/EditStudio.tsx` `?asset=` 처리. 커밋 `76082cf10`. 시험 113·tsc 통과. 빌드·배포·DB·비용 0.
- SNS 담당께 트리거(`aif_assets`→`member_assets`, DB 승인 필요)와 버튼 교체 요청: `ai-influencer-studio/docs/IMPROVEMENTS.md` 맨 위.
- 남은 확인: 트리거 적용 뒤 영상 스튜디오 배포(v1.37 묶음 — v1.36은 11-12 이미 배포) → 시험 계정 실화면, `aif-assets` 교차 출처.
