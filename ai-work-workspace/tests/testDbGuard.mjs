// 시험 DB 안전 확인(WS-TEST-ENTRY 2026-11-25). 통합 시험은 대상 DB 스키마를 지우므로(setupLocalDb reset)
// 공용 기본 aww·원격·다른 작업자 DB를 가리키면 실행 전에 멈춘다. 값(비밀번호·주소 전체)은 출력하지 않고 DB 이름·host:port만 쓴다.
//   validateTestDb  — 순수 함수(입력 → 결과). 시험: tests/unit/testDbGuard.test.ts
//   requireTestDb   — 환경변수 + 실행 토큰(래퍼 scripts/test-integration.mjs가 넣음) 확인, 실패하면 throw

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const RESERVED_DBS = new Set(['aww', 'postgres', 'template0', 'template1']);
const DB_NAME_RE = /^aww_[a-z0-9_]{1,40}$/;

function parse(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'postgres:' && u.protocol !== 'postgresql:') return null;
    const db = decodeURIComponent(u.pathname.replace(/^\//, ''));
    return { host: u.hostname, port: u.port || '5432', db, user: decodeURIComponent(u.username) };
  } catch {
    return null;
  }
}

/** @returns {{ ok: true, db: string, host: string, port: string } | { ok: false, code: string }} */
export function validateTestDb({ admin, app, claim } = {}) {
  if (!admin?.trim() || !app?.trim()) return { ok: false, code: 'MISSING_URL' };
  const a = parse(admin.trim());
  const p = parse(app.trim());
  if (!a || !p || !a.db || !p.db) return { ok: false, code: 'BAD_URL' };
  if (!LOCAL_HOSTS.has(a.host) || !LOCAL_HOSTS.has(p.host)) return { ok: false, code: 'NOT_LOCAL' };
  if (a.host !== p.host || a.port !== p.port || a.db !== p.db) return { ok: false, code: 'DB_MISMATCH' };
  if (RESERVED_DBS.has(a.db)) return { ok: false, code: 'RESERVED_DB' };
  if (!DB_NAME_RE.test(a.db)) return { ok: false, code: 'BAD_DB_NAME' };
  if (!claim?.trim()) return { ok: false, code: 'MISSING_CLAIM' };
  if (claim.trim() !== a.db) return { ok: false, code: 'CLAIM_MISMATCH' };
  return { ok: true, db: a.db, host: a.host, port: a.port };
}

export const REASONS = {
  MISSING_URL: 'AWW_LOCAL_ADMIN_URL·AWW_LOCAL_APP_URL 둘 다 필요합니다(기본 aww로 넘어가지 않습니다).',
  BAD_URL: '주소 형식이 postgres://…/<DB 이름>이 아닙니다.',
  NOT_LOCAL: '내 PC(127.0.0.1·localhost·::1) DB만 허용합니다.',
  DB_MISMATCH: '관리 주소와 앱 주소의 host·port·DB 이름이 같아야 합니다.',
  RESERVED_DB: '공용 aww·postgres·template DB는 시험 대상이 될 수 없습니다.',
  BAD_DB_NAME: 'DB 이름은 aww_로 시작하는 소문자·숫자·밑줄이어야 합니다.',
  MISSING_CLAIM: 'AWW_TEST_DB_CLAIM에 내 시험 DB 이름을 적어 주십시오.',
  CLAIM_MISMATCH: 'AWW_TEST_DB_CLAIM과 주소의 DB 이름이 다릅니다.',
  NO_TOKEN: '통합 시험은 npm run test:integration으로만 실행합니다(직접 vitest·CLI 실행 차단).',
};

export function describeFailure(code) {
  return `[시험 DB 거부 ${code}] ${REASONS[code] ?? ''}`;
}

/** 환경변수로 대상 DB를 확인하고 실행 토큰까지 요구한다. 통과하면 주소·이름을 돌려준다. */
export function requireTestDb(env = process.env) {
  const r = validateTestDb({ admin: env.AWW_LOCAL_ADMIN_URL, app: env.AWW_LOCAL_APP_URL, claim: env.AWW_TEST_DB_CLAIM });
  if (!r.ok) throw new Error(describeFailure(r.code));
  if (!env.AWW_TEST_RUN_TOKEN?.trim()) throw new Error(describeFailure('NO_TOKEN'));
  return { adminUrl: env.AWW_LOCAL_ADMIN_URL.trim(), appUrl: env.AWW_LOCAL_APP_URL.trim(), db: r.db, host: r.host, port: r.port };
}

/** 같은 서버의 다른 DB 주소(보조 DB용). 이름은 검증된 DB 이름에서 파생한 것만 넘긴다. */
export function withDbName(url, name) {
  const u = new URL(url);
  u.pathname = `/${name}`;
  return u.toString();
}
