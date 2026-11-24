// WS-TEST-ENTRY: 시험 DB 안전 확인 표 시험(DB 연결 없음). 거부 사유 코드만 확인한다.
import { describe, expect, it } from 'vitest';
import { requireTestDb, validateTestDb, withDbName } from '../testDbGuard.mjs';

const A = (db: string, host = '127.0.0.1', port = '55432') => `postgres://postgres:pw@${host}:${port}/${db}`;
const P = (db: string, host = '127.0.0.1', port = '55432') => `postgres://aww_app:pw@${host}:${port}/${db}`;

describe('validateTestDb', () => {
  const cases: [string, Parameters<typeof validateTestDb>[0], string][] = [
    ['환경변수 없음', {}, 'MISSING_URL'],
    ['앱 주소만 없음', { admin: A('aww_x'), claim: 'aww_x' }, 'MISSING_URL'],
    ['형식 오류', { admin: 'not a url', app: P('aww_x'), claim: 'aww_x' }, 'BAD_URL'],
    ['DB 이름 없음', { admin: 'postgres://u:p@127.0.0.1:55432/', app: P('aww_x'), claim: 'aww_x' }, 'BAD_URL'],
    ['원격 host', { admin: A('aww_x', 'db.example.supabase.co'), app: P('aww_x', 'db.example.supabase.co'), claim: 'aww_x' }, 'NOT_LOCAL'],
    ['관리·앱 DB 다름', { admin: A('aww_x'), app: P('aww_y'), claim: 'aww_x' }, 'DB_MISMATCH'],
    ['다른 port', { admin: A('aww_x'), app: P('aww_x', '127.0.0.1', '5432'), claim: 'aww_x' }, 'DB_MISMATCH'],
    ['공용 기본 aww', { admin: A('aww'), app: P('aww'), claim: 'aww' }, 'RESERVED_DB'],
    ['postgres DB', { admin: A('postgres'), app: P('postgres'), claim: 'postgres' }, 'RESERVED_DB'],
    ['template1', { admin: A('template1'), app: P('template1'), claim: 'template1' }, 'RESERVED_DB'],
    ['허용 형식 아님', { admin: A('qa_gmail_a2'), app: P('qa_gmail_a2'), claim: 'qa_gmail_a2' }, 'BAD_DB_NAME'],
    ['대문자', { admin: A('aww_X'), app: P('aww_X'), claim: 'aww_X' }, 'BAD_DB_NAME'],
    ['선언 없음', { admin: A('aww_x'), app: P('aww_x') }, 'MISSING_CLAIM'],
    ['선언 불일치', { admin: A('aww_x'), app: P('aww_x'), claim: 'aww_y' }, 'CLAIM_MISMATCH'],
  ];
  it.each(cases)('%s → %s', (_n, input, code) => {
    expect(validateTestDb(input)).toEqual({ ok: false, code });
  });

  it('허용 사례: 내 PC 전용 DB와 선언이 같음', () => {
    expect(validateTestDb({ admin: A('aww_zip1119_wf'), app: P('aww_zip1119_wf'), claim: 'aww_zip1119_wf' })).toEqual({ ok: true, db: 'aww_zip1119_wf', host: '127.0.0.1', port: '55432' });
    expect(validateTestDb({ admin: A('aww_t1', 'localhost'), app: P('aww_t1', 'localhost'), claim: 'aww_t1' }).ok).toBe(true);
  });
});

describe('requireTestDb', () => {
  const env = { AWW_LOCAL_ADMIN_URL: A('aww_t1'), AWW_LOCAL_APP_URL: P('aww_t1'), AWW_TEST_DB_CLAIM: 'aww_t1' };
  it('실행 토큰이 없으면(래퍼 밖 직접 실행) 거부', () => {
    expect(() => requireTestDb(env)).toThrow(/NO_TOKEN/);
  });
  it('검증 실패는 사유 코드로 거부하고 비밀번호를 메시지에 넣지 않음', () => {
    let msg = '';
    try {
      requireTestDb({ ...env, AWW_LOCAL_ADMIN_URL: A('aww'), AWW_LOCAL_APP_URL: P('aww'), AWW_TEST_DB_CLAIM: 'aww', AWW_TEST_RUN_TOKEN: 't' });
    } catch (e) {
      msg = (e as Error).message;
    }
    expect(msg).toMatch(/RESERVED_DB/);
    expect(msg).not.toMatch(/pw/);
  });
  it('토큰이 있으면 통과', () => {
    expect(requireTestDb({ ...env, AWW_TEST_RUN_TOKEN: 't' }).db).toBe('aww_t1');
  });
});

describe('withDbName', () => {
  it('같은 서버·계정의 다른 DB 이름 주소', () => {
    expect(withDbName(A('aww_t1'), 'aww_t1_gmail_a2')).toBe(A('aww_t1_gmail_a2'));
  });
});
