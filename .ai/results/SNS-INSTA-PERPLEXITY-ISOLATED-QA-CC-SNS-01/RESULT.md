# INSTA 포스팅 자동화 — Perplexity 20경로 격리 고정·모의 검수 (CC-SNS-01, 2026-11-28)

배정: Codex-master SNS-INSTA-PERPLEXITY-ISOLATED-QA(msg_be87cf251abf). 기존 INSTA 고정 후보가 없어 새로 고정. 다른 프로그램·공용 파일 수정, 새 설치, 빌드, 실제 API, 운영, 배포 0. 독립 검수는 Master 지정.

## 1. 고정본
- 운영 기준 `54f153c13`(앱 트리 `1054da7f8a7430d585d9b920922d4a031862349c`, 운영 배포 `dpl_E8PdYZwGYpwexCc2omnGLQEpBx2T` 250/250 일치)
- + 공유 HEAD 블롭 그대로 20경로(`files.txt`) → **앱 트리 `bfdea444d8f1243440b3df7f2256157ee2fb9abc`**
- 패치 `insta_perplexity_candidate.patch` sha256 `91d97a2d9c2e25370df99038734dd60ddd5d3d7c830113de1114ee7f55b244a3`(20파일, +1880 −141), `54f153c13`에 apply --cached로 같은 트리 재현
- 새 파일·코드 수정 0(이번엔 시험 추가도 없음 — 아래 4절 이유), `version.ts` v1.75 그대로

## 2. 시험
| 묶음 | 결과 |
|---|---|
| `tsc --noEmit` | 0 |
| Perplexity 시험 2파일(jsdom 연결: `AIMASTER_JSDOM_PATH`=ai-work-workspace 설치본 읽기) | **19/19**(jsdom 없으면 화면 1 건너뜀) |
| `npm run test:cardnews`(tsx 로더) | 85/85 |
| `npm run test:import` · `test:work-inbox` · `test:own-meta` | 2/2 · 4/4 · ok |
| 참고: `node --test tests/` 맨 실행 | 카드뉴스 4파일이 확장자 없는 import로 실패 — 공유 HEAD도 같음, 프로그램 스크립트(tsx)로는 통과. 이번 변경과 무관(해당 시험 파일 기준과 동일) |

## 3. 회원별 모델·권한 실패 모의(기존 시험)
수동 수집: 화면 회원 없음·다른 회원·잘못된 설정이면 키·업체·저장 전에 거절 · 검색 모드는 Search API 1회, 선택 모델은 Sonar로 되돌아가지 않음 · 모델 목록 GET은 앱 권한과 화면 회원을 키 조회 전에 확인, 비공개 응답 · 화면: 새 계정 이벤트가 이기고 이전 회원 초안 삭제, 스냅숏은 없는/오래된/권한 없는 회원을 비공개 읽기 전에 거절, 계정 전환 시 진행 중 스냅숏 취소·늦은 이전 회원 자료 폐기, 서버 회원 불일치면 이전 후보 숨김, 모델 목록은 클릭할 때만 조회.

## 4. 변형 검증
| 변형 | 실패 수 |
|---|---|
| 공용 분류 403→401 | 1(INSTA 기존 시험이 잡음 → Threads와 달리 시험 추가 불필요) |
| 모델 목록 화면 회원 확인 제거 | 1 |
| 모델 목록 앱 권한 확인 제거 | 1 |
복원 후 파일이 후보 블롭과 같음.

## 5. 변경 없는 보호 범위
- 서버 작업 4개(`collectFromHttp`·`Rss`·`Perplexity`·`deleteCandidate`) 모두 `requireProgramAccess()`로 시작, actions 보호 줄 12=12. 대시보드 레이아웃 `requireProgramAccess`+동적 2줄 그대로. settings 2=2·guide 1=1.
- `candidates/page.tsx`의 `user_id` 조건 3줄 삭제 → **새 `GET /api/candidates/snapshot`으로 이동**: 로그인 확인 → 화면 회원 확인 → `checkProgramAccessApi`(새로 추가, 운영본 화면은 `requireUser`만) → 세션 회원과 권한 회원 일치 → `insta_candidates`·`newsblur_accounts`를 `user_id`로 읽음, `private, no-store`.
- NewsBlur 비밀번호: 운영본도 서버에서 `username, password`를 읽어 로그인했고, 후보도 서버 안에서만 로그인에 쓰며 응답(`newsblur`)에는 아이디·피드·오류만 담음(비밀번호 비노출). 오류 문구는 업체 원문 대신 고정 문장으로 바뀜.
- 안내 화면 2개(`guide`·`cardnews/guide`)는 문구 변경만(불러오기·주소·동작 변화 없음).

## 6. 남의 미커밋
공유 `insta_auto_poster/AGENTS.md` +5줄(`next dev` 자동 삽입 블록) 그대로, 고정본·패치에 포함 안 됨.

## 증거
`files.txt`(20경로·블롭), 패치, `logs/`(tsc·tests-nojsdom·tests-jsdom·perplexity-tests·npm-test:*·mut-*·cardnews-shared-head). 공유 폴더 변경 0, 정션 해제.
