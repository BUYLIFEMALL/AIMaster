# Threads v1.43 후보 맥 독립 검수 (CC-QA-MAC-01, Claude-mactest)

- 2026-12-10 KST · MacMini · Node v24.18.0 · 배정 Master `msg_b0e745a2d7cb` · 대상 `.ai/results/THREADS-V143-CAND-20261210-CC-SNS-01/`(Claude-sns).
- 격리: `git archive afa3bdc92 threads`를 저장소 밖에 풀어 기준/후보 두 벌. 후보 트리는 임시 인덱스(`GIT_INDEX_FILE`)로만 계산, 공용 인덱스 22,548개 그대로. 호출·게시·배포·DB·공용 파일 0.

## 판정: PASS (참고 1건)

| 항목 | 결과 |
|---|---|
| 패치 지문 | `1fb7fe4b415f9cdd4e72c27c72fdc768e43ce0fb01c6695b139d031378aac542` 일치 |
| 기준 트리 | `afa3bdc92:threads` = `8260b81807b0` 일치 |
| 적용·후보 트리 | 임시 인덱스에 적용 → `threads` 트리 `63d3f89662ea` = 배정 값 일치 |
| 범위·버전 | 3경로(`AGENTS.md` 문서 +11, `settings/page.tsx`, `version.ts`), `APP_VERSION` v1.43 |
| 타입 검사 | `tsc --noEmit` 기준 0 / 후보 0 |
| 시험 6파일(옵션 없음, jsdom 지정) | 기준 50/50 = 후보 50/50, 시험별 결과 동일 |

## Pexels 숨김 확인
- 바뀐 곳은 설정 화면뿐: 안내 문장의 「Pexels 키 받기」 링크를 주석 처리, 키 입력 줄과 「키 확인」 버튼 목록에서 `pexels` 제외(`["pixabay"]`만). 렌더 문장은 「무료 발급: Pixabay 키 받기. 다른 프로그램…」으로 자연스럽게 이어짐.
- **기존 키 사용 경로 보존**: `src/app/api/photos/route.ts`, `src/lib/photoSearch.ts`(공급자 `pixabay | pexels`, Pexels 검색 주소·머리글 유지), `src/lib/apiKeys.ts`, `src/lib/actions/settings.ts`, `src/components/posts/FreePhotoPicker.tsx` — 기준과 파일이 완전히 같음. 이미 `user_api_keys`에 Pexels 키가 있는 회원은 사진 검색에서 그대로 씀.

## 참고(결함 아님, 판단 요청)
- 「신규 등록만」 숨긴 것이 아니라 Pexels 줄 전체를 숨겨서, **이미 키가 있는 회원도 이 화면에서 그 키의 「등록됨」 표시·삭제·바꾸기·「키 확인」 버튼을 볼 수 없음**. 키 사용은 유지되므로 동작 문제는 없고, 관리가 필요하면 메인 사이트 API 키 화면 등 다른 곳에서 해야 함. 의도(주인님 12-06 「Pexels 키 칸 숨김」)와 맞는지 담당 확인 권장. 기존 키 보유 회원에게만 줄을 보이게 하려면 `keyMap.has("pexels")`일 때만 Pexels 줄을 그리는 방식이 가능.

## Mac 환경
- Threads는 `tsx` 없이 Node 기본 실행. Node 24.18에서도 6파일 50/50(Windows Node 26과 같은 결과).
- 화면 시험 jsdom: `AIMASTER_JSDOM_PATH=/Volumes/gt1_mega/AIMaster/ai-work-workspace/node_modules/jsdom`(30.1.3).
