// MOV-ONESTOP-V162-OFFLINE-RENDER-PACKET — 하네스 조립(GT1 메인 PC에서 이미 설치된 도구만 사용)
// 사용(저장소 루트에서): node .ai/results/MOV-ONESTOP-V162-OFFLINE-RENDER-PACKET-CC-MOVIE-01/build-harness-v162.mjs <출력 폴더>
// 1) 고정 앱 트리 68b7ed7d를 git archive로 <출력>/cand에 풀기(작업 폴더·공용 스테이징 무변경)
// 2) make_inputs_v162.py로 tone.wav·bg.png 생성
// 3) ai-video-studio에 이미 설치된 esbuild로 harness-entry-v162.ts 번들(@/ → cand/src, 패키지는 shorts-onestop-studio/node_modules)
// 4) 번들과 입력(data 주소)을 넣은 harness.html 한 파일 + manifest.json(SHA-256) 작성
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const TREE = "68b7ed7d04971419486483f0e262c87aaaa71fae";
const out = path.resolve(process.argv[2] ?? "");
if (!process.argv[2]) throw new Error("출력 폴더를 인자로 주세요");
const repo = process.cwd();
const here = path.join(repo, ".ai/results/MOV-ONESTOP-V162-OFFLINE-RENDER-PACKET-CC-MOVIE-01");
const sha = (b) => createHash("sha256").update(b).digest("hex");

const got = execFileSync("git", ["rev-parse", "49f9fa6e6:shorts-onestop-studio"], { encoding: "utf8" }).trim();
if (got !== "b5485d88d8425f0be179dadfa04e3f69b4372fab") throw new Error(`기준 트리 불일치 ${got}`);
execFileSync("git", ["cat-file", "-e", TREE]);

const cand = path.join(out, "cand");
if (existsSync(cand)) rmSync(cand, { recursive: true, force: true });
mkdirSync(cand, { recursive: true });
const tar = path.join(cand, "cand.tar");
execFileSync("git", ["archive", "--format=tar", "-o", tar, TREE, "src"]);
execFileSync("tar", ["-xf", "cand.tar"], { cwd: cand }); // 드라이브 문자(D:)를 원격 주소로 읽지 않게 상대 경로로 푼다
rmSync(tar);

execFileSync("python", ["-I", path.join(here, "make_inputs_v162.py"), out], { stdio: "inherit" });

const esbuild = createRequire(path.join(repo, "ai-video-studio/package.json"))("esbuild");
const res = await esbuild.build({
  entryPoints: [path.join(here, "harness-entry-v162.ts")],
  bundle: true, format: "iife", platform: "browser", target: "es2022", write: false, minify: false, legalComments: "none",
  alias: { "@": path.join(cand, "src") },
  nodePaths: [path.join(repo, "shorts-onestop-studio/node_modules")],
  define: { "process.env.NODE_ENV": '"production"' },
  logLevel: "warning",
});
const bundle = res.outputFiles[0].text;

const wav = readFileSync(path.join(out, "tone.wav")), png = readFileSync(path.join(out, "bg.png"));
const inputs = { wav: "data:audio/wav;base64," + wav.toString("base64"), png: "data:image/png;base64," + png.toString("base64"), tree: TREE };
const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src blob: data:; img-src blob: data:; media-src blob: data:; worker-src blob:; font-src 'none'";
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>원스톱 v1.62 오프라인 음량 렌더</title>
<style>body{font:14px/1.5 system-ui,sans-serif;margin:16px;background:#fff;color:#111}pre{white-space:pre-wrap;background:#f4f4f5;padding:8px}</style></head>
<body><h1>원스톱 v1.62 오프라인 음량 렌더</h1><p>후보 앱 트리 ${TREE.slice(0, 8)}. 버튼을 한 번 누르면 같은 입력으로 끔 → 켬(-14 LUFS) MP4 두 개를 차례로 만듭니다. 외부 요청은 막혀 있습니다.</p>
<button id="run">끔·켬 MP4 만들기</button> <span id="pct"></span><div id="links"></div><pre id="log"></pre>
<script>const __INPUTS__=${JSON.stringify(inputs)};
${bundle.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
writeFileSync(path.join(out, "harness.html"), html);

const manifest = {
  task: "MOV-ONESTOP-V162-OFFLINE-RENDER-PACKET", tree: TREE, esbuild: esbuild.version,
  mp4Muxer: JSON.parse(readFileSync(path.join(repo, "shorts-onestop-studio/node_modules/mp4-muxer/package.json"), "utf8")).version,
  sha256: { "tone.wav": sha(wav), "bg.png": sha(png), bundle: sha(bundle), "harness.html": sha(html) },
  bytes: { "tone.wav": wav.length, "bg.png": png.length, bundle: Buffer.byteLength(bundle), "harness.html": Buffer.byteLength(html) },
  warnings: res.warnings.length,
};
writeFileSync(path.join(out, "manifest.json"), JSON.stringify(manifest, null, 2));
console.log(JSON.stringify(manifest, null, 2));
