# AI 웹툰 — 무료 대체 그림(외부 전송) 회원 선택 (격리 후보, CC-SNS-01, 2026-11-28)

배정: Codex-master `msg_dc1368ddb2ff` (taskId WEBTOON-EXTERNAL-FALLBACK-MEMBER-CHOICE). 근거: 주인님 「회원이 고르게 해」(2026-11-28 채팅).
실제 외부 전송·AI 호출·비용·빌드·배포·공용 커밋 0. 점유: `docs/ACTIVE_WORK.md` 커밋(제 줄만).

## 1. 고정본
- 기준: 공용 HEAD `ai-webtoon-studio` 트리 `9b0b037efb494f89843c3f20685657e67b05a07a` (미커밋 0 확인)
- 격리 사본 `D:\_tmp_webtoon_extfb` (`git -c core.autocrlf=false archive`, node_modules 연결)
- **후보 트리 `36bbd5085bac5ce97ab4e15902f4341a04747da1`** — 9파일, +234 −39
- 패치 `webtoon_external_fallback.patch` sha256 `133e26272da771bd38f74b739a408e2a16eec474fe9696bcf3e9ec6309993262`, 기준 트리에 `apply --cached`로 같은 트리 재현 확인

## 2. 바뀐 동작
| 경우 | 예전 | 지금 |
|---|---|---|
| 유료 Gemini 성공 | 그대로 | 그대로(외부 요청 0) |
| 유료 실패 + 회원이 켜지 않음(기본·옛 설정) | **묻지 않고** pollinations.ai로 컷 설명 앞 500자 전송 | 외부 요청 0, 컷 비움, 안전한 원인 알림 |
| 유료 실패 + 설정에서 켬 | (선택 칸 없음) | 지금처럼 대체, 원인 알림 |
| 그림 모델 「무료 대체 렌더러」 직접 선택 | 외부 전송(안내 문구) | 그대로(선택이 곧 동의, 도착처·전송 범위 안내 유지) |
| 실패 원인 문구 | 서버 응답 원문(`data.error`·예외 메시지 — 외부 원문이 섞일 수 있음) | 응답 상태로만 고른 고정 문구(원문·컷 설명·키 없음) |
| 일괄 제작 실패 | 콘솔에만 기록 | 실패 장 수·원인 알림 |

- 동의 판정 `allowsExternalFallback`: 저장값이 정확히 `true`일 때만 허용(없음·`"true"`·`1`·옛 설정 모두 꺼짐)
- 생성 진입점: 캐릭터 시트·표지·컷 3개 모두 `requestImageGeneration` → `runImageRoute` 한 곳을 지남. `src` 안의 외부 주소는 `imageGen.ts`의 `callExternal` 안 1곳뿐(설정 창 안내 문구 제외)

## 3. 파일
`src/lib/aiModels.ts`(판단 함수·안전 문구), `src/lib/imageGen.ts`(분기 교체), `src/lib/types.ts`·`src/lib/storage.ts`(설정 칸·기본 false), `src/components/SettingsModal.tsx`(선택 칸·저장), `src/components/WebtoonCanvasSection.tsx`(일괄 실패 알림), `src/components/GuideSection.tsx`(매뉴얼 문구), `tests/externalFallback.test.mjs`(새 10개), `tests/aiModels.test.mjs`(옛 코드 모양 기대값만 새 구조로).

## 4. 검수
- 시험 **46/46**(기존 36 + 새 10), `tsc --noEmit` 0
- 동작 시험(가짜 호출 횟수): 유료 성공 외부 0 · 유료 실패×상태 8종(0·400·401·403·429·500·502·504)+동의 없음 외부 0 · 예외(네트워크) 외부 0·원문 미노출 · 동의 있음 외부 1 · 직접 선택 유료 0/외부 1
- 변형 검증: 동의 검사 제거(`if (false) throw`) → 2 실패, 원복 → 10/10
- 화면(실제 브라우저) 확인은 하지 않음 — 독립 검수 몫

## 5. 남은 것
- 독립 검수(Master 지정) → 공용 반영 → 웹툰 미배포 3건(`7ab5acda7` 격리 화면 QA 멈춤)과 같은 묶음으로 다음 배포 때 버전 올림
- 배포 뒤: 기존 회원은 기본 꺼짐이 적용됨 — Gemini 실패 시 대체 그림 대신 빈 컷과 안내가 나옴(의도된 변화)
