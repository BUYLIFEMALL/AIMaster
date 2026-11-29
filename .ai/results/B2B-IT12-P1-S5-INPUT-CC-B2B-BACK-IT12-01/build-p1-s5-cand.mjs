// B2B-IT12-P1 S5 정상 입력 재현기 — P1 실행기 --cand 폴더(base/src·candidate/src)를 어느 PC에서나 같은 값으로 만든다
// 실행: node build-p1-s5-cand.mjs --out <비어 있는 새 폴더> [--repo <AIMaster 저장소>] [--patches <0118 후보 묶음의 patches 폴더>]
//   기본 --repo  //GT1_MEGA/d/AIMaster
//   기본 --patches <repo>/.ai/results/B2B-IT12-0118-PRODUCTION-APP-CANDIDATE-CC-B2B-BACK-IT12-01/patches
// 하는 일: git 객체 읽기(archive·cat-file)와 --out 폴더 안 쓰기뿐. 저장소 작업본·인덱스·설정은 바꾸지 않는다(-c 옵션만 씀).
//   DB·Docker·네트워크·운영 접속 0. 값이 하나라도 다르면 종료 코드 2로 멈추고, 만든 폴더는 남겨 둔다(지우지 않음).
// 뒤에: node <P1 묶음>/check-p1-revoke-local.mjs --cand <out>   (정적 검사만, S5가 「후보 0곳·현재 src 0곳」이면 정상)
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, cpSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { createHash } from "node:crypto";

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const REPO = arg("--repo", "//GT1_MEGA/d/AIMaster");
const PATCHES = arg("--patches", join(REPO, ".ai/results/B2B-IT12-0118-PRODUCTION-APP-CANDIDATE-CC-B2B-BACK-IT12-01/patches"));
const OUT = arg("--out", "");
const stop = (m) => { console.error(`[멈춤] ${m}`); process.exit(2); };
if (!OUT) stop("--out <비어 있는 새 폴더>가 필요합니다");
const out = resolve(OUT);
if (existsSync(out) && readdirSync(out).length) stop(`${out}가 비어 있지 않습니다 — 남의 폴더일 수 있어 덮어쓰지 않습니다`);

// 고정값(0118 후보 묶음 RESULT.md·SHA256SUMS, 2026-11-28 IT12 재현)
const ROOT_TREE = "4e7a695992fb359188104e012c8e0504d82f3662";       // 운영 v1.17 분리 후보 루트 트리
const T_RAW = "44c18ef1c508e114bc750796f68b27552e19e950";           // 그 mall-builder 하위 트리(version v1.15)
const T_BASE = "f92a3903c8d7ec49130dbbbcafbd6481231fb1b1";          // + 00 version 한 줄 = 운영 v1.17
const T_CAND = "a4a40acfb0ead22c3f2b682cfe317d9c20ed952c";          // + 제품 3경로 = v1.18 후보
const PATCH_SHA = {
  "00-base-version-v1.17.patch": "9a9508ece9cdd8ed62c00301e13a2f1b9b0678c3d6f09995699ab01cfe350357",
  "01-benefit-actions.patch": "b94e4d0bfeb4daa3a458b218eb7412e3522cb8eae89b88d7f68553b759ab7f8e",
  "02-grade-actions.patch": "8bec7c7544e0fbf19de1874c95db7c38fc0efd43b7a08dcdbc15c122fe1f706d",
  "03-grades-page.patch": "ffa39d4d33729753b4cb87dfbc3e71bdf0b6a3a1e125779346abfe1df5102aa6",
  "03-grades-page.merged.tsx": "ca2760e74966f0ee92f40b20dd5697f324f3c72312fedf7613285fcd7d848016",
};
const BLOBS = {  // 후보 3경로 blob
  "src/lib/benefit-actions.ts": "fc67bdba195b3aef520f016823d5e170d88e90cb",
  "src/lib/grade-actions.ts": "118bf497d7f2f736c350cf7063b65be201040be1",
  "src/app/s/[store]/admin/grades/page.tsx": "27e2af2ad9a829618196b5f5d0728a31c383b64b",
};

const G = ["-c", "safe.directory=*", "-c", "core.autocrlf=false", "-c", "core.eol=lf", "-c", "core.filemode=false"];
const git = (a, o = {}) => execFileSync("git", [...G, ...a], { encoding: o.encoding ?? "utf8", maxBuffer: 1 << 30, ...o });
const sha256 = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");
const log = [];
const ok = (k, cond, note) => { log.push({ k, ok: !!cond, note }); console.log(`${cond ? "통과" : "실패"} ${k} — ${note}`); if (!cond) stop(`${k} 불일치`); };

// P0 패치 지문
for (const [f, h] of Object.entries(PATCH_SHA)) { const p = join(PATCHES, f); ok(`P0-${f}`, existsSync(p) && sha256(p) === h, existsSync(p) ? sha256(p).slice(0, 12) : "파일 없음"); }

// P1 기준 트리 꺼내기
ok("P1-raw-tree", git(["-C", REPO, "rev-parse", `${ROOT_TREE}:mall-builder`]).trim() === T_RAW, T_RAW.slice(0, 12));
mkdirSync(join(out, "base"), { recursive: true });
const tar = join(out, ".raw.tar");
writeFileSync(tar, git(["-C", REPO, "archive", "--format=tar", `${ROOT_TREE}:mall-builder`], { encoding: "buffer" }));
execFileSync("tar", ["-xf", ".raw.tar", "-C", "base"], { cwd: out }); // 상대 경로: GNU tar가 "D:"를 원격 호스트로 읽는 것을 피함
rmSync(tar);

// 트리 지문: --out 안의 임시 bare 저장소(작업본 저장소와 무관)
const treeOf = (dir) => {
  const gd = join(out, ".tg"); const idx = join(out, ".tg.idx");
  rmSync(gd, { recursive: true, force: true }); rmSync(idx, { force: true });
  git(["init", "-q", "--bare", gd]);
  const env = { ...process.env, GIT_DIR: gd, GIT_WORK_TREE: dir, GIT_INDEX_FILE: idx };
  git(["add", "-A", "-f", "."], { env, cwd: dir });
  const t = git(["write-tree"], { env, cwd: dir }).trim();
  const blob = (p) => git(["rev-parse", `${t}:${p}`], { env, cwd: dir }).trim();
  const r = { t, blob };
  return r;
};
const cleanTg = () => { rmSync(join(out, ".tg"), { recursive: true, force: true }); rmSync(join(out, ".tg.idx"), { force: true }); };

ok("P2-base-raw", treeOf(join(out, "base")).t === T_RAW, "꺼낸 그대로");
const apply = (dir, files) => git(["apply", ...files.map((f) => join(PATCHES, f))], { cwd: dir });
apply(join(out, "base"), ["00-base-version-v1.17.patch"]);
ok("P3-base-v117", treeOf(join(out, "base")).t === T_BASE, T_BASE.slice(0, 12));

cpSync(join(out, "base"), join(out, "candidate"), { recursive: true });
apply(join(out, "candidate"), ["01-benefit-actions.patch", "02-grade-actions.patch", "03-grades-page.patch"]);
const c = treeOf(join(out, "candidate"));
ok("P4-candidate-v118", c.t === T_CAND, T_CAND.slice(0, 12));
for (const [p, b] of Object.entries(BLOBS)) ok(`P5-${p.split("/").pop()}`, c.blob(p) === b, b.slice(0, 12));
ok("P6-grades-merged", sha256(join(out, "candidate", "src/app/s/[store]/admin/grades/page.tsx")) === PATCH_SHA["03-grades-page.merged.tsx"], "merged.tsx와 같은 파일");
cleanTg();

writeFileSync(join(out, "S5-INPUT.json"), JSON.stringify({
  purpose: "B2B-IT12-P1 check-p1-revoke-local.mjs --cand 입력", repo: REPO, rootTree: ROOT_TREE,
  trees: { raw: T_RAW, base: T_BASE, candidate: T_CAND }, blobs: BLOBS, patches: PATCH_SHA, checks: log,
}, null, 2) + "\n");
console.log(`끝: ${out} (base/·candidate/ 준비, 검사 ${log.length}/${log.length})`);
