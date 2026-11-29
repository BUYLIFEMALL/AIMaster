// v3 실행기 + 전용 DB 분기 → check-p1-revoke-dedicated.mjs (v3 원본은 읽기만)
const fs = require("fs"), path = require("path");
const V3 = "//GT1_MEGA/d/AIMaster/.ai/results/B2B-IT12-P1-RLS-DRAFT-CC-B2B-BACK-IT12-01/check-p1-revoke-local.mjs";
const src = fs.readFileSync(V3, "utf8").replace(/\r\n/g, "\n");
const lines = src.split("\n");
const dbStart = lines.findIndex((l) => l === 'if (process.argv.includes("--db")) {');
const elseIdx = lines.findIndex((l, i) => i > dbStart && l === "} else {");
const elseEnd = lines.findIndex((l, i) => i > elseIdx && l === "}");
if (dbStart < 0 || elseIdx < 0 || elseEnd < 0) throw new Error("v3 구조가 예상과 다름");
let head = lines.slice(0, dbStart).join("\n");
const tail = lines.slice(elseEnd + 1).join("\n");
const rep = (s, a, b) => { if (!s.includes(a)) throw new Error("치환 대상 없음: " + a.slice(0, 60)); return s.replace(a, b); };
head = rep(head, "// B2B-IT12-P1-RLS-DRAFT 검사 — 등급 표 직접 쓰기 정책 회수 초안(운영·Lab·공유 DB 접속 0, 외부망 0, 공유 저장소는 읽기만)",
  "// B2B-IT12-P1 전용 환경 실행기(사본) — v3 check-p1-revoke-local.mjs의 정적 S1~S11은 그대로, --db만 전용 일회성 컨테이너(E1~E13)\n" +
  "// 근거: Master msg_46b85e5beda3, v2 보완 msg_347fd0a31cb5(2026-11-30: E3 모든 호출을 확인한 로컬 주소로 고정, E13 원자적 단일 실행 잠금, 정리 예외도 종료·기록). 작성 시점 실제 Docker·SQL 실행 0(NOT_RUN). 원본 v3는 바꾸지 않음\n" +
  "// 실행: node check-p1-revoke-dedicated.mjs --cand <S5 폴더> [--p1 <v3 묶음 폴더>] [--db] [--log-dir <폴더>]\n" +
  "// 아래는 v3 머리글 그대로:\n" +
  "// B2B-IT12-P1-RLS-DRAFT 검사 — 등급 표 직접 쓰기 정책 회수 초안(운영·Lab·공유 DB 접속 0, 외부망 0, 공유 저장소는 읽기만)");
head = head.replace(/^\/\/ --db 안전\(0118 실행기와 같음\):.*$/m,
  "// --db 안전(사본): 공용 컨테이너는 쓰지 않음. 로컬 엔진(npipe/unix)에서 고정 digest 이미지로 전용 일회성 컨테이너를 만들어 쓰고 지움(E1~E13, README)");
head = rep(head, 'import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";', 'import { readFileSync, readdirSync, statSync, existsSync, writeFileSync, openSync, closeSync, unlinkSync } from "node:fs";\nimport { tmpdir } from "node:os";');
head = rep(head, "const HERE = dirname(fileURLToPath(import.meta.url));                    // 이 실행기가 있는 폴더(격리 사본·공유 결과 폴더 어디서나)",
  'const pi = process.argv.indexOf("--p1");\nconst HERE = pi > 0 ? process.argv[pi + 1] : "//GT1_MEGA/d/AIMaster/.ai/results/B2B-IT12-P1-RLS-DRAFT-CC-B2B-BACK-IT12-01"; // v3 묶음(기준·SQL·시나리오를 읽기만)');
const part = fs.readFileSync(path.join(__dirname, "parts", "db-dedicated.mjs.part"), "utf8").replace(/\r\n/g, "\n").replace(/\n$/, "");
const out = head + "\n" + part + "\n" + tail;
if (/aww-pg-test/.test(out)) throw new Error("E4 위반: 공용 컨테이너 이름이 들어 있음");
fs.writeFileSync(path.join(__dirname, "check-p1-revoke-dedicated.mjs"), out);
console.log("작성", out.split("\n").length, "줄, v3 앞부분", dbStart, "줄 유지");
