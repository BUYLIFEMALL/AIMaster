// 시험 DB 안전 확인(WS-TEST-ENTRY 2026-11-25). 통합 시험은 대상 DB 스키마를 지우므로(setupLocalDb reset)
// 공용 기본 aww·원격·다른 작업자 DB를 가리키면 실행 전에 멈춘다. 값(비밀번호·주소 전체)은 출력하지 않고 DB 이름·host:port만 쓴다.
//   validateTestDb  — 순수 함수(입력 → 결과). 시험: tests/unit/testDbGuard.test.ts
//   requireTestDb   — 환경변수 + 실행 토큰(래퍼 scripts/test-integration.mjs가 넣음) 확인, 실패하면 throw
//   assertCurrentDatabase — 초기화·삭제·역할 변경 직전, 같은 세션에서 실제 접속 DB가 정확한 대상인지 확인
// 교정(Master msg_9cf822593dde·Mac msg_354c36a6bae2): 받은 주소 문자열을 그대로 쓰지 않고 검증한 값(host·port·DB·계정)으로
// 새 주소를 만든다 — 주소 매개변수(?host= 등)·#은 거부, 대상을 바꿀 수 있는 PG* 환경변수가 있으면 거부.

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const RESERVED_DBS = new Set(['aww', 'postgres', 'template0', 'template1']);
const DB_NAME_RE = /^aww_[a-z0-9_]{1,40}$/;
const AUX_NAME_RE = /^aww_[a-z0-9_]{1,62}$/;
/** postgres 라이브러리·libpq가 접속 대상을 바꾸는 데 쓰는 환경변수(값이 있으면 거부) */
export const PG_TARGET_ENV = ['PGHOST', 'PGHOSTADDR', 'PGPORT', 'PGDATABASE', 'PGUSER', 'PGSERVICE', 'PGSERVICEFILE', 'PGOPTIONS', 'PGTARGETSESSIONATTRS'];

function parse(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return { bad: 'BAD_URL' };
  }
  if (u.protocol !== 'postgres:' && u.protocol !== 'postgresql:') return { bad: 'BAD_URL' };
  if (u.search || u.hash || url.includes('?') || url.includes('#')) return { bad: 'BAD_PARAMS' };
  const db = decodeURIComponent(u.pathname.replace(/^\//, ''));
  const user = decodeURIComponent(u.username);
  if (!db || !user || !u.port || db.includes('/')) return { bad: 'BAD_URL' };
  return { host: u.hostname, port: u.port, db, user, password: decodeURIComponent(u.password) };
}

/** @returns {{ ok: true, db: string, host: string, port: string, admin: object, app: object } | { ok: false, code: string }} */
export function validateTestDb({ admin, app, claim, env = {} } = {}) {
  if (!admin?.trim() || !app?.trim()) return { ok: false, code: 'MISSING_URL' };
  const a = parse(admin.trim());
  const p = parse(app.trim());
  if (a.bad || p.bad) return { ok: false, code: a.bad === 'BAD_PARAMS' || p.bad === 'BAD_PARAMS' ? 'BAD_PARAMS' : 'BAD_URL' };
  if (PG_TARGET_ENV.some((k) => env[k] !== undefined && env[k] !== '')) return { ok: false, code: 'PG_ENV' };
  if (!LOCAL_HOSTS.has(a.host) || !LOCAL_HOSTS.has(p.host)) return { ok: false, code: 'NOT_LOCAL' };
  if (a.host !== p.host || a.port !== p.port || a.db !== p.db) return { ok: false, code: 'DB_MISMATCH' };
  if (RESERVED_DBS.has(a.db)) return { ok: false, code: 'RESERVED_DB' };
  if (!DB_NAME_RE.test(a.db)) return { ok: false, code: 'BAD_DB_NAME' };
  if (!claim?.trim()) return { ok: false, code: 'MISSING_CLAIM' };
  if (claim.trim() !== a.db) return { ok: false, code: 'CLAIM_MISMATCH' };
  return { ok: true, db: a.db, host: a.host, port: a.port, admin: { user: a.user, password: a.password }, app: { user: p.user, password: p.password } };
}

/** 검증한 값으로만 주소를 만든다(매개변수 없음, host·port·DB·계정 모두 명시 → PG* 환경변수가 끼어들 자리 없음). */
export function buildUrl({ host, port, db, user, password }) {
  const h = host.includes(':') && !host.startsWith('[') ? `[${host}]` : host;
  return `postgres://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${h}:${port}/${encodeURIComponent(db)}`;
}

export const REASONS = {
  MISSING_URL: 'AWW_LOCAL_ADMIN_URL·AWW_LOCAL_APP_URL 둘 다 필요합니다(기본 aww로 넘어가지 않습니다).',
  BAD_URL: '주소 형식이 postgres://계정:비밀번호@host:port/<DB 이름>이 아닙니다(port 명시 필요).',
  BAD_PARAMS: '주소 뒤 매개변수(?…)나 #은 쓸 수 없습니다(접속 대상이 바뀔 수 있음).',
  PG_ENV: 'PGHOST·PGPORT·PGDATABASE 같은 접속 환경변수를 비우고 실행해 주십시오.',
  NOT_LOCAL: '내 PC(127.0.0.1·localhost·::1) DB만 허용합니다.',
  DB_MISMATCH: '관리 주소와 앱 주소의 host·port·DB 이름이 같아야 합니다.',
  RESERVED_DB: '공용 aww·postgres·template DB는 시험 대상이 될 수 없습니다.',
  BAD_DB_NAME: 'DB 이름은 aww_로 시작하는 소문자·숫자·밑줄이어야 합니다.',
  MISSING_CLAIM: 'AWW_TEST_DB_CLAIM에 내 시험 DB 이름을 적어 주십시오.',
  CLAIM_MISMATCH: 'AWW_TEST_DB_CLAIM과 주소의 DB 이름이 다릅니다.',
  NO_TOKEN: '통합 시험은 npm run test:integration으로만 실행합니다(직접 vitest·CLI 실행 차단).',
  WRONG_TARGET: '실제로 접속된 DB가 확인한 시험 DB와 다릅니다(초기화·삭제·역할 변경 0).',
  BAD_AUX_NAME: '보조 DB 이름은 확인된 시험 DB 이름으로 시작해야 합니다.',
};

export function describeFailure(code) {
  return `[시험 DB 거부 ${code}] ${REASONS[code] ?? ''}`;
}

/** 환경변수로 대상 DB를 확인하고 실행 토큰까지 요구한다. 통과하면 검증 값으로 새로 만든 주소를 돌려준다. */
export function requireTestDb(env = process.env) {
  const r = validateTestDb({ admin: env.AWW_LOCAL_ADMIN_URL, app: env.AWW_LOCAL_APP_URL, claim: env.AWW_TEST_DB_CLAIM, env });
  if (!r.ok) throw new Error(describeFailure(r.code));
  if (!env.AWW_TEST_RUN_TOKEN?.trim()) throw new Error(describeFailure('NO_TOKEN'));
  const base = { host: r.host, port: r.port, db: r.db };
  return { adminUrl: buildUrl({ ...base, ...r.admin }), appUrl: buildUrl({ ...base, ...r.app }), db: r.db, host: r.host, port: r.port };
}

/** 같은 서버·계정의 보조 DB 주소. 이름은 검증된 DB 이름 + `_` 접두로 시작하는 것만. */
export function withDbName(url, name) {
  const p = parse(url);
  if (p.bad || !AUX_NAME_RE.test(name) || !(name === p.db || name.startsWith(`${p.db}_`))) throw new Error(describeFailure('BAD_AUX_NAME'));
  return buildUrl({ ...p, db: name });
}

/** 같은 세션에서 current_database()가 기대한 이름인지 확인한다. 다르면 throw(호출자는 DDL·잠금·자식 실행 전에 부른다). */
export async function assertCurrentDatabase(sql, expected) {
  const [{ db }] = await sql`select current_database() as db`;
  if (db !== expected) throw new Error(describeFailure('WRONG_TARGET'));
}
