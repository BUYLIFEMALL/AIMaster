// 대량 삭제 검사(scripts/check-index-health.mjs) --push 자동 시험 — 2026-11-28 (Claude-macb2bfront, 맥미니)
// 빈 임시 저장소(bulk 파일 + 검사 스크립트 1개)에 검사를 복사해 pre-push 입력을 직접 넣어 실행한다(이 저장소·원격은 건드리지 않음).
// 실행: node --test scripts/check-index-health.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { assertScratchRepo } from "./assert-scratch-repo.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ZERO = "0".repeat(40);

function repo(fileCount) {
  const dir = mkdtempSync(join(tmpdir(), "index-health-test-"));
  mkdirSync(join(dir, "scripts"));
  copyFileSync(join(HERE, "check-index-health.mjs"), join(dir, "scripts", "check-index-health.mjs"));
  const git = (...a) => execFileSync("git", a, { cwd: dir, encoding: "utf8" }).trim();
  git("init", "-q", "-b", "master");
  assertScratchRepo(dir);
  git("config", "user.email", "t@t"); git("config", "user.name", "t"); git("config", "core.autocrlf", "false");
  mkdirSync(join(dir, "bulk"));
  for (let i = 0; i < fileCount; i++) writeFileSync(join(dir, "bulk", `f${i}.txt`), `${i}\n`);
  git("add", "-A"); git("commit", "-qm", "base");
  const commit = (msg, fn) => { fn(); git("add", "-A"); git("commit", "-qm", msg, "--allow-empty"); return git("rev-parse", "HEAD"); };
  const push = (local, remote, env = {}) => spawnSync(process.execPath, ["scripts/check-index-health.mjs", "--push"], { cwd: dir, encoding: "utf8", input: `refs/heads/master ${local} refs/heads/master ${remote}\n`, env: { ...process.env, ...env } });
  const rmBulk = (from, to) => { for (let i = from; i < to; i++) rmSync(join(dir, "bulk", `f${i}.txt`)); };
  return { dir, git, commit, push, rmBulk, done: () => rmSync(dir, { recursive: true, force: true }) };
}

test("작은 삭제만 있는 여러 커밋은 통과", () => {
  const r = repo(300);
  const base = r.git("rev-parse", "HEAD");
  r.commit("rm 10", () => r.rmBulk(0, 10));
  r.commit("add", () => writeFileSync(join(r.dir, "new.txt"), "x\n"));
  const tip = r.commit("rm 40", () => r.rmBulk(10, 50));
  const p = r.push(tip, base);
  assert.equal(p.status, 0, p.stderr);
  r.done();
});

test("한 커밋이 50개 넘게 지우면 그 커밋 이름과 트리 수로 막음", () => {
  const r = repo(300);
  const base = r.git("rev-parse", "HEAD");
  r.commit("ok", () => r.rmBulk(0, 5));
  const bad = r.commit("mass delete", () => r.rmBulk(5, 65));
  const tip = r.commit("after", () => writeFileSync(join(r.dir, "a.txt"), "a\n"));
  const p = r.push(tip, base);
  assert.equal(p.status, 1);
  assert.match(p.stderr, new RegExp(`커밋 ${bad.slice(0, 9)} 「mass delete」: 파일 60개 삭제, 트리 296 → 236개`));
  assert.doesNotMatch(p.stderr, /「ok」/);
  r.done();
});

test("트리가 절반 아래로 줄어든 커밋도 막음(삭제 검사에 포함)", () => {
  const r = repo(300);
  const base = r.git("rev-parse", "HEAD");
  const tip = r.commit("shrink", () => r.rmBulk(0, 200));
  const p = r.push(tip, base);
  assert.equal(p.status, 1);
  assert.match(p.stderr, /파일 200개 삭제, 트리 301 → 101개/);
  r.done();
});

test("병합 커밋은 첫 번째 부모와 비교 — 옆 가지에서 들어온 삭제는 그 커밋에서만 셈", () => {
  const r = repo(300);
  const base = r.git("rev-parse", "HEAD");
  r.git("checkout", "-q", "-b", "side");
  const sideBad = r.commit("side mass", () => r.rmBulk(0, 60));
  r.git("checkout", "-q", "master");
  r.commit("main small", () => writeFileSync(join(r.dir, "m.txt"), "m\n"));
  r.git("merge", "-q", "--no-edit", "side");
  const merge = r.git("rev-parse", "HEAD");
  const p = r.push(merge, base);
  assert.equal(p.status, 1);
  assert.match(p.stderr, new RegExp(`커밋 ${sideBad.slice(0, 9)} 「side mass」`));
  assert.match(p.stderr, new RegExp(`커밋 ${merge.slice(0, 9)} 「Merge branch`)); // 첫 부모 기준 60개 삭제(예전 방식과 같음)
  r.done();
});

test("승인 환경변수가 있으면 막힌 내용을 알리고 통과", () => {
  const r = repo(300);
  const base = r.git("rev-parse", "HEAD");
  const tip = r.commit("approved", () => r.rmBulk(0, 80));
  const p = r.push(tip, base, { AIMASTER_ALLOW_MASS_DELETE: "1" });
  assert.equal(p.status, 0);
  assert.match(p.stderr, /통과시킵니다/);
  r.done();
});

test("새 브랜치(원격 없음)·브랜치 삭제 입력도 처리", () => {
  const r = repo(300);
  const tip = r.commit("rm 70 on new branch", () => r.rmBulk(0, 70));
  const p = r.push(tip, ZERO);
  assert.equal(p.status, 1);
  assert.match(p.stderr, /파일 70개 삭제/);
  const del = spawnSync(process.execPath, ["scripts/check-index-health.mjs", "--push"], { cwd: r.dir, encoding: "utf8", input: `(delete) ${ZERO} refs/heads/x ${tip}\n` });
  assert.equal(del.status, 0);
  r.done();
});

test("커밋이 많아도 git 호출 수가 커밋 수에 비례하지 않음(400커밋 빠르게)", () => {
  const r = repo(60);
  const base = r.git("rev-parse", "HEAD");
  for (let i = 0; i < 400; i++) r.git("commit", "-qm", `e${i}`, "--allow-empty");
  const tip = r.git("rev-parse", "HEAD");
  const t = Date.now();
  const p = r.push(tip, base);
  assert.equal(p.status, 0, p.stderr);
  assert.ok(Date.now() - t < 5000, `너무 느림 ${Date.now() - t}ms`);
  r.done();
});

test("중간 커밋만 대량 삭제했다가 다음 커밋에서 되살려도 막음(끝 트리는 같아도 커밋마다 검사)", () => {
  const r = repo(300);
  const base = r.git("rev-parse", "HEAD");
  const bad = r.commit("mid mass delete", () => r.rmBulk(0, 120));
  const tip = r.commit("restore", () => { for (let i = 0; i < 120; i++) writeFileSync(join(r.dir, "bulk", `f${i}.txt`), `${i}\n`); });
  assert.equal(r.git("ls-tree", "-r", "--name-only", tip).split("\n").length, r.git("ls-tree", "-r", "--name-only", base).split("\n").length);
  const p = r.push(tip, base);
  assert.equal(p.status, 1);
  assert.match(p.stderr, new RegExp(`커밋 ${bad.slice(0, 9)} 「mid mass delete」: 파일 120개 삭제, 트리 301 → 181개`));
  assert.doesNotMatch(p.stderr, /「restore」/);
  r.done();
});

test("여러 ref를 한 번에 올리면 각 줄을 따로 검사", () => {
  const r = repo(300);
  const base = r.git("rev-parse", "HEAD");
  const okTip = r.commit("small", () => r.rmBulk(0, 3));
  r.git("checkout", "-q", "-b", "other", base);
  const badTip = r.commit("other mass", () => r.rmBulk(100, 170));
  const input = `refs/heads/master ${okTip} refs/heads/master ${base}\nrefs/heads/other ${badTip} refs/heads/other ${base}\n`;
  const p = spawnSync(process.execPath, ["scripts/check-index-health.mjs", "--push"], { cwd: r.dir, encoding: "utf8", input });
  assert.equal(p.status, 1);
  assert.match(p.stderr, /「other mass」: 파일 70개 삭제/);
  assert.doesNotMatch(p.stderr, /「small」/);
  r.done();
});

test("새 방식(git log --diff-merges)이 실패하면 예전 커밋별 검사로 돌아가 같은 결과", () => {
  const r = repo(300);
  const base = r.git("rev-parse", "HEAD");
  r.commit("mid mass delete", () => r.rmBulk(0, 120));
  const tip = r.commit("restore", () => { for (let i = 0; i < 120; i++) writeFileSync(join(r.dir, "bulk", `f${i}.txt`), `${i}\n`); });
  // PATH 앞에 가짜 git: --diff-merges가 들어간 호출만 실패시키고 나머지는 진짜 git으로 넘김(옛 git 흉내)
  const bin = mkdtempSync(join(tmpdir(), "fake-git-"));
  const realGit = execFileSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).trim();
  writeFileSync(join(bin, "git"), `#!/bin/sh\nfor a in "$@"; do [ "$a" = "--diff-merges=first-parent" ] && { echo x >> \"${join(bin, "rejected")}\"; echo "unknown option" >&2; exit 129; }; done\nexec "${realGit}" "$@"\n`, { mode: 0o755 });
  const p = r.push(tip, base, { PATH: `${bin}:${process.env.PATH}` });
  assert.equal(p.status, 1);
  assert.match(p.stderr, /「mid mass delete」: 파일 120개 삭제, 트리 301 → 181개/);
  assert.ok(existsSync(join(bin, "rejected")), "가짜 git이 새 방식 호출을 실제로 거절했어야 함");
  rmSync(bin, { recursive: true, force: true });
  r.done();
});

// 2026-11-28 Codex-master 반례(msg_f18a0d5cb286): 내용 그대로 이름만 바꾼 파일은 예전처럼 삭제로 세지 않는다
const mvBulk = (r, from, to) => { mkdirSync(join(r.dir, "moved"), { recursive: true }); for (let i = from; i < to; i++) r.git("mv", `bulk/f${i}.txt`, `moved/f${i}.txt`); };

test("이름만 바꾼 파일 55개(내용 그대로)는 예전처럼 통과", () => {
  const r = repo(300);
  const base = r.git("rev-parse", "HEAD");
  const tip = r.commit("rename 55", () => mvBulk(r, 0, 55));
  const p = r.push(tip, base);
  assert.equal(p.status, 0, p.stderr);
  r.done();
});

test("이름 변경 55개와 실제 삭제 60개가 섞이면 실제 삭제만 세어 막음", () => {
  const r = repo(300);
  const base = r.git("rev-parse", "HEAD");
  const tip = r.commit("rename 55 + delete 60", () => { mvBulk(r, 0, 55); r.rmBulk(100, 160); });
  const p = r.push(tip, base);
  assert.equal(p.status, 1);
  assert.match(p.stderr, /「rename 55 \+ delete 60」: 파일 60개 삭제, 트리 301 → 241개/);
  r.done();
});

test("이름 변경 55개 + 실제 삭제 40개(합치면 95, 실제는 50 이하)는 통과", () => {
  const r = repo(300);
  const base = r.git("rev-parse", "HEAD");
  const tip = r.commit("rename 55 + delete 40", () => { mvBulk(r, 0, 55); r.rmBulk(100, 140); });
  const p = r.push(tip, base);
  assert.equal(p.status, 0, p.stderr);
  r.done();
});

test("파일 이름이 @@·줄바꿈·띄어쓰기·커밋 번호처럼 생겨도 삭제 수를 바르게 셈(-z 레코드 경계)", () => {
  const r = repo(0);
  const base = r.git("rev-parse", "HEAD");
  const odd = ["@@trap", "line\nbreak", "sp ace", "a".repeat(40)];
  r.commit("odd names", () => { for (let i = 0; i < 60; i++) writeFileSync(join(r.dir, `${odd[i % 4]}-${i}`), `${i}\n`); });
  const tip = r.commit("delete odd 60", () => { for (let i = 0; i < 60; i++) rmSync(join(r.dir, `${odd[i % 4]}-${i}`)); });
  const p = r.push(tip, base);
  assert.equal(p.status, 1);
  assert.match(p.stderr, /「delete odd 60」: 파일 60개 삭제/);
  assert.doesNotMatch(p.stderr, /「odd names」/);
  r.done();
});
