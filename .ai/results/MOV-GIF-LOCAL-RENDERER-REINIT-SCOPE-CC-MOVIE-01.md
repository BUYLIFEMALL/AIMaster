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

## 5. 승인 범위 실행 결과(2026-11-20, Master msg_a31ecf35fa2f) — **후보 제출 보류, 코드 되돌림**
렌더러 두 줄에 `-reinit_filter 0`을 넣고 `test/host-harness.mjs`로 실제 렌더러(윈도우 `host.ps1`, 맥 `host.pl`을 이 PC perl로 1차)를 돌렸다.

| 경우 | 수정 전(ps1) | 수정 후 ps1 | 수정 후 pl(이 PC 1차) |
|---|---|---|---|
| 크기 바뀌는 합성 webm(640x480→800x450, 3초) | 15장 | 30장 | 30장 |
| 고정 크기 `samples/silent.mp4` | 50장 | 50장, 바이트 동일 | 50장 |
| 크기 변경 + 구간(start 0.5, duration 2) | 15장 | **ffmpeg 비정상 종료(-1073741819) 1회**, 재시도 2회 정상 | 20장 |

- 원인 확인(이 PC ffmpeg 9.0.2 직접, 각 10회):

| 조건 | 비정상 종료 |
|---|---|
| 크기 변경 + 구간, 옵션 없음 | 0/10(대신 뒷부분 유실) |
| 크기 변경 + 구간 + `-reinit_filter 0` | **2/10**(Segmentation fault) |
| 크기 변경, 구간 없음 + `-reinit_filter 0` | **2/10** |
| 고정 크기 + `-reinit_filter 0` | 0/10 |
| 크기 변경 + 옵션 + `scale=480:270:eval=frame`(장면마다 같은 출력 크기) | 0/10, 30장 |
| 크기 변경 + 옵션 + `scale=480:-2:eval=frame`(비율 유지 → 출력 크기가 장면마다 다름) | 1/10 |

- 해석: 필터를 다시 만들지 않으면 크기가 다른 장면이 그대로 `palettegen`/`paletteuse`로 들어가 가끔 메모리 오류가 난다. 출력 크기를 장면마다 고정하면 사라진다.
- 그래서 **승인된 「옵션 한 줄」만으로는 회원 영향 위험(가끔 실패)이 새로 생김** → 커밋하지 않고 되돌림(`git status` 0). 렌더러 실패는 화면에서 브라우저 변환으로 넘어가지만, 브라우저(wasm)도 v1.34부터 같은 옵션을 씀.
- **v1.34 운영(브라우저 wasm)에도 같은 위험이 있는지 미확인** — 운영 합성 시험은 1회 통과뿐. wasm에서 실패하면 v1.34의 단계별 종료코드 검사로 「오류」로 표시(조용한 0KB 아님)되지만 회원은 실패를 봄.
- 제안: (가) 운영 화면에서 같은 합성 webm을 10회 반복 변환해 wasm 실패율 확인(무료, ego, 시험 계정) (나) 근본 수정 = 첫 장면 크기로 출력 가로·세로를 정하고 `scale=W:H:force_original_aspect_ratio=decrease:eval=frame,pad=W:H:(ow-iw)/2:(oh-ih)/2` 식으로 장면마다 같은 크기로 맞춤(브라우저·렌더러 공통, 범위 승인 필요).
- 비용: 없음(이 PC ffmpeg·perl만). 실제 윈도우 렌더러 설치본·맥 실물: 미실행.
