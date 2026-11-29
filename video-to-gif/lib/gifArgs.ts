// 2026-11-20 영상 담당(MOV-GIF-V4-EMPTY-OUTPUT): 브라우저 GIF 변환의 ffmpeg 입력 인자와 결과 검사(화면과 무관한 순수 함수).
//
// 문제: 「🖥 화면에서 바로 녹화」 녹화본은 녹화 도중 공유한 창·탭 크기가 바뀌면 프레임 크기가 중간에 달라진다
//   (실측 1572x1262 → 1572x1204 → 1880x1440). ffmpeg는 크기가 바뀔 때마다 필터를 다시 구성하는데,
//   색상표 적용(paletteuse, 입력 2개) 단계에서 「Internal bug」로 멈춰 output.gif가 0바이트로 남았다.
//   앱은 그 0바이트를 「완료 (0 KB)」로 보여 주고 다운로드·상세페이지 보내기까지 열었다.
// 해결: 입력 앞에 -reinit_filter 0(크기가 바뀌어도 필터를 다시 구성하지 않음 — scale이 매 장면을 같은 크기로 맞춤),
//   그리고 결과가 비었거나 GIF가 아니면 오류로 처리(완료·다운로드·보내기 노출 금지).

/** 입력 크기가 중간에 바뀌어도 필터를 다시 구성하지 않게 하는 입력 옵션 */
export const INPUT_SAFETY_ARGS = ["-reinit_filter", "0"] as const;

/** 구간 인자(-ss/-t) + 안전 옵션 + 입력 파일. 영상 입력 앞에만 붙인다(색상표 png 입력에는 붙이지 않음). */
export function videoInputArgs(trimArgs: readonly string[], inputName: string): string[] {
  return [...trimArgs, ...INPUT_SAFETY_ARGS, "-i", inputName];
}

export const EMPTY_OUTPUT_MESSAGE =
  "GIF를 만들지 못했습니다(결과가 비어 있음). 녹화 중 창 크기가 바뀌었거나 영상을 해석하지 못했을 수 있습니다. ↺(재시도)를 누르거나 다른 영상으로 시도해 주세요.";

/**
 * A2(맥미니 P2): GIF 최소 구조 검사 — 머리글만 보지 않고 파일 끝까지 블록을 따라가며 확인한다.
 * 머리글(GIF87a/GIF89a) → 화면 서술자 7바이트 → (전역 색표) → 확장(0x21)·이미지(0x2C) 블록 → 끝 표시(0x3B).
 * 이미지는 서술자 9바이트 → (지역 색표) → LZW 최소 코드 크기 1바이트 → 데이터 묶음(길이 n + n바이트, 길이 0으로 끝).
 * 반환: 문제가 없으면 { ok: true, images }, 있으면 { ok: false, reason }.
 */
export function inspectGif(bytes: Uint8Array | null | undefined): { ok: true; images: number } | { ok: false; reason: string } {
  if (!bytes || bytes.byteLength === 0) return { ok: false, reason: "empty" };
  if (bytes.byteLength < 13) return { ok: false, reason: "truncated-header" };
  const head = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5]);
  if (head !== "GIF87a" && head !== "GIF89a") return { ok: false, reason: "not-gif" };
  let p = 13;
  const packed = bytes[10];
  if (packed & 0x80) p += 3 * (1 << ((packed & 0x07) + 1));
  // 길이 0으로 끝나는 데이터 묶음을 건너뛴다. 끝을 못 찾으면 -1
  const skipSubBlocks = (q: number): { at: number; dataBytes: number } | null => {
    let total = 0;
    while (q < bytes.byteLength) {
      const n = bytes[q];
      q += 1;
      if (n === 0) return { at: q, dataBytes: total };
      q += n;
      total += n;
    }
    return null;
  };
  let images = 0;
  while (p < bytes.byteLength) {
    const tag = bytes[p];
    if (tag === 0x3b) return images > 0 ? { ok: true, images } : { ok: false, reason: "no-image" };
    if (tag === 0x21) {
      if (p + 2 > bytes.byteLength) return { ok: false, reason: "truncated-extension" };
      const r = skipSubBlocks(p + 2);
      if (!r) return { ok: false, reason: "truncated-extension" };
      p = r.at;
      continue;
    }
    if (tag === 0x2c) {
      if (p + 10 > bytes.byteLength) return { ok: false, reason: "truncated-image" };
      const lp = bytes[p + 9];
      p += 10;
      if (lp & 0x80) p += 3 * (1 << ((lp & 0x07) + 1));
      if (p + 1 > bytes.byteLength) return { ok: false, reason: "truncated-image" };
      p += 1; // LZW 최소 코드 크기
      const r = skipSubBlocks(p);
      if (!r) return { ok: false, reason: "truncated-image" };
      if (r.dataBytes === 0) return { ok: false, reason: "empty-image-data" };
      p = r.at;
      images += 1;
      continue;
    }
    return { ok: false, reason: "bad-block" };
  }
  return { ok: false, reason: "no-trailer" };
}

/** GIF 결과 검사: 최소 구조(이미지 1장 이상 + 끝 표시)를 못 갖추면 오류 문구, 정상이면 null */
export function gifOutputError(bytes: Uint8Array | null | undefined): string | null {
  return inspectGif(bytes).ok ? null : EMPTY_OUTPUT_MESSAGE;
}

/** A2: ffmpeg 단계 종료코드 — 0이 아니면 단계 이름을 담은 오류 문구, 0이면 null */
export function stepExitError(code: number | null | undefined, step: "palettegen" | "paletteuse"): string | null {
  if (code === 0) return null;
  const name = step === "palettegen" ? "색상표 만들기" : "GIF 만들기";
  return `GIF 변환 중 「${name}」 단계가 실패했습니다(종료코드 ${code ?? "없음"}). ↺(재시도)를 누르거나 다른 영상으로 시도해 주세요.`;
}

/** A2: 시도 전·실패 뒤 정리할 엔진 안 임시 파일 */
export const SCRATCH_FILES = ["output.gif", "palette.png"] as const;

// ── 2026-11-20 MOV-GIF-FIXED-CANVAS: 고정 출력 캔버스 ─────────────────────────────────────
// 문제: -reinit_filter 0만으로는 크기가 바뀐 뒤 장면이 예전 크기로 읽혀 아래쪽이 엉뚱한 값으로 깨졌다
//   (운영과 같은 @ffmpeg/core 0.12.6에서 재현, PC ffmpeg 9.0.2는 가끔 비정상 종료 — .ai/results/MOV-GIF-FIXED-OUTPUT-DESIGN-CC-MOVIE-01.md).
// 해결: 첫 장면 크기로 출력 캔버스(가로 W·세로 H)를 정하고, 장면마다(eval=frame) 비율을 지켜 줄인 뒤 남는 곳을 검은 여백으로 채운다.
//   크기가 바뀌지 않는 영상은 기존 scale=W:-1과 같은 크기가 나와 결과가 그대로다(H는 ffmpeg의 -1과 같은 반올림).

/** 원본 첫 장면 크기 → 출력 캔버스. 값이 이상하면 null(기존 필터로 되돌림). H = ffmpeg av_rescale와 같은 반올림(반올림 0.5 올림). */
export function gifCanvas(outWidth: number, source: { width?: number; height?: number } | undefined): { width: number; height: number } | null {
  const w = Math.floor(outWidth);
  const sw = source?.width, sh = source?.height;
  if (!Number.isSafeInteger(w) || w < 1) return null;
  if (!Number.isSafeInteger(sw) || !Number.isSafeInteger(sh) || sw! < 1 || sh! < 1) return null;
  const height = Math.max(1, Math.floor((w * sh! + Math.floor(sw! / 2)) / sw!));
  return { width: w, height };
}

/**
 * 색상표·GIF·한 번에 방식이 함께 쓰는 앞부분 필터. 캔버스가 없으면 기존 필터.
 * 장면마다: 가로를 W로 맞춘 높이 round(W×ih/iw)가 H 안에 들어가면 (W, 그 높이), 아니면 (round(H×iw/ih), H).
 * force_original_aspect_ratio=decrease는 홀수 크기에서 가로를 1픽셀 줄여(541→540) 크기가 안 바뀌는 영상도 결과가 달라졌다 → 식으로 직접 계산.
 * 비율이 첫 장면과 같은 장면은 기존 scale=W:-1과 같은 크기가 되고 여백 0.
 * setsar=1은 넣지 않는다: 그림은 같아도 GIF 머리글 화소 비율(예: 63:64)이 1:1로 바뀌어 기존 결과와 달라졌다.
 * format=bgra: 기존처럼 크기 조정과 색 변환을 한 번에(색상표 필터가 받는 형식). 빼면 yuv420p로 줄였다가 다시 바꿔 홀수 크기에서 결과가 달라졌다.
 */
export function gifScaleFilter(fps: number, outWidth: number, canvas: { width: number; height: number } | null): string {
  if (!canvas) return `fps=${fps},scale=${outWidth}:-1:flags=lanczos`;
  const { width: W, height: H } = canvas;
  const fitH = `round(${W}*ih/iw)`;
  const byWidth = `lte(${fitH}\\,${H})`;
  return (
    `fps=${fps},` +
    `scale=w='if(${byWidth}\\,${W}\\,round(${H}*iw/ih))':h='if(${byWidth}\\,${fitH}\\,${H})':flags=lanczos:eval=frame,format=bgra,` +
    `pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:eval=frame`
  );
}

// ── 2026-11-29 MOV-GIF-V4-WASM-PALETTE-CANDIDATE: 색상표 통계 ─────────────────────────────
// 문제: palettegen stats_mode=diff는 픽셀이 바뀔 때만(바뀌기 전 값을) 세어, 마지막 정지 구간에만 나오는 색을 한 번도 세지 않는다.
//   녹화 중 크기가 바뀐 단색 빨강→lime→파랑 영상에서 파랑 구간이 검정(wasm 0.12.6)·빨강(PC 9.0.2)으로 칠해졌다
//   (.ai/results/MOV-GIF-V4-WASM-PALETTE-PROOF-CC-MOVIE-01, 같은 크기 빨강→파랑도 같음).
// 해결: 캔버스가 있을 때만 색상표 쪽 끝에 검정 장면 1장을 덧붙여 마지막 장면 색도 「바뀐 픽셀」로 세게 한다.
//   diff 방식(움직이는 부분 강조)은 그대로라 화질 변화가 stats_mode=full보다 작다(36조합 최대 −0.70dB, full은 −1.20dB).
//   GIF 쪽(paletteuse)에는 붙이지 않으므로 장면 수·길이는 그대로. 캔버스가 없으면 예전 문자열 그대로.
export const PALETTE_TAIL_PAD = "tpad=stop=1:stop_mode=add:color=black";

/** 한 번에·두 번 방식이 함께 쓰는 색상표 만들기 필터(앞부분 필터 뒤에 이어 붙임) */
export function gifPaletteGen(colors: number, canvas: { width: number; height: number } | null): string {
  const gen = `palettegen=max_colors=${colors}:stats_mode=diff`;
  return canvas ? `${PALETTE_TAIL_PAD},${gen}` : gen;
}

/**
 * 영상 정보 읽기 결과 → 대기 목록 줄에 넣을 값. 넣을 것이 없으면 null.
 * MOV-GIF-FIXED-CANVAS 보완(맥미니 검수 msg_ff54c6481473): 예전에는 길이·썸네일이 둘 다 없으면 버려서,
 * 길이를 모르고 장면도 못 그린 녹화본은 첫 장면 크기(dims)까지 잃고 고정 캔버스 없이(기존 필터) 변환됐다.
 * 이제 유효한 크기만 있어도 저장한다. 길이·썸네일이 있는 경우의 값 모양은 예전과 같다.
 */
export function videoInfoPatch(
  info: { duration?: number; thumbnail?: string; aspect?: number; dims?: { width: number; height: number } },
  knownDuration?: number,
): { duration?: number; thumbnail?: string; aspect?: number; dims?: { width: number; height: number } } | null {
  const duration = info.duration ?? knownDuration;
  const d = info.dims;
  const dims = d && Number.isSafeInteger(d.width) && Number.isSafeInteger(d.height) && d.width > 0 && d.height > 0 ? { width: d.width, height: d.height } : undefined;
  if (duration === undefined && info.thumbnail === undefined && dims === undefined) return null;
  return { duration, thumbnail: info.thumbnail, aspect: info.aspect, dims };
}
