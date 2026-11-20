# video-to-gif 브라우저 GIF 고정 출력 캔버스(C) — Claude(Movie) `claude-win-video` [역할: video]

| 항목 | 값 |
|---|---|
| 배정 | Master msg_bd539c64c05c — C 브라우저 수정만 로컬 구현. 렌더러·버전·ZIP·빌드·배포 범위 밖. 검수 CX-QA-01 |
| 고정 SHA | **`389a12a07`** (`video-to-gif/lib/gifArgs.ts`·`lib/gifArgs.test.ts`·`components/ConverterWorkspace.tsx`) |
| 상태 | ready_review, 미배포 대기(다음 video-to-gif 배포 v1.35 후보) |

## 1. 바뀐 것
- `lib/gifArgs.ts`
  - `gifCanvas(outWidth, {width,height})`: 첫 장면 정수 크기로 캔버스 H = `floor((W×h0 + floor(w0/2)) / w0)`(ffmpeg `-1`의 av_rescale 반올림과 같음). 크기 없음·0·음수·소수·NaN·가로 0이면 `null`.
  - `gifScaleFilter(fps, W, canvas)`: `null`이면 기존 `fps=F,scale=W:-1:flags=lanczos` 그대로. 캔버스가 있으면 장면마다(`eval=frame`) 「가로 W에 맞춘 높이 round(W×ih/iw)가 H 안이면 (W, 그 높이), 아니면 (round(H×iw/ih), H)」 → `format=bgra` → `pad=W:H:(ow-iw)/2:(oh-ih)/2:eval=frame`.
- `components/ConverterWorkspace.tsx`: `readVideoInfo`가 `videoWidth`·`videoHeight`(정수)를 `dims`로 저장, `filterBase = (w) => gifScaleFilter(stepFps, w, gifCanvas(w, job.dims))` — 색상표(palettegen)·GIF(paletteuse)·한 번에(split) 세 경로가 같은 필터. `-reinit_filter 0`(v1.34)은 그대로.

## 2. 설계 중 고친 것(기존과 바이트 동일을 위해)
| 시도 | 문제 | 조치 |
|---|---|---|
| `force_original_aspect_ratio=decrease` | 홀수 축소에서 가로 1픽셀 줄어듦(541→540) | 식으로 직접 계산 |
| scale 뒤 바로 pad | yuv420p로 줄인 뒤 다시 색 변환 → 홀수 크기 결과 달라짐 | `format=bgra`(기존처럼 한 번에) |
| `setsar=1` | 그림은 같은데 GIF 머리글 화소 비율 63:64 → 1:1 | 넣지 않음 |

## 3. 검사(같은 WASM, 고정 SHA 기준)
- `npx tsc --noEmit` 0, `node --test lib/gifArgs.test.ts` 12/12(새 4: 캔버스 반올림·이상 값·필터 문자열·화면 연결), `node --test lib/*.test.ts` 53/53.
- 격리 시험: 운영과 같은 `@ffmpeg/core@0.12.6` UMD(js sha256 `a34873964b0f…`, wasm `2390efa7fb66…`)를 Node에서 실행, 경우마다 **5회 × 한 번에·두 단계**. 정답 장면 = PC ffmpeg 9.0.2가 필터 재구성을 허용해 같은 캔버스로 만든 그림(구간은 크기를 맞춘 뒤 자름), 장면마다 PSNR. 도구 `.ai/results/MOV-GIF-FIXED-CANVAS-wasm-check.mjs`, 원자료 `…-wasm-check-result.tsv`.

| 경우(장면 크기) | 출력 가로 → 캔버스 | 실패 | 장면(정답) | 최소 PSNR(처음/끝) |
|---|---|---|---|---|
| 실제 녹화 1572x1262→1572x1204→1880x1440 | 786→786x631, 480→480x385 | 0/10, 0/10 | 30(30) | 41.5(43.3/41.5), 40.0 |
| 넓어짐 640x480→800x450 | 480→480x360, 333→333x250 | 0 | 30(30) | 39.8, 38.6 |
| 좁아짐 800x450→640x480 | 480→480x270 | 0 | 30(30) | 39.8 |
| 가로→세로 1280x720→720x1280 | 480→480x270 | 0 | 20(20) | 40.9(40.9/43.5) |
| 홀수 721x403→853x481 | 541→541x302, 360→360x201 | 0 | 20(20) | 38.2, 31.1 |
| 구간 -ss 0.5 -t 2(넓어짐) | 480→480x360 | 0 | 20(20) | 41.0(41.8/41.0) |
| 고정 1920x1080 | 960·480·641 | 0 | 20(20) | **기존(v1.34 필터)과 바이트 동일** 6/6 |
| 고정 홀수 721x403 | 721·541·360·359 | 0 | 20(20) | **바이트 동일** 8/8 |
| 고정 세로 405x721 | 405·303 | 0 | 20(20) | **바이트 동일** 4/4 |

- 비교 기준: 같은 입력에서 v1.34 필터는 크기 바뀐 장면 아래쪽이 엉뚱한 값(직전 문서 `44c4439b0` 그림 비교). 새 필터는 처음·끝 장면 모두 정답과 31~44dB(31dB는 360폭 축소 자체의 화질, 고정 크기 기존 결과도 같은 값).
- 이상 값: `gifCanvas` → 크기 없음·0·음수·소수·NaN·가로 0은 `null`(기존 필터), 가로 1·극단 비율은 세로 최소 1, 2:1에서 481 → 241(반올림 0.5 올림).
- 성능(WASM 5회 평균): 고정 크기에서 새 대 기존 — 960폭 2296/2036ms·4067/3312ms, 480폭 1700/1669·2704/2906, 641폭 1988/2301·3827/3695, 그 밖 ±100ms 안. 실행마다 흔들림이 커서(같은 조건 두 단계 2.7~4.0초) 의미 있는 차이는 보이지 않음.
- 비율: 크기 바뀐 장면은 비율 유지 + 가운데 검은 여백(늘리거나 자르지 않음). 고정 크기 영상은 여백 0.

## 4. 미실행·한계
- 실제 브라우저 화면(ego)·실제 사용자 녹화·상세페이지 보내기·맥 실물: 미실행(배포 전, 로컬만).
- 캔버스 기준은 `<video>`의 `videoWidth`·`videoHeight`(회전 반영 표시 크기). 화소 비율이 정사각형이 아닌 영상(드묾)은 ffmpeg `-1`과 캔버스 높이가 달라 위아래 여백이 생길 수 있음 — 이번 합성에는 없음.
- 브라우저가 크기를 못 읽으면(`dims` 없음) 기존 v1.34 필터 그대로(크기 변경 시 깨짐 위험 남음).
- 내 PC 렌더러(`local-renderer`)는 범위 밖 — 크기 변경 영상은 지금도 앞 절반만 나옴(별도 후보).

## 5. 비용
없음(이 PC만). 빌드·배포·AI 0.

## 6. 보완(2026-11-20, Master msg_1c265c0e465d · 맥 검수 msg_ff54c6481473) — **새 고정 SHA `b4ba68bc5`**
- 지적: 영상 정보 저장 조건이 「길이·썸네일이 둘 다 없으면 버림」이라, 길이를 모르고 장면도 못 그린 녹화본은 첫 장면 크기(`dims`)까지 잃고 기존(가변) 필터로 변환됨.
- 수정(최소): `lib/gifArgs.ts` `videoInfoPatch(info, knownDuration)` — 유효한 정수 크기만 있어도 저장, 길이·썸네일이 있는 경우 값 모양은 예전과 같음, 아무것도 없거나 크기가 이상하면 예전처럼 저장 안 함/크기 없이. 화면은 `const patch = videoInfoPatch(info, knownDuration); if (!patch) return; … { ...j, ...patch }`.
- 회귀 시험: 길이·썸네일 없는 녹화본 → 크기 저장 → 고정 캔버스 필터(기존 필터와 다름), 보통 경우 값 동일, 녹화 화면 길이 사용, 이상 크기 처리, 예전 조건 문자열이 남지 않음. `gifArgs` 13/13, lib 54/54, tsc 0.
- WASM 검증 스크립트 보완(`.ai/results/MOV-GIF-FIXED-CANVAS-wasm-check.mjs`): 조합마다 실패·장면 수(정답과)·크기(캔버스와)·최소 PSNR(30 이상)·고정 크기 바이트 동일·이상값을 판정해 **하나라도 어긋나면 종료코드 1**. 대조 실행 `CHECK_LEGACY=1`(새 필터 자리에 v1.34 필터).
  - 대조(v1.34 필터, 1회): **종료코드 1**, 실패 18건 — 크기 변경 장면 PSNR 5~16dB(깨짐), 좁아짐·가로→세로·홀수 일부는 **결과 자체가 안 나옴**(운영 v1.34에서 「오류」로 보일 경우 — 새로 확인). 고정 크기는 대조에서도 통과. 원자료 `…-wasm-check-legacy-control.txt`.
  - 본 실행(새 필터, 5회 × 한 번에·두 단계): **종료코드 0**, 36개 조합 통과. 원자료 `…-wasm-check-result-r2.txt`. 기존 원자료 `…-wasm-check-result.tsv`(1차)는 그대로 둠.
- 범위: 브라우저 로컬 후보만. 버전·렌더러·ZIP·빌드·배포 0, 비용 0.
