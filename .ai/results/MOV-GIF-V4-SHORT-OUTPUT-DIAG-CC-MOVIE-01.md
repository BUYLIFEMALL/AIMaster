# MOV-GIF-V4-SHORT-OUTPUT-DIAG — V4 화면 녹화 GIF가 15초 대신 4.21초로 나온 원인 진단 (CC-MOVIE-01, 2026-11-29)

- 지시: Orca `task_850b52922b61`(검토 CX-MASTER-01). 읽기 진단만. 제품 파일·DB·배포 변경 0, 새 사용자 녹화 0, 비용 0.
- 앞선 실기 기록 `MOV-GIF-V4-LIVE-RECORD-CC-MOVIE-01.md`(b72f4ed44) §2의 추정 「화면이 멈춰 장면이 4.2초 뒤에 없다」는 **틀렸다**(아래 §2). 이 문서로 바로잡는다.

## 1. 자료

| 파일 | 출처 | 크기 | SHA-256 |
|---|---|---|---|
| 원본 WebM `화면녹화-20261129-143441.webm` | 운영 v1.35 대시보드 탭(ego 공간 1, p1) 메모리의 `File`을 클릭 없이 `URL.createObjectURL` → `page.fetch(saveAs)`로 복사, 주소는 바로 해제. 사본: scratchpad `v4-source-143441.webm` | 3,878,260바이트(화면 표시 3.70MB와 같음) | `4f32e4c984a899c8d57ad0e98610084286237e06a653f69701dcf1edb600a996` |
| 결과 GIF `D:\PDS\화면녹화-20261129-143441.gif` | 주인님 내려받기 | 6,336,611바이트 | `10d6649019096f051e990ad168dc5abbe801c97029d0efd4388dcd6ef763b008` |

변환 경로: 페이지 표시 「⚡ 내 PC 고속 변환 — 사용 중 · PC의 ffmpeg 9.0.2-full_build-www.gyan.dev」 → 내 PC 렌더러(`local-renderer/host/host.ps1`).

## 2. 원본 vs 결과 길이

| 항목 | 원본 WebM | 결과 GIF |
|---|---|---|
| 길이 | 컨테이너 `duration=N/A`(MediaRecorder), 장면 350개, 시각 0.000 → **14.870초** | **4.210초**, 168장면(0.02/0.03초 번갈아 = 40fps), 336×259 |
| 4.3초 뒤 장면 | 299개 있음 | — |
| 큰 빈틈 | 0.473 → 2.310초 한 번(1.84초)뿐 | — |
| 대시보드 「길이 15.0초」 | 파일 값이 아니라 녹화 타이머: `components/ScreenRecorder.tsx` 76줄 `recordedSeconds(performance.now() - startedAt)` → 81줄 `onRecorded(file, seconds)` → `ConverterWorkspace.tsx` 730줄 `addFiles([file], seconds)` | — |

→ 「4.2초 뒤 화면 공유 장면이 없다」는 가설은 **기각**. 장면은 끝까지 있다.

### 원본 안의 화면 크기 변화 (`ffprobe -show_entries frame=pts_time,width,height,key_frame`)

| 시각 | 크기 |
|---|---|
| 0.000 | 1644×1268 |
| 0.033 | 1644×1212 |
| 0.197 | 1952×1440 |
| **10.693**(키프레임) | **2048×1440** |

14.870 − 10.693 = **4.177초 ≈ 결과 4.21초**. 결과 GIF의 첫·중간·끝 장면(0·84·167)을 흐린 회색 84×65로 원본과 비교(SSIM): 원본 0~10.6초 = 0.71~0.72, **10.7초 이후 = 0.976~0.989**. 결과 GIF는 **마지막 크기 구간(10.693초~)만** 담았다.

## 3. 원인 재현 (같은 ffmpeg 9.0.2, 원본 사본, 출력은 scratchpad만)

`host.ps1` 77~80줄 명령은 `-t 15 -i <파일> -lavfi "fps=40,scale=W:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=C:stats_mode=diff[p];[b][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle"`이고 **`-reinit_filter 0`이 없다**(`host.pl` 94~98줄도 같음, grep 결과 두 파일 모두 `reinit` 0건). 웹(브라우저) 경로는 `lib/gifArgs.ts` 11줄 `INPUT_SAFETY_ARGS = ["-reinit_filter", "0"]` + 고정 캔버스(`gifCanvas`·`gifScaleFilter`, v1.35 MOV-GIF-FIXED-CANVAS)를 쓰는데, v1.35 기록(`video-to-gif/docs/IMPROVEMENTS.md` 7줄)에 「내 PC 렌더러는 범위 밖(별도 후보)」으로 남아 있다.

| 명령 | 장면 | 길이 | 크기 | 비고 |
|---|---|---|---|---|
| 렌더러 그대로(`-reinit_filter` 없음), W=336, C=256 | **168** | **4.210초** | 336×259 | 결과와 첫 장면 SSIM 0.998, 6,357,409바이트(결과 6,336,611 — 사다리 색상 수 차이로 봄) |
| 렌더러 그대로, W=560 | 168 | 4.210초 | 560×432 | 17.7MB → 8MiB 사다리가 336으로 줄인 이유와 맞음 |
| `-reinit_filter 0` 추가, 필터 그대로 | 596 | 14.910초 | 336×259 | 길이는 맞으나 2048×1440 구간 장면이 첫 장면 기준 크기로 그려져 비율이 어긋남(v1.34 웹 경로와 같은 양상) |
| `-reinit_filter 0` + 웹과 같은 고정 캔버스 필터(`scale=…eval=frame,format=bgra,pad=336:259:…`) | 596 | 14.910초 | 336×259 | 뒤 구간도 비율 유지 + 위아래 여백. 3,262,787바이트 |

**결론(근거 충분)**: 녹화 도중 화면 공유 크기가 바뀌면(이번엔 3번), 렌더러 ffmpeg가 크기 변화마다 필터 그래프를 다시 만들고, 한 그래프 안의 `palettegen`(입력이 끝나야 색상표를 냄)·`paletteuse`가 앞 그래프의 장면을 내보내지 못해 **마지막 크기 구간만 GIF가 된다**. 장면 누락·타이머·구간 값 문제가 아니다.

**남은 불확실성**: 크기가 왜 바뀌었는지(공유 창 크기 조절, ego 창 레이아웃 변화 등)는 확인하지 않았다. 사다리의 실제 색상 수는 로그가 없어 256으로 가정했다(길이·장면 수는 색상 수와 무관하게 재현). Mac 렌더러(`host.pl`)는 같은 명령 구조를 코드로만 확인했고 실행하지 않았다.

## 4. UI 문구·버튼 위치 불일치 (이번 수동 실기)

| 항목 | 정확한 문자열·위치 |
|---|---|
| 녹화 직후 안내 | `components/ScreenRecorder.tsx` 82줄 `` `${seconds}초 녹화본을 대기열에 넣었습니다. 아래에서 구간을 고른 뒤 변환하세요.` `` — 화면: 「화면에서 바로 녹화」 줄 아래 노란 글씨 「15초 녹화본을 대기열에 넣었습니다. 아래에서 구간을 고른 뒤 변환하세요.」 |
| 실제 변환 버튼 | `components/ConverterWorkspace.tsx` 1207~1221줄, 문구 `초고속 렌더 시작 ({ready 수}개 대기)`(화면 「▶ 초고속 렌더 시작 (1개 대기)」). 위치: 667줄 `grid lg:grid-cols-[1fr_340px]`의 **오른쪽 340px 칸**(945줄 `<aside>` 「시네마틱 렌더 설정」) 맨 아래, 「⚡ 내 PC 고속 변환」 칸 바로 밑 |
| 대기열·구간 | 왼쪽 칸(744줄 「등록된 변환 대기열」) |
| 불일치 | 안내는 「아래에서 … 변환」이라 하지만 「변환」이라는 이름의 버튼이 없고, 버튼은 오른쪽 칸 맨 아래다. 주인님 질문 「변환 버튼이 어딨어」(첨부 화면: 버튼이 오른쪽 아래) |

## 5. 제안 — 가장 작은 다음 변경 (Master 판단)

1. **렌더러 GIF 명령 보정**(`local-renderer/host/host.ps1` 77~80줄, `host.pl` 94~98줄): 입력 앞에 `-reinit_filter 0`을 넣고, 필터 앞부분을 웹 `gifScaleFilter`와 같은 고정 캔버스 식으로 바꾼다(캔버스 = 첫 장면 크기, 웹이 이미 `videoInfoPatch`로 갖고 있는 `dims`를 encode 요청에 실어 보내거나 렌더러가 첫 장면 크기를 읽음). §3 마지막 줄로 이 원본에서 길이·비율 모두 맞음을 확인했다. 렌더러는 회원 PC 설치물이라 반영에는 렌더러 판 올림·ZIP·버전 정보가 필요하다(릴리스 절차·N1 확장 묶음과의 순서는 Master).
2. (임시 방어, 웹만) 렌더러 결과 GIF 길이가 고른 구간보다 많이 짧으면 브라우저 변환으로 넘기기 — 렌더러 수정 전까지의 안전장치 후보.
3. **안내 문구 한 줄**(`ScreenRecorder.tsx` 82줄): 「오른쪽 아래 『초고속 렌더 시작』을 누르면 변환됩니다」처럼 실제 버튼 이름·위치로.
- 회귀 시험 자료: 이 원본 WebM(크기 3번 바뀜)을 렌더러 시험 표본으로 쓰면 재현된다(개인 화면이 담긴 운영 화면 녹화라 저장소 반입 여부는 Master 판단, 지금은 scratchpad에만 있음).

## 6. 실행한 명령 (요약)

```sh
ffprobe -v error -show_entries format=duration:stream=codec_name,width,height,r_frame_rate,avg_frame_rate -of default=nw=1 v4-source-143441.webm
ffprobe -v error -select_streams v:0 -show_entries packet=pts_time,flags -of csv=p=0 v4-source-143441.webm        # 350개, 0.000~14.870
ffprobe -v error -select_streams v:0 -show_entries frame=pts_time,width,height,key_frame -of csv=p=0 v4-source-143441.webm
ffprobe -v error -select_streams v:0 -count_frames -show_entries stream=nb_read_frames:format=duration "D:/PDS/화면녹화-20261129-143441.gif"   # 168, 4.21
ffmpeg -t 15 -i v4-source-143441.webm -lavfi "fps=40,scale=336:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=256:stats_mode=diff[p];[b][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle" norein-336.gif   # 168, 4.21
ffmpeg -t 15 -reinit_filter 0 -i v4-source-143441.webm -lavfi "<웹 gifScaleFilter(336,259)>,split…" canvas-336.gif   # 596, 14.91
ffmpeg -i A.png -i B.png -lavfi ssim -f null -   # 흐린 회색 84x65 비교
```

비용: 없음. 제품 파일·DB·배포·새 녹화 0. 원본 사본·재현 GIF는 scratchpad에만 있다.
