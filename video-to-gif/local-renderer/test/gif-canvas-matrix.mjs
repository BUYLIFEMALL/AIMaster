// 렌더러 「encode」(GIF) — 녹화 중 화면 크기가 바뀌는 영상 시험 (2026-11-29 MOV-GIF-V4-RENDERER-FIX)
// 고치기 전에는 크기가 바뀔 때마다 필터를 다시 만들며 앞 구간이 사라져, 마지막 크기 구간만 GIF가 됐다(실기: 15초 → 4.21초).
// 합성 영상(임시 폴더, 저장소에 남기지 않음): 640×480 2초 → 960×540 2초 → 360×640(세로) 2초, VP9 WebM 한 파일로 이어 붙임.
// 확인: ① canvasHeight를 주면 고른 길이 6초 전부 + 캔버스 크기 고정 + 세로 구간은 좌우 검은 여백(비율 유지)
//       ② canvasHeight 없이(옛 화면·첫 장면 크기 모름) 보내면 예전 명령 그대로(결과가 기준과 같음 — 캔버스 없이 reinit만 넣으면 ffmpeg가 Invalid argument로 멈춰서) ③ 잘못된 canvasHeight는 거절 ④ 기준: 고치기 전 명령은 마지막 구간만 남음
// 쓰는 법: node gif-canvas-matrix.mjs [ps1|pl|both]   (맥판을 윈도우에서 돌릴 때는 PL_FFMPEG=<ffmpeg 실제 경로>)
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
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
      check(label, g.frames === o.frames && g.dur === o.dur && g.w === o.w && g.h === o.h, `${g.frames}장면 ${g.dur}초 ${g.w}×${g.h} (기준 ${o.frames}장면 ${o.dur}초)`);
    }
  }
}
rmSync(work, { recursive: true, force: true });
console.log(fail ? `실패 ${fail}건` : "모두 통과");
process.exitCode = fail ? 1 : 0;
