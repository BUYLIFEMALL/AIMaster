// 로컬 시험 DB 준비: Docker Postgres(aww-pg-test, 127.0.0.1:55432)의 **내 전용 시험 DB**에 운영과 같은 마이그레이션을 적용하고
// aww_app 계정으로 접속하는 주소를 돌려준다. 시험 전용이며 운영 DB에는 쓰지 않는다.
//   docker run -d --name aww-pg-test -e POSTGRES_PASSWORD=awwlocal -e POSTGRES_DB=aww -p 127.0.0.1:55432:5432 postgres:17-alpine
//   (전용 DB 하나 만들기: create database aww_<내이름>;)
// WS-TEST-ENTRY 2026-11-25: 직접 실행·npx vitest 직접 실행을 막는다 — 반드시 `npm run test:integration`(scripts/test-integration.mjs)으로.
//   주소가 없을 때 공용 aww로 넘어가던 예전 동작을 없앴고(reset이 다른 세션 DB를 지운 사고 방지), 대상 확인은 tests/testDbGuard.mjs.
//   앱 계정 비밀번호 변경(클러스터 전체 역할)은 앱 계정 접속이 실패할 때만 한다.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import postgres from 'postgres';
import { assertCurrentDatabase, requireTestDb } from './testDbGuard.mjs';

async function canConnect(url) {
  const sql = postgres(url, { max: 1, onnotice: () => {}, connect_timeout: 5 });
  try {
    await sql`select 1`;
    return true;
  } catch {
    return false;
  } finally {
    await sql.end({ timeout: 1 });
  }
}

export async function setupLocalDb({ reset = false } = {}) {
  const { adminUrl, appUrl, db } = requireTestDb();
  const sql = postgres(adminUrl, { max: 1, onnotice: () => {} });
  try {
    await assertCurrentDatabase(sql, db); // 초기화·마이그레이션 전에 같은 세션에서 실제 접속 DB 확인
    if (reset) await sql.unsafe('drop schema if exists aww cascade');
    const migration = readFileSync(join(import.meta.dirname, '..', 'supabase', 'migrations', '20261024000000_ai_work_workspace_init.sql'), 'utf8');
    await sql.unsafe(migration).simple();
  } finally {
    await sql.end();
  }
  if (!(await canConnect(appUrl))) {
    const admin = postgres(adminUrl, { max: 1, onnotice: () => {} });
    try {
      await assertCurrentDatabase(admin, db);
      await admin.unsafe("alter role aww_app password 'awwapp'");
    } finally {
      await admin.end();
    }
  }
  return appUrl;
}

if (process.argv[1]?.endsWith('setup-local-db.mjs')) {
  const url = await setupLocalDb({ reset: process.argv.includes('--reset') });
  console.log(`시험 DB 준비 끝: ${new URL(url).pathname.slice(1)}`);
}
