// 전용 실행기 합성 도구 시험 v2 — 가짜 docker 대본으로 안전장치를 확인. 실제 Docker·SQL 0
// 실행: node tools/test-dedicated.mjs --runner <check-p1-revoke-dedicated.mjs> --cand <S5 폴더> --work <비어 있는 작업 폴더>
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, mkdirSync, cpSync, readdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : ""; };
const RUNNER = resolve(arg("--runner")), CAND = arg("--cand"), WORK = resolve(arg("--work"));
const P1 = "//GT1_MEGA/d/AIMaster/.ai/results/B2B-IT12-P1-RLS-DRAFT-CC-B2B-BACK-IT12-01";
const FAKE = pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), "fake-docker.mjs")).href;
const HOST = "npipe:////./pipe/docker_engine", CID = "c".repeat(64);
if (!arg("--runner") || !CAND || !arg("--work")) { console.error("--runner·--cand·--work 필요"); process.exit(2); }
mkdirSync(WORK, { recursive: true });
if (readdirSync(WORK).length) { console.error(`${WORK}가 비어 있지 않습니다`); process.exit(2); }
const tampered = join(WORK, "p1-tampered"); cpSync(P1, tampered, { recursive: true });
{ const f = join(tampered, "baseline", "migrations-prereq.json"); const j = JSON.parse(readFileSync(f, "utf8")); j.include[9].sha256 = "0".repeat(64); writeFileSync(f, JSON.stringify(j, null, 2)); }

// 한 프로세스 실행(비동기). 반환: 종료 코드·출력·호출 기록·실행 기록(JSON)·잠금 파일 상태
function runOne(tag, { sc = "happy", extra = ["--db"], env = {}, lock, state = "", cand = CAND }) {
  const dir = join(WORK, tag); mkdirSync(dir, { recursive: true });
  const log = join(dir, "calls.jsonl"); writeFileSync(log, "");
  const args = ["--import", FAKE, RUNNER, ...extra, "--cand", cand, "--log-dir", dir, "--lock-file", lock ?? join(dir, "run.lock")];
  return new Promise((res) => {
    const p = spawn(process.execPath, args, { env: { ...process.env, ...env, FAKE_LOG: log, FAKE_SCENARIO: sc, FAKE_STATE: state } });
    let out = ""; p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (out += d));
    const t = setTimeout(() => p.kill(), 240000);
    p.on("close", (code) => {
      clearTimeout(t);
      writeFileSync(join(dir, "out.txt"), out.replaceAll(WORK, "<work>").replaceAll(CAND, "<cand>"));
      const calls = readFileSync(log, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
      const recf = readdirSync(dir).find((f) => /^p1-dedicated-.*\.json$/.test(f));
      res({ tag, code, out, calls, rec: recf ? JSON.parse(readFileSync(join(dir, recf), "utf8")) : null });
    });
  });
}
const s = (x) => (x.args[0] === "--host" ? x.args.slice(2) : x.args);
const has = (c, sub) => c.some((x) => s(x)[0] === sub);
const rmOnlyOwn = (c) => { const r = c.filter((x) => s(x)[0] === "rm"); return r.length === 1 && s(r[0]).join(" ") === `rm -f ${CID}`; };
function runFlagsOk(c) {
  const r = c.find((x) => s(x)[0] === "run"); if (!r) return false; const a = s(r); const nx = (k) => a[a.indexOf(k) + 1];
  return a.includes("-d") && a.includes("--rm") && nx("--pull") === "never" && nx("--network") === "none" && nx("--tmpfs") === "/var/lib/postgresql/data"
    && !a.includes("-p") && !a.includes("--publish") && !a.some((x) => /^-v$|^--volume|^--mount/.test(x)) && nx("--name") === "qa-ap-p1rev"
    && a.at(-1) === "postgres@sha256:b0f9560a2de083e2cc7382e75f808c7381a32852a7ec49117deedb300e552b24"
    && a.includes("aimaster.task=B2B-IT12-P1") && a.some((x) => /^aimaster\.run=[0-9a-f-]{36}$/.test(x));
}
// 공통: 공용·다른 이름 0, 금지 명령 0, 동기 호출만, DOCKER_* 환경 0, 처음 두 호출(context) 뒤는 모두 --host <확인한 로컬 주소>, exec·logs·rm 대상은 자기 컨테이너뿐
function common(c) {
  const bad = [];
  if (c.some((x) => /aww-pg-test|shared-db/.test(x.args.join(" ")))) bad.push("공용·다른 이름");
  if (c.some((x) => ["pull", "start", "stop", "restart", "kill", "volume", "network", "system", "container"].includes(s(x)[0]))) bad.push("금지 명령");
  if (c.some((x) => !["execFileSync", "spawnSync"].includes(x.fn))) bad.push("비동기 호출");
  if (c.some((x) => (x.dockerEnv || []).length)) bad.push("DOCKER_* 환경 전달");
  if (c.slice(0, 2).some((x) => x.args[0] === "--host") || c.slice(2).some((x) => !(x.args[0] === "--host" && x.args[1] === HOST))) bad.push("호출 고정 누락");
  if (c.some((x) => ["exec", "logs", "rm"].includes(s(x)[0]) && !s(x).includes(CID))) bad.push("다른 컨테이너 대상");
  return bad;
}
const rows = []; let pass = 0, total = 0;
function judge(name, ok, note, results) {
  total++; const cb = results.flatMap((r) => common(r.calls));
  const fine = ok && cb.length === 0; if (fine) pass++;
  const line = `${fine ? "통과" : "실패"} ${name} — ${note}${cb.length ? " / " + [...new Set(cb)].join(",") : ""}`;
  rows.push(`| ${name} | ${note.replaceAll("|", "/")} | ${fine ? "통과" : "실패"}${cb.length ? " " + [...new Set(cb)].join(",") : ""} |`); console.log(line);
}
const one = async (name, opt, pred, text) => { const r = await runOne(name, opt); judge(name, pred(r) && r.out.includes(text), `종료 ${r.code}, docker 호출 ${r.calls.length}`, [r]); return r; };

await one("T0-no-db", { extra: [] }, (r) => r.code === 0 && r.calls.length === 0, "DB 검사 건너뜀");
await one("T1-prereq-sha-tampered", { extra: ["--db", "--p1", tampered] }, (r) => r.code === 2 && r.calls.length === 0, "정적 검사 실패");
await one("T2-no-cand", { cand: join(WORK, "NO-SUCH-CAND") }, (r) => r.code === 2 && r.calls.length === 0, "정적 검사 실패");
// 반례 1: 원격 환경(표시값·환경 변수·별도 context)
await one("T3-remote-context", { sc: "remote" }, (r) => r.code === 2 && r.calls.length === 2 && !has(r.calls, "run"), "로컬 엔진이 아닙니다");
await one("T3b-env-DOCKER_HOST", { env: { DOCKER_HOST: "tcp://10.0.0.5:2376" } }, (r) => r.code === 2 && r.calls.length === 0, "환경 변수가 있습니다");
await one("T3c-env-DOCKER_CONTEXT", { env: { DOCKER_CONTEXT: "remote-ctx" } }, (r) => r.code === 2 && r.calls.length === 0, "환경 변수가 있습니다");
await one("T4-same-name-exists", { sc: "samename" }, (r) => r.code === 2 && !has(r.calls, "run") && !has(r.calls, "rm"), "컨테이너가 이미 있습니다");
await one("T5-image-missing", { sc: "noimage" }, (r) => r.code === 2 && !has(r.calls, "run"), "로컬에 없습니다");
await one("T5b-digest-mismatch", { sc: "digest" }, (r) => r.code === 2 && !has(r.calls, "run"), "digest가 고정값과 다릅니다");
{ const r = await runOne("T6-label-mismatch-no-rm", { sc: "label-mismatch" });
  judge("T6-label-mismatch-no-rm", r.code === 3 && has(r.calls, "run") && !has(r.calls, "rm") && r.out.includes("label이 달라") && existsSync(join(WORK, r.tag, "run.lock")) && r.rec?.lockKept === true, `종료 ${r.code}, 잠금 남김 ${r.rec?.lockKept}`, [r]); }
await one("T7-label-task-exists", { sc: "concurrent" }, (r) => r.code === 2 && !has(r.calls, "run"), "동시 실행 금지");
await one("T8-other-container-changed", { sc: "shared-changed" }, (r) => r.code === 2 && rmOnlyOwn(r.calls), "E4 다른 컨테이너 상태");
{ const r = await runOne("T9-sql-fail-cleanup", {});
  judge("T9-sql-fail-cleanup", r.code === 2 && rmOnlyOwn(r.calls) && runFlagsOk(r.calls) && !existsSync(join(WORK, r.tag, "run.lock")) && r.rec?.dockerHost === HOST, `종료 ${r.code}, 잠금 해제 ${!existsSync(join(WORK, r.tag, "run.lock"))}`, [r]); }
await one("T10-exception-cleanup", { sc: "inspect-throws" }, (r) => r.code === 2 && rmOnlyOwn(r.calls), "예외: ");
await one("T11-never-ready", { sc: "never-ready" }, (r) => r.code === 2 && rmOnlyOwn(r.calls), "60초 안에");
// 반례 2: 동시 시도
{ const lock = join(WORK, "T12-lock-exists.lock"); const foreign = JSON.stringify({ runId: "someone-else" }) + "\n"; writeFileSync(lock, foreign);
  const r = await runOne("T12-lock-exists", { lock });
  judge("T12-lock-exists", r.code === 2 && r.calls.length === 0 && r.out.includes("잠금이 이미 있습니다") && readFileSync(lock, "utf8") === foreign, `종료 ${r.code}, docker 호출 ${r.calls.length}, 남의 잠금 그대로`, [r]); }
{ const lock = join(WORK, "T13-shared.lock");
  const [a, b] = await Promise.all([runOne("T13-concurrent-A", { sc: "slow-hold", lock }), runOne("T13-concurrent-B", { sc: "slow-hold", lock })]);
  const [win, lose] = a.calls.length ? [a, b] : [b, a];
  judge("T13-concurrent-same-lock", win.code === 2 && rmOnlyOwn(win.calls) && lose.code === 2 && lose.calls.length === 0 && lose.out.includes("잠금이 이미 있습니다") && !existsSync(lock),
    `실행 ${win.tag.slice(-1)}(호출 ${win.calls.length}) / 거부 ${lose.tag.slice(-1)}(호출 ${lose.calls.length}), 끝난 뒤 잠금 없음`, [a, b]); }
{ const state = join(WORK, "T14-engine-name.state");
  const [a, b] = await Promise.all([runOne("T14-name-race-A", { sc: "slow-hold", state }), runOne("T14-name-race-B", { sc: "slow-hold", state })]);
  const withRm = [a, b].filter((r) => has(r.calls, "rm")); const lose = [a, b].find((r) => !has(r.calls, "rm"));
  judge("T14-engine-name-race", withRm.length === 1 && rmOnlyOwn(withRm[0].calls) && lose && has(lose.calls, "run") && lose.code === 2 && lose.out.includes("Conflict") && [a, b].every((r) => r.rec),
    `잠금을 따로 둬도 엔진 이름 충돌로 한쪽만 run 성공, 진 쪽 rm 0·종료 ${lose?.code}`, [a, b]); }
// 반례 3: 정리 명령 실패
{ const r = await runOne("T15-rm-throws", { sc: "rm-throws" });
  judge("T15-rm-throws", r.code === 3 && r.rec?.steps?.some((x) => x.step === "cleanup" && x.ok === false && /rm boom/.test(x.error || "")) && r.rec?.lockKept === true && existsSync(join(WORK, r.tag, "run.lock")),
    `종료 ${r.code}, 기록 남음 ${!!r.rec}, 잠금 남김 ${r.rec?.lockKept}`, [r]); }
{ const r = await runOne("T16-final-compare-throws", { sc: "others-throws" });
  judge("T16-final-compare-throws", r.code === 2 && rmOnlyOwn(r.calls) && r.rec?.othersSame === false && /ps boom/.test(r.rec?.othersError || "") && !existsSync(join(WORK, r.tag, "run.lock")),
    `종료 ${r.code}, E4 비교 실패 기록, 잠금 해제`, [r]); }
// 원문 검사
{ const src = readFileSync(RUNNER, "utf8");
  const g1 = !/aww-pg-test/.test(src);
  const g2 = (src.match(/execFileSync\("docker"|spawnSync\("docker"/g) || []).length === 2;   // dk·dspawn 두 도우미뿐
  total += 2; if (g1) pass++; if (g2) pass++;
  console.log(`${g1 ? "통과" : "실패"} G1-no-shared-name-in-source`); console.log(`${g2 ? "통과" : "실패"} G2-docker-calls-only-via-pinned-helpers`);
  rows.push(`| G1-no-shared-name-in-source | 원문 | ${g1 ? "통과" : "실패"} |`, `| G2-docker-calls-only-via-pinned-helpers | 원문의 docker 직접 호출 2곳(도우미) | ${g2 ? "통과" : "실패"} |`); }
writeFileSync(join(WORK, "SUMMARY.md"), `| 경우 | 결과 | 판정 |\n|---|---|---|\n${rows.join("\n")}\n\n합계 ${pass}/${total}\n`);
console.log(pass === total ? `전부 통과 ${pass}/${total}` : `실패 ${total - pass}/${total}`);
process.exit(pass === total ? 0 : 1);
