import { execFile, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { Client, Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { multimediaDbChecks, hostGrantsSql, hostSchemaSql, multimediaInstallSql, type MultimediaDb } from "./multimedia-db-checks";

vi.mock("server-only", () => ({}));

// DB 설치·되돌리기·권한·회원 격리·30일 정리 검수. 실행: P108_PG_BIN=<PostgreSQL 17 bin> npx vitest run tests/postgres/multimedia-install.pg17.test.ts
// 임시 클러스터(127.0.0.1, scram)만 쓰고 끝나면 지운다. 운영·Supabase 접속 없음.
const bin = process.env.P108_PG_BIN;
const run = promisify(execFile);
const exe = (name: string) => join(bin!, `${name}${process.platform === "win32" ? ".exe" : ""}`);
const freePort = () => new Promise<number>((resolve, reject) => {
  const server = createServer().listen(0, "127.0.0.1", () => {
    const address = server.address();
    server.close(() => typeof address === "object" && address ? resolve(address.port) : reject(new Error("port")));
  });
});

describe.skipIf(!bin)("멀티미디어 DB 설치(격리 PostgreSQL 17)", () => {
  const secret = randomBytes(18).toString("base64url"), appSecret = randomBytes(18).toString("base64url");
  let root = "", data = "", started = false, installer: Client, app: Pool, db: MultimediaDb;

  beforeAll(async () => {
    expect((await run(exe("postgres"), ["--version"])).stdout).toMatch(/\(PostgreSQL\) 17\./);
    root = await mkdtemp(join(tmpdir(), "multimedia-db-"));
    data = join(root, "data");
    const pw = join(root, "pw");
    await writeFile(pw, secret);
    await run(exe("initdb"), ["-D", data, "--username=mm_root", `--pwfile=${pw}`, "--auth=scram-sha-256", "--encoding=UTF8", "--locale=C", "--no-sync"]);
    const port = await freePort();
    await new Promise<void>((resolve, reject) => {
      const child = spawn(exe("pg_ctl"), ["-D", data, "-l", join(root, "postgres.log"), "-o", `-h 127.0.0.1 -p ${port}`, "-w", "-t", "30", "start"],
        { stdio: "ignore", windowsHide: true });
      child.on("exit", code => code === 0 ? resolve() : reject(new Error(`pg_ctl ${code}`)));
    });
    started = true;
    const target = { host: "127.0.0.1", port, database: "postgres" };
    const admin = new Client({ ...target, user: "mm_root", password: secret });
    await admin.connect();
    // 설치 계정은 슈퍼유저도 RLS 예외도 아니다: 정리 함수가 maintenance 정책만으로 동작해야 한다.
    await admin.query(`${hostSchemaSql};
      CREATE ROLE mm_install LOGIN PASSWORD '${secret}' NOSUPERUSER NOBYPASSRLS CREATEROLE NOINHERIT;
      GRANT CREATE ON DATABASE postgres TO mm_install; ${hostGrantsSql("mm_install")}`);
    await admin.end();
    installer = new Client({ ...target, user: "mm_install", password: secret });
    installer.on("error", () => undefined);
    await installer.connect();
    const sql = await multimediaInstallSql();
    await installer.query(sql);
    await expect(installer.query(sql)).rejects.toThrow(/MULTIMEDIA_INSTALL_TARGET/);
    await installer.query("ROLLBACK");
    await installer.query(`ALTER ROLE multimedia_app LOGIN PASSWORD '${appSecret}'`);
    app = new Pool({ ...target, user: "multimedia_app", password: appSecret, max: 4 });
    app.on("error", () => undefined);
    db = { owner: async (text, values) => (await installer.query(text, values)).rows ?? [], app };
  }, 120_000);

  afterAll(async () => {
    await app?.end().catch(() => undefined);
    await installer?.end().catch(() => undefined);
    if (started) await run(exe("pg_ctl"), ["-D", data, "-m", "fast", "-w", "-t", "50", "stop"]).catch(() => undefined);
    if (root) await rm(root, { recursive: true, force: true });
  }, 120_000);

  for (const [name, check] of multimediaDbChecks) it(name, () => check(db), 60_000);
});

describe("예약 정리 SQL", () => {
  it("정리 함수만 매시간 부르고 같은 이름으로 끌 수 있다", async () => {
    const schedule = await readFile("supabase/migrations/0002_multimedia_retention_schedule.sql", "utf8");
    const stop = await readFile("supabase/rollback/0002_multimedia_retention_schedule.sql", "utf8");
    expect(schedule).toContain("cron.schedule('multimedia-analyzer-retention', '23 * * * *', 'SELECT multimedia_settings.purge_expired()')");
    expect(stop).toContain("jobname = 'multimedia-analyzer-retention'");
  });
});
