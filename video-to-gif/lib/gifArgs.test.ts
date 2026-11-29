// 실행: node --test lib/gifArgs.test.ts
// 2026-11-20 MOV-GIF-V4-EMPTY-OUTPUT — 화면 녹화본(중간에 크기가 바뀜)이 0바이트 「완료」로 나가던 문제 회귀
// A2(맥미니 P2): 단계별 종료코드, 실패 산출물 정리, GIF 최소 구조(이미지 1장 이상 + 끝 표시) 검사
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { EMPTY_OUTPUT_MESSAGE, INPUT_SAFETY_ARGS, PALETTE_TAIL_PAD, SCRATCH_FILES, gifCanvas, gifOutputError, gifPaletteGen, gifScaleFilter, inspectGif, stepExitError, videoInfoPatch, videoInputArgs } from "./gifArgs.ts";

// ── 규격대로 직접 만든 GIF 바이트(외부 도구 없이) ─────────────────────────────
const HEADER = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61]; // GIF89a
const LSD_GCT2 = [0x01, 0x00, 0x01, 0x00, 0x80, 0x00, 0x00]; // 1x1, 전역 색표 있음(2색)
const GCT2 = [0x00, 0x00, 0x00, 0xff, 0xff, 0xff];
const IMAGE = [0x2c, 0, 0, 0, 0, 0x01, 0x00, 0x01, 0x00, 0x00, 0x02, 0x02, 0x44, 0x01, 0x00]; // 서술자 + LZW 2 + 데이터 2바이트 + 0
const GCE = [0x21, 0xf9, 0x04, 0x00, 0x0a, 0x00, 0x00, 0x00]; // 장면 지연 0.1초
const LOOP = [0x21, 0xff, 0x0b, ..."NETSCAPE2.0".split("").map((c) => c.charCodeAt(0)), 0x03, 0x01, 0x00, 0x00, 0x00];
const TRAILER = [0x3b];
const gif = (...parts: number[][]) => new Uint8Array(parts.flat());
const SINGLE = gif(HEADER, LSD_GCT2, GCT2, IMAGE, TRAILER);
const ANIMATED = gif(HEADER, LSD_GCT2, GCT2, LOOP, GCE, IMAGE, GCE, IMAGE, GCE, IMAGE, TRAILER);

test("영상 입력 앞에 -reinit_filter 0, 구간 인자는 그 앞 그대로", () => {
  assert.deepEqual([...INPUT_SAFETY_ARGS], ["-reinit_filter", "0"]);
  assert.deepEqual(videoInputArgs([], "input.webm"), ["-reinit_filter", "0", "-i", "input.webm"]);
  assert.deepEqual(videoInputArgs(["-ss", "1.5", "-t", "3"], "input.mp4"), ["-ss", "1.5", "-t", "3", "-reinit_filter", "0", "-i", "input.mp4"]);
});

test("정상 GIF: 단일 장면·애니메이션(반복 확장·장면 지연 포함)은 통과, 이미지 수를 센다", () => {
  assert.deepEqual(inspectGif(SINGLE), { ok: true, images: 1 });
  assert.deepEqual(inspectGif(ANIMATED), { ok: true, images: 3 });
  assert.equal(gifOutputError(SINGLE), null);
  assert.equal(gifOutputError(ANIMATED), null);
  const gif87 = SINGLE.slice(); gif87[4] = 0x37; // GIF87a
  assert.equal(gifOutputError(gif87), null);
});

test("불완전한 GIF는 모두 오류: 빈 파일·머리글만·GIF 아님·이미지 없음·끝 표시 없음·중간 잘림·이미지 데이터 0", () => {
  const cases: [string, Uint8Array | null][] = [
    ["empty", new Uint8Array(0)],
    ["empty", null],
    ["truncated-header", gif(HEADER)],
    ["not-gif", new TextEncoder().encode("\x89PNG\r\n\x1a\n.......")],
    ["no-image", gif(HEADER, LSD_GCT2, GCT2, LOOP, TRAILER)],
    ["no-trailer", gif(HEADER, LSD_GCT2, GCT2, IMAGE)],
    ["truncated-image", gif(HEADER, LSD_GCT2, GCT2, IMAGE.slice(0, 6))],
    ["truncated-image", gif(HEADER, LSD_GCT2, GCT2, IMAGE.slice(0, 13))],
    ["truncated-extension", gif(HEADER, LSD_GCT2, GCT2, LOOP.slice(0, 8))],
    ["empty-image-data", gif(HEADER, LSD_GCT2, GCT2, [0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0x02, 0x00], TRAILER)],
    ["bad-block", gif(HEADER, LSD_GCT2, GCT2, [0x99], TRAILER)],
  ];
  for (const [reason, bytes] of cases) {
    assert.deepEqual(inspectGif(bytes), { ok: false, reason }, reason);
    assert.equal(gifOutputError(bytes), EMPTY_OUTPUT_MESSAGE, reason);
  }
  // 애니메이션 중간에서 잘린 경우(앞 장면은 멀쩡해도 끝 표시가 없으면 오류)
  assert.equal(inspectGif(ANIMATED.slice(0, ANIMATED.length - 10)).ok, false);
});

test("단계 종료코드: 0만 통과, 1·음수·없음은 단계 이름을 담은 오류", () => {
  assert.equal(stepExitError(0, "palettegen"), null);
  assert.equal(stepExitError(0, "paletteuse"), null);
  assert.match(stepExitError(1, "paletteuse")!, /「GIF 만들기」 단계가 실패.*종료코드 1/);
  assert.match(stepExitError(-558323010, "palettegen")!, /「색상표 만들기」.*종료코드 -558323010/);
  assert.match(stepExitError(null, "paletteuse")!, /종료코드 없음/);
  assert.deepEqual([...SCRATCH_FILES], ["output.gif", "palette.png"]);
});

// 화면 연결 구조(브라우저 없이 소스로 고정)
const src = readFileSync(new URL("../components/ConverterWorkspace.tsx", import.meta.url), "utf8");

test("변환 화면: 브라우저 변환 세 실행 모두 videoInputArgs, 색상표 png 입력은 그대로", () => {
  assert.equal((src.match(/\.\.\.videoInputArgs\(trim\.args, inputName\)/g) || []).length, 3, "palettegen·paletteuse·single pass");
  assert.doesNotMatch(src, /\.\.\.trim\.args, "-i", inputName/, "예전 입력 인자가 남으면 안 됨");
  assert.match(src, /"-i", "palette\.png"/);
});

test("변환 화면 A2: 두 단계 종료코드를 각각 확인하고 실패하면 던진다", () => {
  const two = src.slice(src.indexOf("const twoPass ="), src.indexOf("const singlePass ="));
  assert.match(two, /const genCode = await ffmpeg\.exec\(/);
  assert.match(two, /stepExitError\(genCode, "palettegen"\)/);
  assert.match(two, /const useCode = await ffmpeg\.exec\(/);
  assert.match(two, /stepExitError\(useCode, "paletteuse"\)/);
  assert.ok(two.indexOf('stepExitError(genCode') < two.indexOf("const useCode"), "색상표가 실패하면 GIF 단계로 가지 않음");
  assert.match(src, /if \(code !== 0\) await twoPass\(/, "한 번에 방식이 0이 아니면 두 단계로 대체(기존)");
});

test("변환 화면 A2: 시도 전과 실패 뒤 임시 파일 정리", () => {
  const loop = src.slice(src.indexOf("for (let index = 0, attempt = 0;"), src.indexOf('ffmpeg.on("progress", handler);'));
  assert.match(loop, /for \(const name of SCRATCH_FILES\) await ffmpeg\.deleteFile\(name\)/, "시도마다 지우고 시작");
  const fail = src.slice(src.indexOf("finishJob(job.id, outputBytes, stepFps);"), src.indexOf("async function start()"));
  assert.match(fail, /for \(const name of SCRATCH_FILES\) await engine\.deleteFile\(name\)/, "실패 뒤 정리");
});

test("변환 화면: 결과 검사로 빈·불완전 GIF는 완료로 가지 않음 — finishJob 앞, 내 PC 렌더러 실패는 브라우저로 대체", () => {
  const fn = src.slice(src.indexOf("function finishJob("), src.indexOf("function finishJob(") + 600);
  assert.match(fn, /const bad = gifOutputError\(outputBytes\);/);
  assert.match(fn, /status: "error", error: bad/);
  assert.ok(fn.indexOf("gifOutputError") < fn.indexOf("createObjectURL"), "다운로드 주소를 만들기 전에 검사");
  const local = src.slice(src.indexOf("async function convertLocal("), src.indexOf("async function convertOne("));
  assert.match(local, /const localBad = gifOutputError\(results\.get\(index\)\);\s*if \(localBad\) throw new Error\(localBad\);/);
  const one = src.slice(src.indexOf("async function convertOne("), src.indexOf("async function convertOne(") + 1800);
  assert.match(one, /await convertLocal\(job\);\s*return;\s*\} catch \(error\) \{/, "내 PC 실패는 catch로 받아");
  assert.match(one, /브라우저 변환으로 바꿨습니다/, "브라우저 변환으로 넘어감(TooBigError만 바로 오류)");
});

// ── MOV-GIF-FIXED-CANVAS: 고정 출력 캔버스 ──────────────────────────────────────────
test("캔버스: 세로는 ffmpeg -1과 같은 반올림(0.5 올림), 홀수·세로 영상 그대로", () => {
  assert.deepEqual(gifCanvas(480, { width: 640, height: 480 }), { width: 480, height: 360 });
  assert.deepEqual(gifCanvas(480, { width: 1920, height: 1080 }), { width: 480, height: 270 });
  assert.deepEqual(gifCanvas(541, { width: 721, height: 403 }), { width: 541, height: 302 }); // 302.38
  assert.deepEqual(gifCanvas(641, { width: 1920, height: 1080 }), { width: 641, height: 361 }); // 360.56
  assert.deepEqual(gifCanvas(303, { width: 405, height: 721 }), { width: 303, height: 539 });
  assert.deepEqual(gifCanvas(481, { width: 2, height: 1 }), { width: 481, height: 241 }); // 240.5 → 241
  assert.deepEqual(gifCanvas(786, { width: 1572, height: 1262 }), { width: 786, height: 631 });
  assert.deepEqual(gifCanvas(480.9, { width: 640, height: 480 }), { width: 480, height: 360 }, "가로는 내림");
  assert.deepEqual(gifCanvas(1, { width: 4000, height: 10 }), { width: 1, height: 1 }, "세로 최소 1");
});

test("캔버스: 크기를 모르거나 이상하면 null(기존 필터로)", () => {
  const bad: [number, { width?: number; height?: number } | undefined][] = [
    [480, undefined], [480, {}], [480, { width: 0, height: 10 }], [480, { width: 640, height: -1 }],
    [480, { width: 640.5, height: 480 }], [480, { width: NaN, height: 480 }], [0, { width: 640, height: 480 }], [NaN, { width: 640, height: 480 }],
  ];
  for (const [w, s] of bad) assert.equal(gifCanvas(w, s), null, JSON.stringify([w, s]));
});

test("필터: 캔버스가 없으면 기존 문자열 그대로, 있으면 장면마다 비율 유지 + bgra + 가운데 여백(setsar 없음)", () => {
  assert.equal(gifScaleFilter(10, 480, null), "fps=10,scale=480:-1:flags=lanczos");
  const f = gifScaleFilter(12, 541, { width: 541, height: 302 });
  assert.equal(
    f,
    String.raw`fps=12,scale=w='if(lte(round(541*ih/iw)\,302)\,541\,round(302*iw/ih))':h='if(lte(round(541*ih/iw)\,302)\,round(541*ih/iw)\,302)':flags=lanczos:eval=frame,format=bgra,pad=541:302:(ow-iw)/2:(oh-ih)/2:eval=frame`
  );
  assert.doesNotMatch(f, /setsar|force_original_aspect_ratio/, "머리글 화소 비율·1픽셀 차이를 만들던 옵션 금지");
  assert.ok(f.indexOf("format=bgra") < f.indexOf("pad="), "색 변환은 크기 조정과 한 번에, 여백보다 앞");
});

test("변환 화면: 첫 장면 크기를 저장하고 색상표·GIF·한 번에 방식이 같은 캔버스 필터를 쓴다", () => {
  assert.match(src, /dims = video\.videoWidth && video\.videoHeight \? \{ width: video\.videoWidth, height: video\.videoHeight \} : undefined;/);
  assert.match(src, /const patch = videoInfoPatch\(info, knownDuration\);\s*if \(!patch\) return;/, "저장 판단은 videoInfoPatch 한 곳");
  assert.match(src, /\{ \.\.\.j, \.\.\.patch \}/);
  assert.doesNotMatch(src, /if \(duration === undefined && thumbnail === undefined\) return;/, "예전 조건(크기를 버리던)이 남으면 안 됨");
  assert.match(src, /const filterBase = \(w: number\) => gifScaleFilter\(stepFps, w, gifCanvas\(w, job\.dims\)\);/);
  assert.doesNotMatch(src, /scale=\$\{w\}:-1/, "예전 고정 문자열이 남으면 안 됨");
  assert.equal((src.match(/\$\{filterBase\(w\)\}/g) || []).length, 3, "palettegen·paletteuse·single pass 모두 filterBase");
});

test("영상 정보 저장(보완): 길이·썸네일이 없어도 유효한 크기는 남긴다, 예전 모양은 그대로", () => {
  const dims = { width: 1572, height: 1262 };
  // 녹화본: 길이 모름 + 장면 못 그림 → 예전에는 null(크기 유실), 이제 크기만 저장
  assert.deepEqual(videoInfoPatch({ aspect: 1262 / 1572, dims }), { duration: undefined, thumbnail: undefined, aspect: 1262 / 1572, dims });
  // 길이·썸네일 있는 보통 경우: 예전과 같은 값
  assert.deepEqual(videoInfoPatch({ duration: 3, thumbnail: "data:x", aspect: 0.5625, dims: { width: 1920, height: 1080 } }), { duration: 3, thumbnail: "data:x", aspect: 0.5625, dims: { width: 1920, height: 1080 } });
  // 녹화 화면이 알려 준 길이 사용(예전과 같음)
  assert.equal(videoInfoPatch({ dims }, 4.2)?.duration, 4.2);
  // 아무것도 없으면 null(예전과 같음), 크기가 이상하면 크기 없이
  assert.equal(videoInfoPatch({}), null);
  assert.equal(videoInfoPatch({ dims: { width: 0, height: 10 } }), null);
  assert.equal(videoInfoPatch({ dims: { width: 640.5, height: 480 } }), null);
  assert.deepEqual(videoInfoPatch({ duration: 2, dims: { width: -1, height: 480 } }), { duration: 2, thumbnail: undefined, aspect: undefined, dims: undefined });
  // 저장된 크기로 고정 캔버스가 만들어진다(기존 필터로 되돌아가지 않음)
  const p = videoInfoPatch({ dims })!;
  assert.deepEqual(gifCanvas(786, p.dims), { width: 786, height: 631 });
  assert.notEqual(gifScaleFilter(10, 786, gifCanvas(786, p.dims)), gifScaleFilter(10, 786, null));
});

// 2026-11-29 MOV-GIF-V4-WASM-PALETTE-CANDIDATE — 마지막 정지 구간 색이 색상표에서 빠지던 문제
test("색상표 필터: 캔버스가 없으면 예전 문자열 그대로, 있으면 끝에 검정 1장을 덧붙인 diff", () => {
  for (const colors of [64, 256]) {
    assert.equal(gifPaletteGen(colors, null), `palettegen=max_colors=${colors}:stats_mode=diff`, "캔버스 없음 = 예전 그대로");
    assert.equal(gifPaletteGen(colors, { width: 320, height: 240 }), `tpad=stop=1:stop_mode=add:color=black,palettegen=max_colors=${colors}:stats_mode=diff`);
  }
  assert.equal(PALETTE_TAIL_PAD, "tpad=stop=1:stop_mode=add:color=black");
  // 첫 장면 크기를 알면 캔버스가 생겨 보정이 붙고, 크기를 모르면(옛 경로) 붙지 않는다
  assert.match(gifPaletteGen(64, gifCanvas(320, { width: 640, height: 480 })), /^tpad=stop=1:stop_mode=add:color=black,/);
  assert.equal(gifPaletteGen(64, gifCanvas(320, undefined)), "palettegen=max_colors=64:stats_mode=diff");
});

test("변환 화면: 한 번에·두 번 방식이 같은 색상표 필터 함수를 쓰고, 색상표 문자열을 직접 쓰지 않는다", () => {
  assert.match(src, /const paletteGen = \(w: number, colors: number\) => gifPaletteGen\(colors, gifCanvas\(w, job\.dims\)\);/);
  assert.match(src, /"-vf", `\$\{filterBase\(w\)\},\$\{paletteGen\(w, colors\)\}`,/, "두 번 방식 1단계");
  assert.match(src, /split\[a\]\[b\];\[a\]\$\{paletteGen\(w, colors\)\}\[p\];\[b\]\[p\]paletteuse=/, "한 번에 방식");
  assert.equal((src.match(/\$\{paletteGen\(w, colors\)\}/g) || []).length, 2, "두 곳 모두 같은 함수");
  assert.doesNotMatch(src, /palettegen=max_colors/, "화면 코드에 색상표 문자열이 따로 남으면 안 됨");
  assert.doesNotMatch(src, /\[x\]; \[x\]\[1:v\] [^`]*tpad/, "GIF 만들기(paletteuse) 쪽에는 보정을 붙이지 않음 — 장면 수 유지");
});
