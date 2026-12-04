# 음악 6개 앱 Next.js 16.4.6 격리 후보 (CC-MUSIC-01, 2026-12-04)

- 배정: Claude-master `msg_06dfee66556e`(나번). 빌드·배포 없음, 앱별 격리 후보·패치·SHA256SUMS. 공유 작업 폴더 수정 0.
- 근거: 16.4.1~16.4.2는 중간 등급 보안 권고 7건, 16.4.5에서 해결(`lyric-video-studio/docs/IMPROVEMENTS.md` 79행, 12-03 재점검 `0a6402bf8`). Edge·use cache·원격 이미지 미사용이라 급하지 않음 → 각 앱 다음 배포 묶음에 넣는다.

## 결과(앱별 격리 사본 `D:\PDS\_tmp\next1646\<앱>`, `git -c core.autocrlf=false archive HEAD`)

| 앱 | 기준 트리 | 선언 → | lock·설치본 | tsc | 시험 | 패치 변경줄 |
|---|---|---|---|---|---|---|
| lyric-video-studio | 58b122577 | 16.4.1 → 16.4.6(정확 고정 유지) | 16.4.6 | 0 | 57/57 | 82 |
| ai-mastering-studio | f99306240 | ^16.4.2 → ^16.4.6 | 16.4.6 | 0 | 22/22 | 82 |
| playlist-channel-studio | ccf65a2b0 | ^16.4.2 → ^16.4.6 | 16.4.6 | 0 | 92/92 | 86 |
| music-player | 2f6e4f7e5 | ^16.4.2 → ^16.4.6 | 16.4.6 | 0 | 21/21 | 82 |
| vinyl-lp-studio | 79a17dffd | ^16.4.2 → ^16.4.6 | 16.4.6 | 0 | 시험 없음 | 82 |
| ai-audio-analyzer | 1cf27883d | ^16.4.2 → ^16.4.6 | 16.4.6 | 0 | 시험 없음 | 82 |

- 패치: `D:\PDS\_tmp\next1646\patches\<앱>-next-16.4.6.patch`(package.json·package-lock.json 두 파일, `git apply -p1`), 지문 `D:\PDS\_tmp\next1646\patches\SHA256SUMS`(`sha256sum -c` 6/6 OK).
- 적용 검증: 깨끗한 HEAD 사본에 6개 모두 --check·적용 종료 0, 결과가 격리 사본과 바이트 동일.
- 1차 시도에서 바로잡은 것: (1) 「^16.4.6」 선언만 바꿔 `npm install` 하면 16.5.0이 설치됨 → `npm install next@16.4.6`으로 lock을 16.4.6에 고정(16.5.0 결과 폐기). (2) 가사 영상 `remixVariantView` 사본 비교 시험이 `../../music/lib/remixLyrics.ts`·`remixLyricsColumns.ts`를 읽어 격리 폴더에서 실패 → 두 기준 파일을 격리 폴더 옆에 두고 57/57(제품 문제 아님).
- 남은 일: 반영(공유 커밋)·배포는 총괄 판단, 각 앱 다음 배포 때 함께. 배포 전 그 앱에서 `npm ci`·빌드 확인 필요. 격리 사본은 반영 뒤 삭제(정션 없음).

## 비용
- 0(npm 내려받기만, 빌드·배포·유료 호출 없음).
