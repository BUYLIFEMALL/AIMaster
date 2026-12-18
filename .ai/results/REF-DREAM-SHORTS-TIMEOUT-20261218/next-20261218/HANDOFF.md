# 드림 쇼츠 다음 묶음 후보 — 대본 400 보완 + 보관 안내 문구 (2026-12-18)

Claude-dev `CC-REF-01`. 승인: 주인님 「1~10 승인 진행해」(상황표 4·5번). **격리 후보만 — 배포·푸시·유료 호출 0.** 다음 드림 배포 묶음에 함께 내보낸다.

- 기준: 드림 운영 판 `dpl_MxVTd8kt…` 소스 `D:/PDS/_tmp/REF-DREAM-SHORTS-TIMEOUT-20261218/src`(git 아님, 일부 CRLF). 원본 사본 `D:/PDS/_tmp/CLAUDE-DEV-20261216/dream-next-base-20261218`.
- 패치 `dream-next.patch` (sha256 앞 16자 `69b3b2fbb3da4204`, 3파일, 원본에 `git apply --check` 통과).

## 바뀐 것
1. `lib/reference-analysis/shorts-script.ts` — 대본 단계 Gemini 400 대응. 모델에 보내는 `responseJsonSchema`를 새 함수 `shortsScriptResponseJsonSchema(min,max)`로 단순화: 모양 + 이번 길이의 장면 수(minItems/maxItems)만, 정수 범위·글자 수 제한 없음. 받은 뒤 검사(`shortsScriptModelOutput` zod, `hasShortsScriptTimeline`)는 그대로라 잘못된 응답은 지금처럼 `invalid_model_response`. 원인은 추정(성공한 단계는 고정 길이 배열, 실패 단계만 가변 45개 × 항목별 제한).
2. `components/admin/shorts-original/shorts-step-vault.tsx` — 보관함 안내: 목록이 모두 기간 제한 없음(관리자·시험 계정)이면 「기간 제한 없이 보관」, 아니면 기존 「처음 저장한 날부터 30일 보관」.
3. 시험: 180초 요청의 스키마가 minItems 30·maxItems 45이고 범위·글자 수 키가 없음을 추가 확인.

## 검증
- tsc 통과, 대본·로그 시험 69/69, 쇼츠 화면 관련 시험 145/145.
- 실제 Gemini 호출은 하지 않음(유료). 400이 사라지는지는 배포 뒤 대본 1회로 확인해야 함(회원 본인 키 비용 1회).

## 남은 일
독립 검수(Codex-classtest) → 다음 드림 배포 순번(빌드 1회) → 대본 단계 실제 1회 확인.

## 독립 검수 (2026-12-18)
- Codex-classtest msg_a4bfe8e80808: 후보 통과. 패치 sha256 69b3b2fbb3da4204d526fe72f7a2046ef3a64ac00217d113fe9cd25ef516fa56 적용본이 후보 사본과 일치, 시험 225개 통과, tsc 0. 실제 Gemini·배포 미실행(400·5단계 502 해소는 배포 뒤 확인).

## 배포 (2026-12-18 17:12 KST, 주인님 「드림 배포 진행해」)
- 팀 진행·대기 0 확인 → `vercel deploy --prod` 1회 → `dpl_35Wh6mGXwREe37PSi59szbgSgJ4h` READY, dream-demo.buylife.xyz 별칭 이 판. 원복점 `dpl_MxVTd8kt5UH5SHXUT6JVPLDYkhuM`.
- 비로그인 / ·/admin 307, robots·ai.txt 200. DB 쓰기 없음.
- 남은 확인: 시험 계정 쇼츠 대본 1회(회원 본인 키 유료 1회, 승인 뒤)로 400 해소 확인.
