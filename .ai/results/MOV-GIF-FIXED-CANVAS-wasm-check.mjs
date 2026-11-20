// MOV-GIF-FIXED-CANVAS 격리 시험: 운영과 같은 @ffmpeg/core 0.12.6으로 기존(v1.34) 필터 대 고정 캔버스 필터 비교.
// 입력은 PC ffmpeg로 만들고, 정답 장면도 PC ffmpeg(필터 재구성 허용)로 만든다. 장면마다 PSNR로 내용 비교.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const [coreDir, workDir, gifArgsPath, repsArg] = process.argv.slice(2);
const { gifCanvas, gifScaleFilter, videoInputArgs } = await import(pathToFileURL(gifArgsPath).href);
const require = createRequire(import.meta.url);
const createCore = require(path.join(coreDir, "ffmpeg-core.js"));
const wasmBinary = fs.readFileSync(path.join(coreDir, "ffmpeg-core.wasm"));
const reps = Number(repsArg || 3);
const ff = (args) => execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: ["ignore", "pipe", "pipe"] });
const P = (c) => `palettegen=max_colors=${c}:stats_mode=diff`;
const U = "paletteuse=dither=sierra2_4a:diff_mode=rectangle";

function makeInput(name, segs) {
  const parts = segs.map(([w, h, d], i) => {
    const f = path.join(workDir, `${name}_${i}.webm`);
    ff(["-f", "lavfi", "-i", `testsrc=duration=${d}:size=${w}x${h}:rate=30`, "-c:v", "libvpx-vp9", "-b:v", "500k", f]);
    return f;
  });
  const list = path.join(workDir, `${name}.txt`);
  fs.writeFileSync(list, parts.map((p) => `file '${p.replace(/\\/g, "/")}'`).join("\n"));
  const out = path.join(workDir, `${name}.webm`);
  ff(["-f", "concat", "-safe", "0", "-i", list, "-c", "copy", out]);
  parts.forEach((p) => fs.rmSync(p)); fs.rmSync(list);
  return out;
}

async function convert(file, trim, filter, mode) {
  const core = await createCore({ wasmBinary, print: () => {}, printErr: () => {} });
  core.FS.writeFile("in", fs.readFileSync(file));
  const ex = (a) => { try { core.exec(...a); return core.ret; } catch (e) { return "throw"; } };
  const inArgs = videoInputArgs(trim, "in");
  const t0 = Date.now();
  let codes;
  if (mode === "single") {
    codes = [ex(["-nostdin", "-y", ...inArgs, "-lavfi", `${filter},split[a][b];[a]${P(256)}[p];[b][p]${U}`, "output.gif"])];
  } else {
    const g = ex(["-nostdin", "-y", ...inArgs, "-vf", `${filter},${P(256)}`, "palette.png"]);
    try { core.reset(); } catch {}
    const u = g === 0 ? ex(["-nostdin", "-y", ...inArgs, "-i", "palette.png", "-lavfi", `${filter} [x]; [x][1:v] ${U}`, "output.gif"]) : null;
    codes = [g, u];
  }
  const ms = Date.now() - t0;
  let bytes = null;
  try { bytes = core.FS.readFile("output.gif"); } catch {}
  return { codes, ms, bytes };
}

function frames(gif) {
  const r = execFileSync("ffprobe", ["-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries", "stream=width,height,nb_read_frames", "-of", "csv=p=0", gif], { encoding: "utf8" }).trim().split(",");
  return { wh: `${r[0]}x${r[1]}`, n: Number(r[2]) };
}

// 정답: PC ffmpeg, 필터 재구성 허용(-reinit_filter 기본), 장면마다 비율 유지 + 여백, rgb24
// 두 단계: (1) 원래 속도로 장면마다 크기 맞춤(필터 재구성 허용 — fps 필터가 없어 중복 장면이 안 생김) (2) 같은 크기 영상에 fps
function reference(file, trim, canvas, fps) {
  const mid = path.join(workDir, "ref_mid.mkv"), out = path.join(workDir, "ref.mkv");
  const scalePad = gifScaleFilter(fps, canvas.width, canvas).replace(/^fps=\d+,/, "");
  // 구간은 크기를 다 맞춘 뒤 자른다(필터 재구성을 허용하면 -t 길이가 지켜지지 않아 2초가 2.5초로 나옴 — 실측)
  ff(["-i", file, "-vf", `${scalePad},format=rgb24`, "-c:v", "ffv1", mid]);
  ff([...trim, "-i", mid, "-vf", `fps=${fps}`, "-c:v", "ffv1", out]);
  return out;
}
function psnrPerFrame(gif, ref) {
  const r = execFileSync("ffmpeg", ["-hide_banner", "-i", gif, "-i", ref, "-lavfi", "[0:v]format=rgb24[a];[1:v]format=rgb24[b];[a][b]psnr=stats_file=-", "-f", "null", "-"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  return r.split("\n").filter((l) => l.startsWith("n:")).map((l) => { const v = /psnr_avg:(\S+)/.exec(l)[1]; return v === "inf" ? 99 : Number(v); });
}

const FPS = 10;
const cases = [
  // [이름, 구간, 장면 크기 목록, 출력 가로들]
  ["real-record", [], [[1572, 1262, 1], [1572, 1204, 1], [1880, 1440, 1]], [786, 480]],
  ["wider", [], [[640, 480, 1.5], [800, 450, 1.5]], [480, 333]],
  ["narrower", [], [[800, 450, 1.5], [640, 480, 1.5]], [480]],
  ["land-to-portrait", [], [[1280, 720, 1], [720, 1280, 1]], [480]],
  ["odd", [], [[721, 403, 1], [853, 481, 1]], [541, 360]],
  ["trim", ["-ss", "0.5", "-t", "2"], [[640, 480, 1.5], [800, 450, 1.5]], [480]],
  ["fixed-16x9", [], [[1920, 1080, 2]], [960, 480, 641]],
  ["fixed-odd", [], [[721, 403, 2]], [721, 541, 360, 359]],
  ["fixed-portrait", [], [[405, 721, 2]], [405, 303]],
];

const rows = [];
const problems = [];
const MIN_PSNR = 30; // 깨진 장면(v1.34 필터)은 아래쪽이 엉뚱한 값이라 크게 낮아짐. 정상은 31~50dB
for (const [name, trim, segs, widths] of cases) {
  const file = makeInput(name, segs);
  const first = { width: segs[0][0], height: segs[0][1] };
  const changes = segs.length > 1;
  for (const w of widths) {
    const canvas = gifCanvas(w, first);
    const fOld = gifScaleFilter(FPS, w, null);
    // 대조 실행: CHECK_LEGACY=1이면 새 필터 자리에 v1.34 필터를 넣어 판정이 실패(종료코드 1)를 잡는지 확인
    const fNew = process.env.CHECK_LEGACY === "1" ? fOld : gifScaleFilter(FPS, w, canvas);
    for (const mode of ["single", "two"]) {
      const res = { name, w, canvas: `${canvas.width}x${canvas.height}`, mode, fail: 0, frames: new Set(), wh: new Set(), minPsnr: 99, firstLast: [], msNew: 0, msOld: 0, same: null };
      for (let i = 0; i < reps; i++) {
        const a = await convert(file, trim, fNew, mode);
        res.msNew += a.ms;
        if (!a.bytes || !a.bytes.length || a.codes.some((c) => c !== 0)) { res.fail++; continue; }
        const g = path.join(workDir, "new.gif"); fs.writeFileSync(g, a.bytes);
        const fr = frames(g); res.frames.add(fr.n); res.wh.add(fr.wh);
        if (i === 0) {
          const ps = psnrPerFrame(g, reference(file, trim, canvas, FPS));
          res.minPsnr = Math.min(...ps); res.firstLast = [ps[0], ps[ps.length - 1]].map((v) => v.toFixed(1)); res.refFrames = ps.length;
          if (!changes) {
            const b = await convert(file, trim, fOld, mode);
            res.msOld = b.ms; res.same = b.bytes && Buffer.from(b.bytes).equals(Buffer.from(a.bytes));
          }
        }
      }
      res.msNew = Math.round(res.msNew / reps);
      rows.push(res);
      // 판정(보완 2026-11-20 msg_1c265c0e465d): 하나라도 어긋나면 종료코드 1
      const why = [];
      if (res.fail) why.push(`실패 ${res.fail}/${reps}`);
      if (res.frames.size !== 1 || [...res.frames][0] !== res.refFrames) why.push(`장면 ${[...res.frames].join("/")} 대 정답 ${res.refFrames}`);
      if (res.wh.size !== 1 || [...res.wh][0] !== res.canvas) why.push(`크기 ${[...res.wh].join("/")} 대 캔버스 ${res.canvas}`);
      if (!(res.minPsnr >= MIN_PSNR)) why.push(`최소PSNR ${res.minPsnr.toFixed(1)} < ${MIN_PSNR}`);
      if (!changes && res.same !== true) why.push("고정 크기인데 기존과 다름");
      if (why.length) problems.push(`${name} w=${w} ${mode}: ${why.join(", ")}`);
      console.log([name, `w=${w}`, `캔버스 ${res.canvas}`, mode, `실패 ${res.fail}/${reps}`, `장면 ${[...res.frames].join("/")}(정답 ${res.refFrames})`, `크기 ${[...res.wh].join("/")}`, `최소PSNR ${res.minPsnr.toFixed(1)}`, `처음/끝 ${res.firstLast.join("/")}`, `새 ${res.msNew}ms`, changes ? "" : `기존 ${res.msOld}ms 기존과같음 ${res.same}`].join("\t"));
    }
  }
  fs.rmSync(file);
}
// 이상 값
const odd = [gifCanvas(480, undefined), gifCanvas(480, { width: 0, height: 10 }), gifCanvas(0, { width: 640, height: 480 }), gifCanvas(480, { width: 640.5, height: 480 }), gifCanvas(1, { width: 4000, height: 10 }), gifCanvas(481, { width: 2, height: 1 })];
if (JSON.stringify(odd) !== JSON.stringify([null, null, null, null, { width: 1, height: 1 }, { width: 481, height: 241 }])) problems.push("이상값 처리 다름");
console.log("이상값", JSON.stringify([gifCanvas(480, undefined), gifCanvas(480, { width: 0, height: 10 }), gifCanvas(0, { width: 640, height: 480 }), gifCanvas(480, { width: 640.5, height: 480 }), gifCanvas(1, { width: 4000, height: 10 }), gifCanvas(481, { width: 2, height: 1 })]));
console.log(problems.length ? `판정: 실패 ${problems.length}건\n${problems.join("\n")}` : `판정: 통과(${rows.length}개 조합)`);
if (problems.length) process.exitCode = 1;
