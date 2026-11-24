// 통합 시험 실행기(WS-TEST-ENTRY 2026-11-25) — `npm run test:integration [-- <vitest 인자>]`, 판정만: `npm run test:integration:check`
// 통합 시험은 대상 DB의 aww 스키마를 지우고 다시 만든다. 그래서
//   1) tests/testDbGuard.mjs로 대상 확인(내 PC·전용 aww_ DB·관리/앱 주소 일치·AWW_TEST_DB_CLAIM 선언 일치, 공용 aww 거부)
//   2) 같은 DB를 다른 작업자가 쓰는 중이면 거부(DB 이름 기준 세션 advisory lock, 실행 내내 쥠)
//   3) 실행 토큰(AWW_TEST_RUN_TOKEN)을 넣어 vitest 실행 — setupLocalDb·Gmail 시험은 토큰이 없으면 바로 실패(직접 실행 차단)
// 출력은 DB 이름·host:port만(비밀번호·주소 전체 출력 안 함).
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import postgres from 'postgres';
import { assertCurrentDatabase, buildUrl, describeFailure, findAuxLeftovers, validateTestDb } from '../tests/testDbGuard.mjs';

const args = process.argv.slice(2);
const checkOnly = args.includes('--check');
const passArgs = args.filter((a) => a !== '--check');
const env = process.env;

const r = validateTestDb({ admin: env.AWW_LOCAL_ADMIN_URL, app: env.AWW_LOCAL_APP_URL, claim: env.AWW_TEST_DB_CLAIM, env });
if (!r.ok) {
  console.error(describeFailure(r.code));
  process.exit(2);
}
const target = `${r.db} @ ${r.host}:${r.port}`;

const lockSql = postgres(buildUrl({ host: r.host, port: r.port, db: r.db, ...r.admin }), { max: 1, onnotice: () => {}, connect_timeout: 5 });
let got = false;
try {
  await assertCurrentDatabase(lockSql, r.db); // 잠금·자식 실행 전에 같은 세션에서 실제 접속 DB 확인
  [{ got }] = await lockSql`select pg_try_advisory_lock(hashtextextended(${'aww-integration-test:' + r.db}, 0)) as got`;
} catch (e) {
  const wrong = String(e?.message ?? '').includes('WRONG_TARGET');
  console.error(wrong ? describeFailure('WRONG_TARGET') : `[시험 DB 거부 CONNECT] 대상 ${target}에 관리 계정으로 접속하지 못했습니다(${e?.code ?? 'error'}).`);
  await lockSql.end({ timeout: 1 }).catch(() => {});
  process.exit(2);
}
if (!got) {
  console.error(`[시험 DB 거부 IN_USE] ${target}을(를) 다른 작업자가 시험 중입니다. 끝난 뒤 다시 실행하거나 다른 전용 DB를 쓰십시오.`);
  await lockSql.end({ timeout: 1 });
  process.exit(3);
}

// A3: 내 보조 DB 이름(awwaux_<뒷부분>__*)이 이미 있으면 자식 실행 전에 중단(시험이 지우지 않음 — 잔여는 사람이 확인 후 정리)
const leftovers = await findAuxLeftovers(lockSql, r.db);
if (leftovers.length) {
  console.error(`${describeFailure('AUX_EXISTS')} 대상: ${leftovers.join(', ')}`);
  await lockSql.end({ timeout: 1 });
  process.exit(4);
}

if (checkOnly) {
  console.log(`[시험 DB 통과] ${target} — 판정만 했습니다(초기화·시험 실행 0).`);
  await lockSql.end();
  process.exit(0);
}

console.log(`[시험 DB 통과] ${target} — 통합 시험을 시작합니다(이 DB의 aww 스키마를 초기화합니다).`);
const root = join(import.meta.dirname, '..');
const vitestPkg = createRequire(join(root, 'package.json')).resolve('vitest/package.json');
const vitestBin = join(vitestPkg, '..', 'vitest.mjs');
const child = spawn(process.execPath, [vitestBin, 'run', '-c', 'tests/vitest.config.mjs', '--no-file-parallelism', ...passArgs], {
  cwd: root,
  stdio: 'inherit',
  env: { ...env, AWW_TEST_RUN_TOKEN: randomUUID() },
});
const forward = (sig) => () => child.kill(sig);
process.on('SIGINT', forward('SIGINT'));
process.on('SIGTERM', forward('SIGTERM'));
const code = await new Promise((res) => child.on('close', (c) => res(c ?? 1)));
await lockSql.end({ timeout: 5 }).catch(() => {});
process.exit(code);
