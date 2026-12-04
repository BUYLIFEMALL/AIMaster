# 플레이리스트 IMP-PLS-003 타임라인 .txt 내려받기 — 격리 후보 (CC-MUSIC-01, 2026-12-04)

- 배정: Codex-submaster `msg_cb09cdbad283`, Claude-master `msg_c3f70271af30`(가번 먼저, 격리 사본·단위 시험·tsc 0으로 제출, 배포는 다음 음악 배포 묶음).
- 대상: `playlist-channel-studio`(운영 v1.45). 시작 전 점유·미커밋 0 확인. 공유 작업 폴더·스테이징 수정 0.
- 0번 규칙 고지: `NOTICE` 있음(이번 변경과 무관, 그대로).

## 바뀐 동작
- 미디어 센터 「오디오 트랙 리스트」의 「타임라인 복사」 옆에 「파일로 저장」 버튼 추가. 같은 글(곡별 시작 시각·총 길이)을 `playlist-timeline-YYYYMMDD-HHMM.txt`로 회원 PC에 저장. 서버 전송 0.
- 복사와 저장이 같은 글을 쓰도록 `src/lib/playlist/timelineText.ts`(`buildTimelineText`·`formatTimelineTime`·`timelineFileName`)로 뺌. 복사 글 형식은 기존과 같고, 길이를 모르는 곡(NaN·음수)은 0초로 쳐서 「NaN:NaN」이 나오지 않게 함.

## 파일(4)
- 수정: `src/components/video/MediaCenter.tsx`(import 2줄, 복사 함수가 공용 함수 사용, 내려받기 함수·버튼), `package.json`(시험 목록에 새 시험 1개 추가만)
- 새 파일: `src/lib/playlist/timelineText.ts`, `tests/timeline-text.test.mjs`(4개)

## 검증
- 기준 트리 `HEAD:playlist-channel-studio` = `ccf65a2b0`. 격리 사본 `D:\PDS\_tmp\pls-txt`(`git -c core.autocrlf=false archive`, `node_modules`는 원본 연결).
- 수정 전 `npm test` 92/92, 수정 뒤 96/96(새 4), `npx tsc --noEmit` 종료 0.
- 패치 `D:\PDS\_tmp\pls-imp003-txt-download.patch`(156줄, sha256 `43df0822493d62f46e8741acae685e8ce5597c850d5ffc3a26b35cc207396af6`, `git apply -p1`) — 깨끗한 HEAD 사본에 --check·적용 종료 0, 적용 결과 4파일이 격리 사본과 바이트 동일.
- 실제 화면(버튼 눌러 파일 저장)은 배포 뒤 시험 계정으로 확인할 일(미확인).

## 남은 일
- 반영(공유 커밋)과 배포 순서는 총괄 판단. 배포는 다음 플레이리스트 배포 때 함께(버전은 그때 +0.01, Next.js 16.4.6 올리기 후보와 함께 검토).
- 격리 사본 `D:\PDS\_tmp\pls-txt`는 반영 뒤 정션을 먼저 떼고 삭제.

## 비용
- 0(빌드·유료 호출 없음).
