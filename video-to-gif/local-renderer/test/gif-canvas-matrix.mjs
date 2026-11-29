// 렌더러 「encode」(GIF) — 녹화 중 화면 크기가 바뀌는 영상 시험 (2026-11-29 MOV-GIF-V4-RENDERER-FIX)
// 고치기 전에는 크기가 바뀔 때마다 필터를 다시 만들며 앞 구간이 사라져, 마지막 크기 구간만 GIF가 됐다(실기: 15초 → 4.21초).
// 합성 영상(임시 폴더, 저장소에 남기지 않음): 640×480 2초 → 960×540 2초 → 360×640(세로) 2초, VP9 WebM 한 파일로 이어 붙임.
// 확인: ① canvasHeight를 주면 고른 길이 6초 전부 + 캔버스 크기 고정 + 세로 구간은 좌우 검은 여백(비율 유지)
//       ② canvasHeight 없이(옛 화면·첫 장면 크기 모름) 보내면 예전 명령 그대로(결과가 기준과 같음 — 캔버스 없이 reinit만 넣으면 ffmpeg가 Invalid argument로 멈춰서) ③ 잘못된 canvasHeight는 거절 ④ 기준: 고치기 전 명령은 마지막 구간만 남음
// ⑤ (2026-11-29 MOV-GIF-V4-PALETTE-CORRECTION) 단색 빨강·연두·파랑 크기 변화 영상에서 장면 120개·6초·캔버스·비율·여백·색이 모두 맞는지(64·256색)
// ⑥ 크기 고정 영상: 캔버스 유무에 따라 장면 수·크기가 같고 화질(PSNR)이 1dB 넘게 나빠지지 않는지
// 쓰는 법: node gif-canvas-matrix.mjs [ps1|pl|both]   (맥판을 윈도우에서 돌릴 때는 PL_FFMPEG=<ffmpeg 실제 경로>)
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const which = process.argv[2] ?? "both";
const kinds = which === "both" ? ["ps1", "pl"] : [which];
const work = mkdtempSync(join(tmpdir(), "gif-canvas-"));
const ff = (args) => execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: ["ignore", "ignore", "inherit"] });
const probe = (f, entries) => execFileSync("ffprobe", ["-v", "error", ...entries, "-of", "csv=p=0", f], { encoding: "utf8" }).trim();

// 합성 영상 만들기
const segs = [["640x480", "a"], ["960x540", "b"], ["360x640", "c"]].map(([size, name]) => {
  const f = join(work, `${name}.webm`);
  ff(["-f", "lavfi", "-i", `testsrc2=size=${size}:rate=30:duration=2`, "-c:v", "libvpx-vp9", "-deadline", "realtime", "-cpu-used", "8", "-b:v", "500k", f]);
  return f;
});
const list = join(work, "list.txt");
writeFileSync(list, segs.map((f) => `file '${f.replace(/\\/g, "/")}'`).join("\n"));
const src = join(work, "varying.webm");
ff(["-f", "concat", "-safe", "0", "-i", list, "-c", "copy", src]);
const sizes = [...new Set(probe(src, ["-select_streams", "v:0", "-show_entries", "frame=width,height"]).split(/\r?\n/))];

const gifInfo = (f) => {
  const [w, h, n] = probe(f, ["-select_streams", "v:0", "-count_frames", "-show_entries", "stream=width,height,nb_read_frames"]).split(",");
  return { w: +w, h: +h, frames: +n, dur: +Number(probe(f, ["-show_entries", "format=duration"])).toFixed(2) };
};
const sha = (f) => createHash("sha256").update(readFileSync(f)).digest("hex");
// n번째 장면에서 (x, w) 세로 띠의 평균 밝기(0~255)
const luma = (f, n, x, w, h) =>
  execFileSync("ffmpeg", ["-v", "error", "-i", f, "-vf", `select=eq(n\\,${n}),crop=${w}:${h}:${x}:0,scale=1:1:flags=area,format=gray`, "-frames:v", "1", "-f", "rawvideo", "-"])[0];

const W = 320, H = 240, FPS = 20, SEC = 6;
const base = { type: "encode", width: W, fps: FPS, colors: 64, duration: SEC };
const cases = [
  { name: "캔버스 320×240 (새 화면)", cmd: { ...base, canvasHeight: H }, canvas: true },
  { name: "캔버스 없음 (옛 화면) = 예전 동작 그대로", cmd: { ...base }, canvas: false },
  { name: "거절: canvasHeight 0", cmd: { ...base, canvasHeight: 0 }, reject: true },
  { name: "거절: canvasHeight 소수", cmd: { ...base, canvasHeight: 240.5 }, reject: true },
  { name: "거절: canvasHeight 8193", cmd: { ...base, canvasHeight: 8193 }, reject: true },
  { name: "거절: 명령 문자열 끼워넣기", cmd: { ...base, canvasHeight: "240 -f null" }, reject: true },
];

let fail = 0;
const check = (label, ok, detail) => { if (!ok) fail++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}  ${detail}`); };
console.log(`합성 영상 크기 변화: ${sizes.join(" → ")}`);

// 기준: 고치기 전 렌더러 명령(-reinit_filter 없음)은 마지막 크기 구간만 남는다
const old = join(work, "before.gif");
ff(["-t", String(SEC), "-i", src, "-lavfi", `fps=${FPS},scale=${W}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64:stats_mode=diff[p];[b][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle`, old]);
const o = gifInfo(old);
console.log(`기준(고치기 전 명령): ${o.frames}장면 ${o.dur}초 ${o.w}×${o.h}`);

for (const kind of kinds) {
  for (const c of cases) {
    const out = join(work, `${kind}-${cases.indexOf(c)}.gif`);
    let line;
    try {
      line = execFileSync("node", [join(here, "host-harness.mjs"), kind, src, JSON.stringify(c.cmd), out], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim().split(/\r?\n/).pop();
    } catch (e) {
      line = String(e.stdout ?? "").trim().split(/\r?\n/).pop();
    }
    const meta = JSON.parse(line || "{}");
    const label = `[${kind}] ${c.name}`;
    if (c.reject) { check(label, meta.ok === false && /bad params/.test(meta.error ?? ""), meta.error ?? "거절 안 됨"); continue; }
    if (!meta.ok) { check(label, false, meta.error ?? "실패"); continue; }
    const g = gifInfo(out);
    const full = Math.abs(g.dur - SEC) <= 0.15 && g.frames >= SEC * FPS - 2;
    if (c.canvas) {
      // 세로 구간(5초쯤, 장면 100): 360×640 → 캔버스 240 높이에 135×240 → 좌우 약 92px 검은 여백
      const n = 5 * FPS, side = luma(out, n, 0, 60, H), mid = luma(out, n, W / 2 - 30, 60, H);
      check(label, full && g.w === W && g.h === H && side < 16 && mid > 40, `${g.frames}장면 ${g.dur}초 ${g.w}×${g.h} · 세로 구간 왼쪽 밝기 ${side}/가운데 ${mid}`);
    } else {
      const same = sha(out) === sha(old);
      check(label, same && g.frames === o.frames && g.dur === o.dur && g.w === o.w && g.h === o.h, `${g.frames}장면 ${g.dur}초 ${g.w}×${g.h} (기준 ${o.frames}장면 ${o.dur}초) · 결과 바이트 ${same ? "기준과 같음" : "기준과 다름"}`);
    }
  }
}

// ── 색 회귀 (2026-11-29 MOV-GIF-V4-PALETTE-CORRECTION) ──
// 윈도우 검수(CX-QA-WIN-01)와 같은 입력: 단색 빨강 640×480 → 연두 960×540 → 파랑 360×640, 각 2초, VP9 기본 화질.
// 캔버스 경로가 stats_mode=diff였을 때는 파랑 구간이 빨강으로 칠해졌다 → 캔버스 경로만 stats_mode=full로 바꿈.
// 기대(캔버스 320×240): 장면 0~39 빨강 화면 전체 / 40~79 연두 320×180, 위아래 30px 검정 / 80~119 파랑 135×240(x 92~226), 좌우 검정.
const colorSegs = [["red", "640x480"], ["lime", "960x540"], ["blue", "360x640"]].map(([c, size]) => {
  const f = join(work, `c-${c}.webm`);
  ff(["-f", "lavfi", "-i", `color=color=${c}:size=${size}:rate=30:duration=2`, "-an", "-c:v", "libvpx-vp9", "-deadline", "realtime", "-cpu-used", "8", f]);
  return f;
});
const colorList = join(work, "c-list.txt");
writeFileSync(colorList, colorSegs.map((f) => `file '${f.replace(/\\/g, "/")}'`).join("\n"));
const colorSrc = join(work, "c-varying.webm");
ff(["-f", "concat", "-safe", "0", "-i", colorList, "-c", "copy", colorSrc]);
const px = (f, n, x, y) =>
  [...execFileSync("ffmpeg", ["-v", "error", "-i", f, "-vf", `select=eq(n\\,${n}),crop=4:4:${x}:${y},scale=1:1:flags=area,format=rgb24`, "-frames:v", "1", "-f", "rawvideo", "-"])];
const near = (a, b) => a.length === 3 && a.every((v, i) => Math.abs(v - b[i]) <= 24);
const RED = [255, 0, 0], LIME = [0, 255, 0], BLUE = [0, 0, 255], BLACK = [0, 0, 0];
const probes = [
  ["빨강 가운데", 20, 158, 118, RED], ["빨강 모서리(여백 없음)", 20, 2, 2, RED], ["2초 직전 빨강", 39, 158, 118, RED],
  ["2초 연두", 40, 158, 118, LIME], ["연두 위 여백", 60, 158, 10, BLACK], ["연두 아래 여백", 60, 158, 226, BLACK], ["연두 위 경계 안", 60, 158, 32, LIME], ["4초 직전 연두", 79, 158, 118, LIME],
  ["4초 파랑", 80, 158, 118, BLUE], ["파랑 왼쪽 안", 100, 96, 118, BLUE], ["파랑 오른쪽 안", 100, 220, 118, BLUE],
  ["파랑 왼쪽 여백", 100, 40, 118, BLACK], ["파랑 오른쪽 여백", 100, 276, 118, BLACK], ["마지막 장면 파랑", 119, 158, 118, BLUE],
];
const runHost = (kind, input, cmd, out) => {
  let line;
  try {
    line = execFileSync("node", [join(here, "host-harness.mjs"), kind, input, JSON.stringify(cmd), out], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim().split(/\r?\n/).pop();
  } catch (e) {
    line = String(e.stdout ?? "").trim().split(/\r?\n/).pop();
  }
  return JSON.parse(line || "{}");
};
for (const kind of kinds) {
  for (const colors of [64, 256]) {
    const out = join(work, `${kind}-color-${colors}.gif`);
    const meta = runHost(kind, colorSrc, { ...base, colors, canvasHeight: H }, out);
    const label = `[${kind}] 색 회귀 캔버스 320×240 · ${colors}색`;
    if (!meta.ok) { check(label, false, meta.error ?? "실패"); continue; }
    const g = gifInfo(out);
    const bad = probes.map(([name, n, x, y, want]) => [name, px(out, n, x, y), want]).filter(([, got, want]) => !near(got, want));
    check(label, g.frames === SEC * FPS && Math.abs(g.dur - SEC) <= 0.05 && g.w === W && g.h === H && bad.length === 0,
      `${g.frames}장면 ${g.dur}초 ${g.w}×${g.h} · 색 확인 ${probes.length - bad.length}/${probes.length}${bad.length ? " · 틀림: " + bad.map(([nm, got]) => `${nm}=${got}`).join(", ") : ""}`);
  }
}

// ── 크기 고정 영상: 캔버스를 주면 색상표 통계만 full로 바뀐다 → 장면 수·크기는 같고, 원본과의 화질(PSNR)이 캔버스 없음보다 1dB 넘게 나빠지지 않아야 한다
const fixedSrc = join(work, "fixed.webm");
ff(["-f", "lavfi", "-i", "testsrc2=size=640x360:rate=30:duration=3", "-an", "-c:v", "libvpx-vp9", "-deadline", "realtime", "-cpu-used", "8", fixedSrc]);
// 원본(20fps·320×180로 맞춤)과 GIF의 평균 PSNR — ffmpeg psnr 필터는 결과를 stderr로 낸다
const psnrAvg = (gif) => {
  const { stderr } = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", gif, "-i", fixedSrc, "-lavfi", "[1:v]fps=20,scale=320:180:flags=lanczos,format=rgb24[r];[0:v]format=rgb24[g];[g][r]psnr", "-f", "null", "-"], { encoding: "utf8" });
  const m = /average:([\d.]+|inf)/.exec(stderr);
  return m ? (m[1] === "inf" ? 99 : Number(m[1])) : NaN;
};
for (const kind of kinds) {
  const a = join(work, `${kind}-fixed-nocanvas.gif`), b = join(work, `${kind}-fixed-canvas.gif`);
  const ma = runHost(kind, fixedSrc, { ...base, duration: 3 }, a);
  const mb = runHost(kind, fixedSrc, { ...base, duration: 3, canvasHeight: 180 }, b);
  const label = `[${kind}] 크기 고정 640×360 · 캔버스 없음 vs 캔버스 180`;
  if (!ma.ok || !mb.ok) { check(label, false, ma.error ?? mb.error ?? "실패"); continue; }
  const ga = gifInfo(a), gb = gifInfo(b), pa = psnrAvg(a), pb = psnrAvg(b);
  check(label, ga.frames === gb.frames && ga.dur === gb.dur && ga.w === gb.w && ga.h === gb.h && gb.w === 320 && gb.h === 180 && pb >= pa - 1,
    `${ga.frames}/${gb.frames}장면 ${ga.dur}/${gb.dur}초 ${gb.w}×${gb.h} · 원본 대비 PSNR 캔버스 없음 ${pa.toFixed(2)}dB / 캔버스 ${pb.toFixed(2)}dB`);
}
rmSync(work, { recursive: true, force: true });
console.log(fail ? `실패 ${fail}건` : "모두 통과");
process.exitCode = fail ? 1 : 0;
