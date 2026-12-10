# 가사영상 v1.20 /export React #418 재검수 — PASS

- 담당: Claude-mactest (CC-QA-MAC-01), 2026-12-10, 맥미니 ego lite, 시험 계정 기존 세션
- 대상 배포: `dpl_12NFrqbA75VkbpKDmrKbVdZuTdAL` (9461a2cfd·5f2663dde), https://lyric-video-studio.buylife.xyz
- 유료 생성·업로드·내보내기 실행 없음

## 결과
| 화면 | 표시 버전 | console.error·error·rejection |
|---|---|---|
| /source | v1.20 | 0 |
| /sync | v1.20 | 0 |
| /design | v1.20 | 0 |
| /export | v1.20 | 0 |
| /export 캐시 끔 3회 | v1.20 | 0 / 0 / 0 |

- 이전(배포 전) 첫 방문 #418 1회 → 이번 총 4+3회 0회. 기기 정보 읽기를 `useEffect`로 옮긴 수정이 실화면에서 유효.
- 참고: 첫 실행은 스크린샷 경로 오류로 결과를 출력하지 못했고, 위 표는 두 번째 실행부터의 기록.
- 화면: `export.png` (만들기 전 확인 — 음악·가사 없음 경고는 정상 안내, MP4 만들기 비활성 정상)

## 남은 것
- ai-mastering-studio 배지 `{APP_VERSION}`(88448bf1e)은 이번 빌드 범위 밖, 다음 마스터링 배포 때 확인.
