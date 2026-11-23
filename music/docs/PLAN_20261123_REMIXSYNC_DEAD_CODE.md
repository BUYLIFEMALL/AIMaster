# 플랜: 옛 리믹스 저장 코드(`lib/remixSync.ts`) 죽은 코드 정리 (2026-11-23, Claud(Music) `CC-MUSIC-01`)

> 상태: 주인님 「진행해」(2026-11-23). 대상 ① AIMaster 운영 코드. 배포·DB·유료 호출 없음(미배포 대기).

## 1. 문제
- v1.61부터 리믹스 저장은 새 흐름(`lib/remixCallbackWiring.ts` → `remixSaveFlow`·`remixVariantInsert`·`remixExtendRequest`)이 맡는다.
- `lib/remixSync.ts`의 `saveSunoRemixResult`·`maybeAutoExtendRemix`·`buildExtendContinuationPrompt`·상수 3개·`RemixForSync`는 제품 코드 어디서도 부르지 않는다(확인: `app`·`lib`·`components` 검색, 가져다 쓰는 곳은 `lib/actions/remix.ts`의 `markRemixFailed` 하나).
- 옛 자동 연장은 이어 붙일 지점 3초(실측 실패 값)·영어 지시문을 쓰므로, 누가 다시 연결하면 유료 연장이 실패하거나 가사가 지시문으로 덮인다.

## 2. 범위
| 파일 | 바꿀 것 |
|---|---|
| `lib/remixSync.ts` | `markRemixFailed`만 남기고 나머지 삭제(머리 주석으로 이유 기록) |
| `tests/server/remixSyncExtendIdempotent.test.mjs` | 삭제(지운 함수만 시험) |
| `tests/remixSaveFlow.test.mjs` | 상수 대조를 옛 파일 대신 값(3·0.9) 직접 확인으로 |
| `lib/remixLyrics.ts`·`lib/remixSaveFlow.ts`·`lib/remixExtendRequest.ts`·`lib/actions/remix.ts`·`tests/remixCleanup.test.mjs`·`tests/server/remixExtendRequest.test.mjs` | 옛 파일을 가리키는 주석·시험 이름만 고침 |

- 하지 않는 것: `remixInstructionCandidates`의 연장 지시문 후보(옛 리믹스 행 가사 판정에 계속 필요), 웹훅·DB·화면, 공용 사본.

## 3. 검수
- 시험 전체(`npm test`)·`tsc --noEmit`·`eslint` 종료 코드 0. 지운 이름이 `app`·`lib`·`components`·`tests`에 남지 않는지 검색.

## 4. 비용·버전·배포
- 비용 없음. 작은 내부 정리라 **미배포 대기**(다음 music 배포 때 함께, 버전은 그때 올림).
