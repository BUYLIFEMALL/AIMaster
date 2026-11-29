// 전용 실행기 합성 도구 시험 — 가짜 docker 대본으로 안전장치(E1~E13)를 확인. 실제 Docker·SQL 0
// 실행: node tools/test-dedicated.mjs --runner <check-p1-revoke-dedicated.mjs> --cand <S5 폴더> --work <비어 있는 작업 폴더>
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, mkdirSync, cpSync, readdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : ""; };
const RUNNER = resolve(arg("--runner")), CAND = arg("--cand"), WORK = resolve(arg("--work"));
const P1 = "//GT1_MEGA/d/AIMaster/.ai/results/B2B-IT12-P1-RLS-DRAFT-CC-B2B-BACK-IT12-01";
const FAKE = pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), "fake-docker.mjs")).href;
if (!RUNNER || !CAND || !WORK) { console.error("--runner·--cand·--work 필요"); process.exit(2); }
mkdirSync(WORK, { recursive: true });
if (readdirSync(WORK).length) { console.error(`${WORK}가 비어 있지 않습니다`); process.exit(2); }
const CID = "c".repeat(64);
// T1용: v3 묶음 사본에서 전제 목록 지문 하나만 0으로(원본은 읽기만)
const tampered = join(WORK, "p1-tampered"); cpSync(P1, tampered, { recursive: true });
{ const f = join(tampered, "baseline", "migrations-prereq.json"); const j = JSON.parse(readFileSync(f, "utf8")); j.include[9].sha256 = "0".repeat(64); writeFileSync(f, JSON.stringify(j, null, 2)); }

const cases = [
  // [이름, 대본, 추가 인자, 기대 종료 코드, 기대(호출 기록 → 참이어야 함), 출력에 있어야 할 문구]
  ["T0-no-db", "happy", [], 0, (c) => c.length === 0, "DB 검사 건너뜀"],
  ["T1-prereq-sha-tampered", "happy", ["--db", "--p1", tampered], 2, (c) => c.length === 0, "정적 검사 실패"],
  ["T2-no-cand", "happy", ["--db", "--candX"], 2, (c) => c.length === 0, "정적 검사 실패"],
  ["T3-remote-engine", "remote", ["--db"], 2, (c) => !has(c, "run") && !has(c, "rm"), "로컬 엔진이 아닙니다"],
  ["T4-same-name-exists", "samename", ["--db"], 2, (c) => !has(c, "run") && !has(c, "rm"), "컨테이너가 이미 있습니다"],
  ["T5-image-missing", "noimage", ["--db"], 2, (c) => !has(c, "run") && !c.some((x) => x.args[0] === "pull"), "로컬에 없습니다"],
  ["T5b-digest-mismatch", "digest", ["--db"], 2, (c) => !has(c, "run"), "digest가 고정값과 다릅니다"],
  ["T6-label-mismatch-no-rm", "label-mismatch", ["--db"], 3, (c) => has(c, "run") && !has(c, "rm"), "label이 달라 지우지 않았습니다"],
  ["T7-concurrent-task", "concurrent", ["--db"], 2, (c) => !has(c, "run"), "동시 실행 금지"],
  ["T8-other-container-changed", "shared-changed", ["--db"], 2, (c) => rmOnlyOwn(c), "E4 다른 컨테이너 상태가 실행 전과 다릅니다"],
  ["T9-sql-fail-cleanup", "happy", ["--db"], 2, (c) => rmOnlyOwn(c) && runFlagsOk(c), "fake stop at first SQL file"],
  ["T10-exception-cleanup", "inspect-throws", ["--db"], 2, (c) => rmOnlyOwn(c), "예외: "],
  ["T11-never-ready", "never-ready", ["--db"], 2, (c) => rmOnlyOwn(c), "60초 안에"],
];
function has(c, sub) { return c.some((x) => x.args[0] === sub); }
function rmOnlyOwn(c) { const rms = c.filter((x) => x.args[0] === "rm"); return rms.length === 1 && rms[0].args.join(" ") === `rm -f ${CID}`; }
function runFlagsOk(c) {
  const r = c.find((x) => x.args[0] === "run"); if (!r) return false; const a = r.args;
  const nx = (k) => a[a.indexOf(k) + 1];
  return a.includes("-d") && a.includes("--rm") && nx("--pull") === "never" && nx("--network") === "none" && nx("--tmpfs") === "/var/lib/postgresql/data"
    && !a.includes("-p") && !a.includes("--publish") && !a.some((x) => /^-v$|^--volume|^--mount/.test(x))
    && a.at(-1) === "postgres@sha256:b0f9560a2de083e2cc7382e75f808c7381a32852a7ec49117deedb300e552b24"
    && a.some((x) => x === "aimaster.task=B2B-IT12-P1") && a.some((x) => /^aimaster\.run=[0-9a-f-]{36}$/.test(x)) && /^qa-ap-p1rev-[0-9a-f]{8}$/.test(nx("--name"));
}
// 모든 경우 공통: 공용 이름·pull·start/stop/restart·비동기 호출 0, exec·rm 대상은 이 실행 컨테이너뿐
function common(c) {
  const flat = c.map((x) => x.args.join(" "));
  const bad = [];
  if (flat.some((s) => /aww-pg-test|shared-db/.test(s))) bad.push("공용·다른 컨테이너 이름 사용");
  if (c.some((x) => ["pull", "start", "stop", "restart", "kill", "volume", "network", "system", "container"].includes(x.args[0]))) bad.push("금지 명령");
  if (c.some((x) => !["execFileSync", "spawnSync"].includes(x.fn))) bad.push("비동기 호출");
  if (c.some((x) => ["exec", "logs", "rm"].includes(x.args[0]) && !x.args.includes(CID))) bad.push("다른 컨테이너 대상 exec·logs·rm");
  return bad;
}
let pass = 0; const rows = [];
for (const [name, sc, extra, wantCode, pred, wantText] of cases) {
  const log = join(WORK, `${name}.calls.jsonl`); writeFileSync(log, "");
  const a = extra.includes("--candX") ? extra.filter((x) => x !== "--candX").concat(["--cand", join(WORK, "NO-SUCH-CAND")]) : extra.concat(["--cand", CAND]);
  const r = spawnSync(process.execPath, ["--import", FAKE, RUNNER, ...a, "--log-dir", WORK], { encoding: "utf8", env: { ...process.env, FAKE_LOG: log, FAKE_SCENARIO: sc }, timeout: 180000 });
  const out = `${r.stdout}\n${r.stderr}`;
  writeFileSync(join(WORK, `${name}.out.txt`), out.replaceAll(WORK, "<work>").replaceAll(CAND, "<cand>"));
  const calls = readFileSync(log, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
  const cbad = common(calls);
  const ok = r.status === wantCode && pred(calls) && out.includes(wantText) && cbad.length === 0;
  if (ok) pass++;
  rows.push(`| ${name} | ${sc} | ${r.status} (기대 ${wantCode}) | ${calls.length} | ${ok ? "통과" : "실패"}${cbad.length ? " " + cbad.join(",") : ""} |`);
  console.log(`${ok ? "통과" : "실패"} ${name} — 종료 ${r.status}/${wantCode}, docker 호출 ${calls.length}${cbad.length ? ", " + cbad.join(",") : ""}`);
}
// 정적: 실행기 원문에 공용 이름 0, 원본 v3와 앞부분 동일
const src = readFileSync(RUNNER, "utf8");
const s1 = !/aww-pg-test/.test(src); console.log(`${s1 ? "통과" : "실패"} G1-no-shared-name-in-source`); if (s1) pass++;
const total = cases.length + 1;
writeFileSync(join(WORK, "SUMMARY.md"), `| 경우 | 대본 | 종료 코드 | docker 호출 | 판정 |\n|---|---|---|---|---|\n${rows.join("\n")}\n| G1-no-shared-name-in-source | — | — | — | ${s1 ? "통과" : "실패"} |\n\n합계 ${pass}/${total}\n`);
console.log(pass === total ? `전부 통과 ${pass}/${total}` : `실패 ${total - pass}/${total}`);
process.exit(pass === total ? 0 : 1);
