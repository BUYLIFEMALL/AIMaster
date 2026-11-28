# MOV-ONESTOP-V162-OFFLINE-RENDER-RESULT — 원스톱 v1.62 음량 끔·켬 실렌더 측정 결과

- 담당: Claude-video `CC-MOVIE-01` (`term_04e0c718`) · 2026-11-28 · 주인님 「진행해」(Admin PC 대신 GT1 메인 PC에서 실행)
- 자료: `MOV-ONESTOP-V162-OFFLINE-RENDER-PACKET-CC-MOVIE-01`(커밋 `9fe1e2ec5`). 실행 전 `harness.html` SHA-256 `d1e61fea…3d79e` 고정값 일치.
- 브라우저: ego lite(Chrome 156) 실제 창, file 주소. 작업 공간 58 사용 뒤 닫음. 비용 0(합성 입력, 외부 호출 없음).

## 하네스 결과 JSON 요지

| 항목 | 끔 | 켬 |
|---|---|---|
| 바이트 | 1,725,307 | 1,725,307 |
| SHA-256 | `1f90213d…473c3` | `4d4d1c41…1f2e9` |
| 걸린 시간 | 4.5초 | 2.8초 |
| `report` | `null` | `measured`, lufs -14.00, samplePeak -12.57 dBFS, gain +7.43 dB, `reachedTarget: true`, `limitedBy: target` |
| `blockedRequests` | `[]` | (같은 실행) |

## ffprobe·ebur128 측정 (GT1 ffmpeg)

| 항목 | 끔 | 켬 |
|---|---|---|
| 영상 | H.264 1080×1920 30fps, 435프레임, 14.5초 | 같음 |
| 소리 | AAC 48kHz 2채널, 14.507초 | 같음 |
| 통합 음량 | -21.4 LUFS | **-14.0 LUFS** |
| 샘플 피크 | -19.9 dBFS | -12.5 dBFS |
| 전체 디코딩 오류 | 0 | 0 |

## 판정 (패킷 5절 기준)

| 기준 | 결과 |
|---|---|
| 외부 요청 0 | 통과 |
| 끔: report null, ≈ -20.7 ±1 | 통과(-21.4, 차이 0.7) |
| 켬: reachedTarget, -14 ±1, 피크 ≤ -1 dBFS | 통과(-14.0, -12.5 dBFS) |
| 켬 − 끔 ≈ report 배율 ±1 | 통과(7.4 LU vs +7.43 dB) |
| 같은 길이·해상도·프레임 수, 재생 가능 | 통과 |

참고: 예상 길이 13.75초보다 0.75초 긴 14.5초는 장면 전환·마무리 여백 때문으로 보이며 두 파일이 같다. 끔 측정이 입력 기준값보다 0.7 LU 낮은 것은 혼합·AAC 인코딩 차이로 보이며 허용 오차 안이다.

생성물(저장소 밖): `D:/onestop-v162-offline-qa/out/` — 두 MP4, `harness-log.txt`, `harness-done.png`.
