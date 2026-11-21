#!/usr/bin/env node
// 리믹스 저장 잠금·저장 로컬 PostgREST 실측 실행기(2026-11-20, 검수 재현용). 사용: music 폴더에서 `node scripts/remix-postgrest-local.mjs`
// 하는 일: 고유 이름 자원(ccmusic-remix-*)만 만들어 → 구성 SQL → tests/integration/remixPostgrest.integration.mjs 실행 → 만든 자원만 정리(실패해도 정리).
// 지키는 것: 기존 컨테이너·이미지·네트워크를 건드리지 않음(같은 이름이 이미 있으면 시작하지 않고 멈춤), 포트는 127.0.0.1에만,
// 비밀값은 실행마다 새로 만들어 저장소 밖 임시 폴더에 두고 끝나면 지움, 운영·Lab 접속 없음. postgrest 이미지는 이 실행이 받은 경우에만 지운다.
// 선택: --keep(정리하지 않고 남김 — 직접 조사용, 끝나면 --cleanup), --cleanup(남은 ccmusic-remix-* 자원만 정리), --evidence <파일>(결과 JSON 저장 위치).
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const NET = "ccmusic-remix-net", PG = "ccmusic-remix-pg", REST = "ccmusic-remix-rest", PORT = 54399;
const PG_IMAGE = "postgres:17-alpine";
// 확인된 공식 이미지(태그 → digest). --postgrest v14.5 로 Lab과 같은 버전 선택(2026-11-21, Lab = PostgREST 14.5)
const KNOWN_IMAGES = {
  "v12.2.3": "sha256:729bf65c733b73f5b52777f0e4b853f22ed73aa67a22d38269d289779b0a8401",
  "v14.5": "sha256:b574528fe109c8343c1247155734d03df8c34b462f342dca0ccc20244fc36ef9",
};
const args = process.argv.slice(2);
const verIdx = args.indexOf("--postgrest");
const REST_TAG = verIdx >= 0 ? args[verIdx + 1] : "v12.2.3";
if (!KNOWN_IMAGES[REST_TAG]) { console.error(`[실측 실행기] 모르는 PostgREST 태그: ${REST_TAG} (허용: ${Object.keys(KNOWN_IMAGES).join(", ")})`); process.exit(2); }
const REST_IMAGE = `postgrest/postgrest:${REST_TAG}`;
const REST_DIGEST = KNOWN_IMAGES[REST_TAG];
// --tests a.mjs,b.mjs (기본: 리믹스 실측). server-only를 불러오는 시험도 돌 수 있게 react-server 조건으로 실행
const testsIdx = args.indexOf("--tests");
const TEST_FILES = testsIdx >= 0 ? args[testsIdx + 1].split(",") : ["tests/integration/remixPostgrest.integration.mjs"];
const keep = args.includes("--keep");
const evIdx = args.indexOf("--evidence");
const evidencePath = evIdx >= 0 ? resolve(args[evIdx + 1]) : null;

const docker = (a, opt = {}) => execFileSync("docker", a, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...opt }).trim();
const tryDocker = (a) => { try { return docker(a); } catch { return null; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (m) => console.log(`[실측 실행기] ${m}`);

function cleanup(removeImage) {
  for (const c of [REST, PG]) if (tryDocker(["rm", "-f", c]) !== null) log(`컨테이너 정리: ${c}`);
  if (tryDocker(["network", "rm", NET]) !== null) log(`네트워크 정리: ${NET}`);
  if (removeImage && tryDocker(["rmi", REST_IMAGE]) !== null) log(`이 실행이 받은 이미지 정리: ${REST_IMAGE}`);
}

if (args.includes("--cleanup")) { cleanup(false); log("남은 ccmusic-remix-* 자원 정리 끝(이미지는 지우지 않음 — 필요하면 docker rmi " + REST_IMAGE + ")"); process.exit(0); }

// 1) 겹침 확인 — 같은 이름·포트가 있으면 남의 것일 수 있으니 시작하지 않는다
const names = docker(["ps", "-a", "--format", "{{.Names}}"]).split(/\r?\n/).filter(Boolean);
const clash = names.filter((n) => [PG, REST].includes(n));
if (clash.length || tryDocker(["network", "inspect", NET]) !== null) {
  console.error(`[실측 실행기] 같은 이름 자원이 이미 있습니다(${[...clash, NET].join(", ")}). 남의 실행이 아닌지 확인한 뒤 --cleanup으로 정리하고 다시 실행해 주세요.`);
  process.exit(2);
}
const before = names.length;

let pulled = false;
const secretsDir = mkdtempSync(join(tmpdir(), "ccmusic-remix-"));
let exitCode = 1;
try {
  // 2) 이미지 — postgres는 있으면 그대로, postgrest는 고정 digest 확인
  if (tryDocker(["image", "inspect", PG_IMAGE]) === null) { log(`받는 중: ${PG_IMAGE}`); docker(["pull", PG_IMAGE]); }
  if (tryDocker(["image", "inspect", REST_IMAGE]) === null) { log(`받는 중: ${REST_IMAGE}`); docker(["pull", REST_IMAGE]); pulled = true; }
  const digests = docker(["image", "inspect", REST_IMAGE, "--format", "{{json .RepoDigests}}"]);
  if (!digests.includes(REST_DIGEST)) throw new Error(`PostgREST 이미지 digest가 기록(${REST_DIGEST})과 다릅니다: ${digests}`);
  log(`PostgREST 이미지 digest 일치 ${REST_DIGEST.slice(0, 19)}…`);

  // 3) 비밀값(실행마다 새로, 저장소 밖)
  const secrets = { pg: randomBytes(16).toString("hex"), jwt: randomBytes(24).toString("hex") };
  const secretsPath = join(secretsDir, "secrets.json");
  writeFileSync(secretsPath, JSON.stringify(secrets));

  // 4) 띄우기
  docker(["network", "create", NET]);
  docker(["run", "-d", "--name", PG, "--network", NET, "-e", `POSTGRES_PASSWORD=${secrets.pg}`, PG_IMAGE]);
  for (let i = 0; i < 60 && tryDocker(["exec", PG, "pg_isready", "-U", "postgres"]) === null; i++) await sleep(1000);
  docker(["exec", PG, "pg_isready", "-U", "postgres"]);
  log("DB 준비");
  docker(["cp", join(ROOT, "tests", "integration", "remix-postgrest-setup.sql"), `${PG}:/tmp/setup.sql`]);
  docker(["exec", PG, "psql", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-q", "-f", "/tmp/setup.sql"]);
  log("구성 SQL 적용");
  docker(["run", "-d", "--name", REST, "--network", NET, "-p", `127.0.0.1:${PORT}:3000`,
    "-e", `PGRST_DB_URI=postgres://authenticator:local-only-authenticator@${PG}:5432/postgres`,
    "-e", "PGRST_DB_SCHEMAS=public,legacy", "-e", "PGRST_DB_ANON_ROLE=anon", "-e", `PGRST_JWT_SECRET=${secrets.jwt}`, REST_IMAGE]);
  let ok = false;
  for (let i = 0; i < 40 && !ok; i++) { try { ok = (await fetch(`http://127.0.0.1:${PORT}/`)).status === 200; } catch { /* 아직 */ } if (!ok) await sleep(1000); }
  if (!ok) throw new Error(`PostgREST가 127.0.0.1:${PORT}에서 응답하지 않습니다`);
  log(`PostgREST 준비 127.0.0.1:${PORT}`);

  // 5) 실측
  const env = { ...process.env, PGIT_SECRETS: secretsPath, ...(evidencePath ? { PGIT_EVIDENCE: evidencePath } : {}) };
  const r = spawnSync(process.execPath, ["--conditions=react-server", "--import", "tsx", "--test", ...TEST_FILES], { cwd: ROOT, env, stdio: "inherit" });
  exitCode = r.status ?? 1;
  log(exitCode === 0 ? "실측 통과" : `실측 실패(종료 ${exitCode})`);
} catch (e) {
  console.error(`[실측 실행기] 중단: ${e instanceof Error ? e.message : e}`);
  exitCode = 1;
} finally {
  rmSync(secretsDir, { recursive: true, force: true });
  if (keep) log(`--keep: 자원을 남겼습니다(${PG}, ${REST}, ${NET}). 끝나면 --cleanup`);
  else cleanup(pulled);
  const after = docker(["ps", "-a", "--format", "{{.Names}}"]).split(/\r?\n/).filter(Boolean).length;
  if (!keep) log(`컨테이너 수 ${before} → ${after}${after === before ? "(원래대로)" : " — 확인 필요"}`);
}
process.exit(exitCode);
