#!/usr/bin/env node
// 배포 키트 「흔적 정리」 도구 (2026-11-20 주인님 지시: 「aimaster 관련 정보와 내용은 싹 빼」「이전한 플랫폼에서 다른 이름으로 이식할거야」).
// make_lecture_kit.py 가 펼친 폴더(stage)를 만든 뒤, kit.json 에 "debrand": true 인 프로그램에 대해 호출한다.
// 원본 저장소는 건드리지 않고 펼친 사본만 고친다(코드는 하나 — 원본은 독립 모드 스위치, 흔적은 포장 때만 지움).
//
// 하는 일(프로그램 폴더마다):
//   1. 운영 전용 고지 파일 삭제: NOTICE, public/ai.txt, public/robots.txt (+ KIT/debrand.json "delete")
//   2. 파일 통째 교체: KIT/debrand/files/<경로> → <경로> (키트 전용 판 — 예: 독립 모드만 남긴 deployment.ts)
//   3. 정확한 문자열 바꾸기: KIT/debrand.json "replace": [{ "file", "find", "replace" }] — find가 없으면 실패
//   4. 공통 바꾸기(설치 마법사·실행 파일 문구, User-Agent)
//   5. 금지 낱말이 든 주석 줄 삭제, 줄 끝 주석은 주석만 삭제
//   6. KIT/debrand.json·KIT/debrand/ 는 펼친 폴더에서 지움
// 마지막으로 펼친 폴더 전체를 금지 낱말로 검사해 하나라도 남으면 실패(종료 코드 1).
//
// 사용: node scripts/kit-debrand.mjs <펼친 폴더> <프로그램폴더이름>...
import fs from "node:fs";
import path from "node:path";

const BANNED = [
  /aimaster/i,
  /buylife/i,
  /주인님/,
  /CLAUDE\.md|AGENTS\.md|GEMINI\.md/,
  /check-shared-modules/,
  /esgxyikcnnvmlhygjkth|rjjtjakljjxsgjelqgek/,
  /(^|[\s(`'"])docs\/[A-Za-z_]/,
  /공용 기준 코드|기준 파일|사본은 직접|멀티테넌시 원칙|핵심 원칙|최상위 (절대 )?규칙|요청함/,
  /\b(Codex|Antigravity)\b|\bagy\b/,
  /four-cut-comics|ai-image-studio|banana-canvas|reverse-prompt|emotion-writer|youtube-golden-engine|cardnews-studio|insta_auto_poster|threads-[a-z]+-[a-z]+|naver-blog|style-dna-analyzer\.vercel|work_inbox|ai-work-workspace/,
];
const TEXT_EXT = new Set([".ts", ".tsx", ".js", ".mjs", ".cjs", ".jsx", ".css", ".sql", ".ps1", ".sh", ".md", ".json", ".txt", ".cmd", ".command", ".html", ".svg", ".example", ".yml", ".yaml"]);
const CODE_EXT = new Set([".ts", ".tsx", ".js", ".mjs", ".cjs", ".jsx", ".css", ".sql", ".ps1", ".sh", ".command", ".cmd"]);
const SKIP_SCAN = new Set(["package-lock.json"]); // 외부 패키지 주소만 있는 파일(금지 낱말 검사는 하되 줄 삭제는 안 함)

const COMMON_REPLACE = [
  ["aimaster-kit-setup", "kit-setup"],
  ["AIMaster package install wizard", "Package install wizard"],
  ["AIMaster 패키지 설치마법사", "패키지 설치마법사"],
  [" — AIMaster 배포 키트 공용 템플릿", ""],
  ["AIMaster와 연결되는 부분은 없습니다. ", ""],
];

const banned = (s) => BANNED.some((re) => re.test(s));
const isBanned = (s) => BANNED.find((re) => re.test(s));

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === "node_modules" || e.name === ".next") continue;
      walk(p, out);
    } else out.push(p);
  }
  return out;
}
const extOf = (f) => (path.basename(f).includes(".") ? path.extname(f).toLowerCase() : "");

/** 주석 줄 삭제 / 줄 끝 주석만 삭제. 코드가 남은 줄은 그대로(마지막 검사에서 걸리면 규칙을 더 쓴다). */
function stripComments(text, ext) {
  const lineComment = ext === ".sql" ? "--" : ext === ".ps1" || ext === ".sh" || ext === ".command" ? "#" : ext === ".cmd" ? "rem" : "//";
  const out = [];
  let inBlock = false;
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    // 여러 줄 블록 주석(/* … */) 안의 줄
    if (inBlock) {
      if (t.includes("*/")) inBlock = false;
      if (banned(line)) continue;
      out.push(line);
      continue;
    }
    if ((t.startsWith("/*") || t.startsWith("{/*")) && !t.includes("*/")) {
      inBlock = true;
      if (banned(line)) continue;
      out.push(line);
      continue;
    }
    const isCommentLine =
      t.startsWith(lineComment) || t.startsWith("//") || t.startsWith("*") || /^\{?\/\*.*\*\/\}?$/.test(t) || t.startsWith("<!--");
    if (isCommentLine && banned(line)) continue;
    if (!isCommentLine && banned(line) && lineComment === "//") {
      // 줄 끝 「// 설명」 (주소의 https:// 는 제외)
      const m = line.match(/^(.*?[^:'"`])\s\/\/\s.*$/);
      if (m && !banned(m[1])) {
        out.push(m[1].replace(/\s+$/, ""));
        continue;
      }
      const jsx = line.match(/^(.*?)\s*\{\/\*.*\*\/\}\s*$/);
      if (jsx && !banned(jsx[1])) {
        out.push(jsx[1]);
        continue;
      }
    }
    out.push(line);
  }
  return out.join("\n");
}

function debrandProgram(stage, program) {
  const dir = path.join(stage, program);
  const cfgPath = path.join(dir, "KIT", "debrand.json");
  const cfg = fs.existsSync(cfgPath) ? JSON.parse(fs.readFileSync(cfgPath, "utf8")) : {};
  const errors = [];

  for (const rel of ["NOTICE", "public/ai.txt", "public/robots.txt", ...(cfg.delete ?? [])]) {
    const p = path.join(dir, rel);
    if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
  }

  const filesDir = path.join(dir, "KIT", "debrand", "files");
  if (fs.existsSync(filesDir)) {
    for (const src of walk(filesDir)) {
      const rel = path.relative(filesDir, src);
      const dst = path.join(dir, rel);
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(src, dst);
    }
  }

  for (const r of cfg.replace ?? []) {
    const p = path.join(dir, r.file);
    if (!fs.existsSync(p)) {
      errors.push(`바꿀 파일 없음: ${program}/${r.file}`);
      continue;
    }
    const s = fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n");
    const find = r.find.replace(/\r\n/g, "\n");
    if (!s.includes(find)) {
      errors.push(`바꿀 문장을 못 찾음: ${program}/${r.file} — ${find.slice(0, 80)}`);
      continue;
    }
    fs.writeFileSync(p, s.split(find).join(r.replace));
  }

  // 압축본 kit.json 에서 포장 전용 항목(설치 마법사는 읽지 않음)을 뺀다 — 운영 전용 표 이름 등이 남지 않게
  const kitJson = path.join(dir, "KIT", "kit.json");
  if (fs.existsSync(kitJson)) {
    const k = JSON.parse(fs.readFileSync(kitJson, "utf8"));
    for (const key of ["schemaCheckIgnore", "exclude", "overrides", "schema", "debrand"]) delete k[key];
    fs.writeFileSync(kitJson, JSON.stringify(k, null, 2) + "\n");
  }

  fs.rmSync(cfgPath, { force: true });
  fs.rmSync(path.join(dir, "KIT", "debrand"), { recursive: true, force: true });
  return errors;
}

function main() {
  const [stage, ...programs] = process.argv.slice(2);
  if (!stage || !programs.length) {
    console.error("사용: node scripts/kit-debrand.mjs <펼친 폴더> <프로그램폴더>...");
    process.exit(2);
  }
  let errors = [];
  for (const program of programs) errors = errors.concat(debrandProgram(stage, program));

  // 공통 바꾸기 + 주석 정리 (펼친 폴더 전체 — 00_START_HERE.md 포함)
  for (const f of walk(stage)) {
    const ext = extOf(f);
    const base = path.basename(f);
    if (!TEXT_EXT.has(ext) && ext !== "") continue;
    if (ext === "" && base !== "NOTICE") continue;
    let s = fs.readFileSync(f, "utf8");
    const bom = s.startsWith("﻿");
    const crlf = s.includes("\r\n");
    s = s.replace(/^﻿/, "").replace(/\r\n/g, "\n");
    for (const [a, b] of COMMON_REPLACE) s = s.split(a).join(b);
    if (CODE_EXT.has(ext) && !SKIP_SCAN.has(base)) s = stripComments(s, ext);
    if (crlf) s = s.replace(/\n/g, "\r\n");
    fs.writeFileSync(f, (bom ? "﻿" : "") + s);
  }

  // 마지막 검사 — 단, 지침 표준 라이선스 문구 그대로인 KIT/LICENSE.txt 는 예외(2026-11-20 주인님 결정 「표준 문구 그대로 넣기」)
  const licenseText = (() => {
    const guide = fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..", "docs", "DISTRIBUTION_KIT_GUIDE.md"), "utf8");
    const m = guide.match(/배포 키트 표준 라이선스 문구\*\*: 「([^」]+)」/);
    return m ? m[1] : null;
  })();
  const licensePaths = new Set(programs.map((p) => path.resolve(stage, p, "KIT", "LICENSE.txt")));
  const left = [];
  for (const f of walk(stage)) {
    const ext = extOf(f);
    if (!TEXT_EXT.has(ext)) continue;
    // 예외는 각 키트 맨 위의 <펼친 폴더>/<프로그램>/KIT/LICENSE.txt 정확한 경로만(하위 폴더의 같은 이름 파일은 예외 아님 — 2026-11-20 Master 검수 보완)
    if (licenseText && licensePaths.has(path.resolve(f))) {
      const body = fs.readFileSync(f, "utf8").replace(/\r\n/g, "\n");
      if (body === "배포 키트 라이선스\n\n" + licenseText + "\n") continue;
    }
    const lines = fs.readFileSync(f, "utf8").split(/\r?\n/);
    lines.forEach((line, i) => {
      const re = isBanned(line);
      if (re) left.push(`${path.relative(stage, f)}:${i + 1}: ${line.trim().slice(0, 140)}`);
    });
  }
  if (errors.length || left.length) {
    console.error(`[실패] 흔적 정리 — 규칙 오류 ${errors.length}건, 남은 흔적 ${left.length}줄`);
    for (const e of errors) console.error("  규칙:", e);
    for (const l of left.slice(0, 80)) console.error("  남음:", l);
    process.exit(1);
  }
  console.log(`OK 흔적 정리 통과 — ${programs.join(", ")} (AIMaster·운영 주소·내부 문서·다른 프로그램 흔적 0줄)`);
}

main();
