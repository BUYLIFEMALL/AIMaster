// 합성 docker(시나리오 대본) — child_process의 docker 호출만 가로채 기록하고 대본대로 답한다. 실제 Docker·DB 접속 0
// 환경 변수: FAKE_LOG(JSONL 기록 파일), FAKE_SCENARIO(아래 이름)
import { createRequire, syncBuiltinESMExports } from "node:module";
import { appendFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const cp = require("node:child_process");
const LOG = process.env.FAKE_LOG, SC = process.env.FAKE_SCENARIO || "happy";
const SHARED = "1".repeat(64), CID = "c".repeat(64);
const DIGEST = "sha256:b0f9560a2de083e2cc7382e75f808c7381a32852a7ec49117deedb300e552b24";
let running = false, runId = "", psCalls = 0, stubFailed = false;
const rec = (fn, args) => appendFileSync(LOG, JSON.stringify({ fn, args }) + "\n");
const fail = (msg) => { const e = new Error(msg); e.status = 1; throw e; };
function answer(args) {
  const a = args.join(" ");
  if (a === "context show") return "default";
  if (a.startsWith("context inspect")) return SC === "remote" ? "tcp://10.0.0.5:2376" : "npipe:////./pipe/docker_engine";
  if (a.startsWith("image inspect")) { if (SC === "noimage") fail("Error: No such image"); return SC === "digest" ? '["postgres@sha256:' + "0".repeat(64) + '"]' : `["postgres@${DIGEST}"]`; }
  if (a.startsWith("ps -a -q --filter label=")) return SC === "concurrent" ? "deadbeef" : "";
  if (a.startsWith("ps -a -q --filter name=")) return SC === "samename" ? "feedface" : "";
  if (a === "ps -a -q --no-trunc") { psCalls++; return [SHARED, ...(running ? [CID] : [])].join("\n"); }
  if (a.startsWith("inspect -f {{.Id}}|{{.Name}}")) { const st = SC === "shared-changed" && psCalls > 1 ? "running" : "exited"; return `${SHARED}|/shared-db|${st}|2026-11-29T00:00:00Z|0|sha256:aaaa`; }
  if (args[0] === "run") { runId = (args.find((x) => x.startsWith("aimaster.run=")) || "").split("=")[1]; running = true; return CID; }
  if (a.startsWith("inspect -f {{.Image}}|{{.HostConfig.NetworkMode}}")) { if (SC === "inspect-throws") fail("Error: inspect boom"); return `sha256:img|none|0|${runId}`; }
  if (a.startsWith('inspect -f {{.Id}}|{{index .Config.Labels "aimaster.task"}}')) return SC === "label-mismatch" ? `${CID}|B2B-IT12-P1|someone-else` : `${CID}|B2B-IT12-P1|${runId}`;
  if (args[0] === "rm") { running = false; return ""; }
  if (args[0] === "exec") {
    const sql = args[args.length - 1];
    if (sql === "select 1") return "1";
    if (/^select count\(\*\) from pg_database/.test(sql)) return "0";
    if (/^select oid from pg_database/.test(sql)) return "16384";
    return "";
  }
  fail("fake: 대본에 없는 호출 " + a);
}
const orig = { execFileSync: cp.execFileSync, spawnSync: cp.spawnSync };
cp.execFileSync = (cmd, args = [], opts) => {
  if (String(cmd) !== "docker") return orig.execFileSync(cmd, args, opts);
  rec("execFileSync", args); return answer(args);
};
cp.spawnSync = (cmd, args = [], opts) => {
  if (String(cmd) !== "docker") return orig.spawnSync(cmd, args, opts);
  rec("spawnSync", args);
  if (args[0] === "logs") return { status: 0, stdout: SC === "never-ready" ? "initdb: running" : "PostgreSQL init process complete; ready for start up.", stderr: "" };
  if (args[0] === "exec" && args.includes("select 1")) return { status: 0, stdout: "1\n", stderr: "" };
  if (args[0] === "exec" && args.includes("-f")) { stubFailed = true; return { status: 3, stdout: "", stderr: "ERROR:  fake stop at first SQL file\n" }; }
  return { status: 1, stdout: "", stderr: "fake: 대본에 없는 spawn" };
};
for (const name of ["execFile", "spawn", "execSync", "exec"]) { const o = cp[name]; cp[name] = (cmd, ...r) => { if (/docker/.test(String(cmd))) { rec(name, [String(cmd)]); throw new Error("fake: 비동기 docker 호출 금지"); } return o(cmd, ...r); }; }
syncBuiltinESMExports();
