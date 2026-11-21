// 패키지 설치마법사 ⑧단계 안전장치 격리 회귀 시험(2026-11-21 Threads 운영 사고·Master A2). 가짜 npx 로 실제 Vercel 에 접속하지 않는다.
// 실행: node scripts/kit-wizard-guard.test.cjs . <빈 임시 폴더>   (bash·powershell 필요, 맥·윈도우 각 9건)
// 사용: node guard_harness.cjs <setup.sh 또는 setup.ps1 경로> <작업 폴더>
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const [, , ROOT_REPO, WORK] = process.argv;
fs.rmSync(WORK, { recursive: true, force: true });
fs.mkdirSync(WORK, { recursive: true });

const sh = fs.readFileSync(path.join(ROOT_REPO, "scripts/kit-template/setup.sh"), "utf8").replace(/\r\n/g, "\n");
const ps = fs.readFileSync(path.join(ROOT_REPO, "scripts/kit-template/setup.ps1"), "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
function grab(src, start, endRe) {
  const i = src.indexOf(start);
  if (i < 0) throw new Error("블록 없음: " + start);
  const rest = src.slice(i);
  const m = rest.match(endRe);
  return rest.slice(0, m.index + m[0].length);
}
const SH_G1 = grab(sh, "# 같은 이름 프로젝트가 이미 있으면", /\n  done\nfi\n/);
const SH_G2 = grab(sh, "# 연결된 프로젝트가 이번 사이트 이름과 다르면", /\n  pause_exit 1\nfi\n(?![\s\S]*?^\s*warn "이 폴더는)/m);
const PS_G1 = grab(ps, "# 같은 이름 프로젝트가 이미 있으면", /\n  \}\n\}\n/);
const PS_G2 = grab(ps, "# 연결된 프로젝트가 이번 사이트 이름과 다르면", /\n  Read-Host "  Enter" \| Out-Null; exit 1\n\}\n(?=# 폴더가 GitHub)/);

const SH_STUB = `npx() { case "$5" in
  threads) echo '{"id":"prj_x","name":"threads"}'; return 0;;
  absent-site|my-new-site) echo '{"status":"error","reason":"project_not_found","message":"There is no project for \\"'$5'\\""}'; return 1;;
  authfail-site) echo 'Error: The specified scope does not exist'; return 1;;
  netfail-site) echo 'Error: request to https://api.vercel.com failed, reason: getaddrinfo ENOTFOUND'; return 1;;
  *) echo 'unexpected'; return 9;; esac; }
ask() { echo "absent-site"; }
env_set() { echo "  env_set $1=$2"; }
warn() { echo "  [주의] $1"; }
pause_exit() { echo "  → 멈춤"; exit "$1"; }
UPDATE_MODE=0; VERCEL_SCOPE=""; SHORT=threads-posting
`;
const PS_STUB = `function npx { $n = $args[4]
  switch ($n) {
    "threads" { '{"id":"prj_x","name":"threads"}'; $global:LASTEXITCODE = 0 }
    { $_ -in "absent-site","my-new-site" } { '{"status":"error","reason":"project_not_found","message":"There is no project"}'; $global:LASTEXITCODE = 1 }
    "authfail-site" { 'Error: The specified scope does not exist'; $global:LASTEXITCODE = 1 }
    "netfail-site" { 'Error: request to https://api.vercel.com failed, reason: getaddrinfo ENOTFOUND'; $global:LASTEXITCODE = 1 }
    default { 'unexpected'; $global:LASTEXITCODE = 9 } } }
function Native([scriptblock]$b) { & $b }
function Ask($q, $d) { return "absent-site" }
function EnvSet($n, $v) { Write-Output "  EnvSet $n=$v" }
function Warn($t) { Write-Output "  [WARN] $t" }
function Read-Host { }
$UpdateMode = $false; $vercelScope = ""; $KitInfo = [pscustomobject]@{ shortName = "threads-posting"; extraEnv = @() }
`;

// 경우: [이름, 블록, 초기 프로젝트 이름, project.json 내용(null=파일 없음), 기대 종료 코드, 기대 최종 이름]
const cases = [
  ["G1 이미 있음(threads) → 새 이름(absent-site)으로 바꾸고 진행", "G1", "threads", null, 0, "absent-site"],
  ["G1 없음 확정(project_not_found) → 그대로 진행", "G1", "my-new-site", null, 0, "my-new-site"],
  ["G1 권한·로그인 오류 → 연결 전 멈춤", "G1", "authfail-site", null, 1, null],
  ["G1 네트워크 오류 → 연결 전 멈춤", "G1", "netfail-site", null, 1, null],
  ["G2 연결 파일 없음 → 배포 전 멈춤", "G2", "demo-site", null, 1, null],
  ["G2 연결 파일 형식 깨짐 → 멈춤", "G2", "demo-site", "projectName:demo-site", 1, null],
  ["G2 projectName 비어 있음 → 멈춤", "G2", "demo-site", '{"projectId":"x","projectName":""}', 1, null],
  ["G2 이름 다름(threads) → 멈춤", "G2", "demo-site", '{"projectName":"threads"}', 1, null],
  ["G2 이름 같음 → 통과", "G2", "demo-site", '{"projectName":"demo-site"}', 0, "demo-site"],
];

let pass = 0, fail = 0;
const lines = [];
for (const [shell, run] of [["sh", runSh], ["ps1", runPs]]) {
  cases.forEach(([label, block, proj, json, wantCode, wantName], idx) => {
    const dir = path.join(WORK, `${shell}-${idx}`);
    fs.mkdirSync(dir, { recursive: true });
    if (json !== null) { fs.mkdirSync(path.join(dir, ".vercel")); fs.writeFileSync(path.join(dir, ".vercel", "project.json"), json); }
    const { code, out } = run(dir, block, proj);
    const finalName = (out.match(/FINAL=([^\r\n]*)/) || [])[1] ?? null;
    const ok = code === wantCode && (wantName === null || finalName === wantName);
    ok ? pass++ : fail++;
    lines.push(`${ok ? "PASS" : "FAIL"} [${shell}] ${label} — 종료 ${code}${finalName !== null ? `, 최종 이름 ${finalName}` : ""}`);
  });
}
console.log(lines.join("\n"));
console.log(`\n합계: 통과 ${pass} / 실패 ${fail}`);
process.exit(fail ? 1 : 0);

function runSh(dir, block, proj) {
  const body = SH_STUB + `PROGRAM_DIR='${dir.replace(/\\/g, "/")}'; PROJECT='${proj}'\n` + (block === "G1" ? SH_G1 : SH_G2) + `echo "FINAL=$PROJECT"\n`;
  const f = path.join(dir, "t.sh");
  fs.writeFileSync(f, body);
  const r = spawnSync("bash", [f], { encoding: "utf8" });
  return { code: r.status, out: (r.stdout || "") + (r.stderr || "") };
}
function runPs(dir, block, proj) {
  const body = PS_STUB + `$ProgramDir = '${dir}'; $project = '${proj}'\n` + (block === "G1" ? PS_G1 : PS_G2) + `Write-Output "FINAL=$project"\nexit 0\n`;
  const f = path.join(dir, "t.ps1");
  fs.writeFileSync(f, "\uFEFF" + body.replace(/\n/g, "\r\n"));
  const r = spawnSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", f], { encoding: "utf8" });
  return { code: r.status, out: (r.stdout || "") + (r.stderr || "") };
}
