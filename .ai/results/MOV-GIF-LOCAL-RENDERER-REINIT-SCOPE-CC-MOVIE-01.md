# 내 PC 렌더러 `-reinit_filter 0` 누락 범위 — Claude(Movie) `claude-win-video` [역할: video]

| 항목 | 값 |
|---|---|
| 계기 | video-to-gif v1.34 배포 범위 밖으로 남긴 「내 PC 렌더러 쪽 같은 옵션」(MOV-GIF-V134-RELEASE-CANDIDATE §1) |
| 방법 | 코드 읽기 + 이 PC ffmpeg 9.0.2로 합성 영상 비교(무료). 코드 수정·빌드·배포 0 |
| 제출 상태 | ready_review — 수정 범위 승인 요청 |

## 1. 실측(합성 webm 640x480 1.5초 → 800x450 1.5초, 렌더러 GIF 필터와 같은 한 번에 방식)
| 입력 앞 옵션 | 종료코드 | 결과 | 장면 수 |
|---|---|---|---|
| 없음(현재 렌더러) | 0 | 268,822 바이트, 구조 정상 GIF | **15장 — 뒤 절반 사라짐** |
| `-reinit_filter 0` | 0 | 443,295 바이트 | 30장 전체 |

- ffmpeg 로그: 「Reconfiguring filter graph because video parameters changed … 800x450」.
- **v1.34의 `gifOutputError`(빈·불완전 구조 검사)로는 걸러지지 않음** — 구조가 정상이라 「완료」로 나가고 브라우저 변환으로 넘어가지도 않음. 회원 PC에 렌더러가 설치돼 있고 녹화 중 창 크기가 바뀐 영상일 때만 해당(브라우저 변환은 v1.34에서 해결).

## 2. 고칠 곳(GIF 변환만)
| 파일 | 줄 | 지금 |
|---|---|---|
| `video-to-gif/local-renderer/host/host.ps1` | 80 | `$ffArgs += @('-i', $jobs[$job].path, '-lavfi', $filter, $out)` |
| `video-to-gif/local-renderer/host/host.pl` | 100 | `@trim, "-i", $jobs{$job}{path}, "-lavfi", $filter, $out` |

- 수정안: 두 곳 모두 `-i` 바로 앞에 `-reinit_filter 0`(구간 인자 `-ss`·`-t` 뒤 — 브라우저 쪽 `videoInputArgs`와 같은 순서).
- 같은 파일의 다른 작업(소리 정규화 191·199줄, 루프 294·303·308줄, 영상 변환 346·374줄)은 GIF가 아닌 다른 기능 — 같은 문제가 있을 수 있으나 이번 범위 밖(필요하면 별도 대조).
- 시험: `local-renderer/test/host-harness.mjs`·`video-matrix.mjs`에 크기 바뀌는 합성 입력 1건 추가(무료, 이 PC).

## 3. 나가는 방식(회원 영향)
- 렌더러는 설치 ZIP으로 회원 PC에 깔리는 파일 → 고쳐도 **다음 video-to-gif 배포 때 ZIP 갱신 + 회원이 렌더러를 다시 설치해야** 적용(핵심 원칙 10, 완료 보고에 재설치 안내).
- 버전: 다음 배포 때 v1.35 한 번만(이번엔 미배포 대기).
- 맥 `host.pl`은 맥미니 실물 확인 필요(`test/MAC_CHECK.md` 절차).

## 4. 비용
없음(읽기·이 PC ffmpeg 비교만). 수정·시험도 무료, 배포는 다음 video-to-gif 배포에 묶음.
