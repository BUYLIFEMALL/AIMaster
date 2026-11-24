// WS-TEST-ENTRY: 시험 DB 안전 확인 표 시험(DB 연결 없음). 거부 사유 코드만 확인한다.
// 교정(Master msg_9cf822593dde): 주소 매개변수·PG* 환경변수 거부, 검증 값으로 주소 재구성, 같은 세션 current_database 확인.
import { describe, expect, it } from 'vitest';
import { assertCurrentDatabase, auxDbFor, auxDbName, buildUrl, createAuxDb, dropAuxDb, findAuxLeftovers, requireTestDb, validateTestDb } from '../testDbGuard.mjs';

const A = (db: string, host = '127.0.0.1', port = '55432') => `postgres://postgres:pw@${host}:${port}/${db}`;
const P = (db: string, host = '127.0.0.1', port = '55432') => `postgres://aww_app:pw2@${host}:${port}/${db}`;

describe('validateTestDb', () => {
  const cases: [string, Parameters<typeof validateTestDb>[0], string][] = [
    ['환경변수 없음', {}, 'MISSING_URL'],
    ['앱 주소만 없음', { admin: A('aww_x'), claim: 'aww_x' }, 'MISSING_URL'],
    ['형식 오류', { admin: 'not a url', app: P('aww_x'), claim: 'aww_x' }, 'BAD_URL'],
    ['DB 이름 없음', { admin: 'postgres://u:p@127.0.0.1:55432/', app: P('aww_x'), claim: 'aww_x' }, 'BAD_URL'],
    ['port 없음(PGPORT 기본값에 기대는 주소)', { admin: 'postgres://u:p@127.0.0.1/aww_x', app: 'postgres://a:p@127.0.0.1/aww_x', claim: 'aww_x' }, 'BAD_URL'],
    ['host 매개변수로 대상 바꾸기', { admin: `${A('aww_x')}?host=/var/run/postgresql`, app: P('aww_x'), claim: 'aww_x' }, 'BAD_PARAMS'],
    ['앱 주소의 port 매개변수', { admin: A('aww_x'), app: `${P('aww_x')}?port=5432`, claim: 'aww_x' }, 'BAD_PARAMS'],
    ['빈 매개변수', { admin: `${A('aww_x')}?`, app: P('aww_x'), claim: 'aww_x' }, 'BAD_PARAMS'],
    ['# 조각', { admin: `${A('aww_x')}#x`, app: P('aww_x'), claim: 'aww_x' }, 'BAD_PARAMS'],
    ['PGPORT 설정', { admin: A('aww_x'), app: P('aww_x'), claim: 'aww_x', env: { PGPORT: '5432' } }, 'PG_ENV'],
    ['PGDATABASE 설정', { admin: A('aww_x'), app: P('aww_x'), claim: 'aww_x', env: { PGDATABASE: 'aww' } }, 'PG_ENV'],
    ['PGSERVICE 설정', { admin: A('aww_x'), app: P('aww_x'), claim: 'aww_x', env: { PGSERVICE: 'prod' } }, 'PG_ENV'],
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

  it('허용 사례: 내 PC 전용 DB와 선언이 같음(빈 PG 환경변수는 무시)', () => {
    expect(validateTestDb({ admin: A('aww_zip1119_wf'), app: P('aww_zip1119_wf'), claim: 'aww_zip1119_wf', env: { PGPORT: '' } })).toEqual({
      ok: true, db: 'aww_zip1119_wf', host: '127.0.0.1', port: '55432', admin: { user: 'postgres', password: 'pw' }, app: { user: 'aww_app', password: 'pw2' },
    });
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
  it('프로세스 PG 환경변수가 있으면 거부', () => {
    expect(() => requireTestDb({ ...env, AWW_TEST_RUN_TOKEN: 't', PGHOST: '/tmp' })).toThrow(/PG_ENV/);
  });
  it('통과하면 검증 값으로 다시 만든 주소를 돌려줌(원래 문자열이 아니라 host·port·DB·계정 명시)', () => {
    const t = requireTestDb({ ...env, AWW_LOCAL_ADMIN_URL: 'postgresql://postgres:p%40w@localhost:55432/aww_t1', AWW_LOCAL_APP_URL: P('aww_t1', 'localhost'), AWW_TEST_RUN_TOKEN: 't' });
    expect(t.db).toBe('aww_t1');
    expect(t.adminUrl).toBe('postgres://postgres:p%40w@localhost:55432/aww_t1');
    expect(t.appUrl).toBe('postgres://aww_app:pw2@localhost:55432/aww_t1');
  });
});

describe('buildUrl', () => {
  it('IPv6 루프백은 대괄호로 감쌈', () => {
    expect(buildUrl({ host: '::1', port: '55432', db: 'aww_t1', user: 'u', password: 'p' })).toBe('postgres://u:p@[::1]:55432/aww_t1');
  });
});

// A3(Master msg_210852494972·Mac msg_426536dd4389): 보조 DB 이름 공간 분리 + 기존 이름이 있으면 만들기·지우기 전에 중단
describe('A3 이름 공간 분리', () => {
  const T1 = { db: 'aww_t1', adminUrl: A('aww_t1'), appUrl: P('aww_t1') };
  it('보조 DB = awwaux_<뒷부분>__<용도>, 같은 서버·계정 주소', () => {
    expect(auxDbName('aww_zip1119_wf', 'gmail_a2')).toBe('awwaux_zip1119_wf__gmail_a2');
    expect(auxDbFor(T1, 'gmail_wire')).toEqual({ name: 'awwaux_t1__gmail_wire', adminUrl: A('awwaux_t1__gmail_wire'), appUrl: P('awwaux_t1__gmail_wire') });
  });
  it('Mac 반례: 시험 DB aww_t1의 보조 DB가 다른 작업자의 주 DB aww_t1_gmail_a2와 같아지지 않음', () => {
    const other = 'aww_t1_gmail_a2';
    expect(validateTestDb({ admin: A(other), app: P(other), claim: other }).ok).toBe(true); // 다른 작업자는 이 이름을 쓸 수 있음
    expect(auxDbName('aww_t1', 'gmail_a2')).not.toBe(other);
    expect(auxDbName(other, 'gmail_a2')).not.toBe(auxDbName('aww_t1', 'gmail_a2'));
  });
  it('보조 DB 이름은 주 DB로 통과하지 못함(두 이름 공간이 겹치지 않음)', () => {
    for (const aux of ['awwaux_t1__gmail_a2', 'awwaux_zip1119_wf__gmail_wire']) {
      expect(validateTestDb({ admin: A(aux), app: P(aux), claim: aux })).toEqual({ ok: false, code: 'BAD_DB_NAME' });
    }
  });
  it('(주 DB, 용도) → 보조 이름이 일대일: 표본 조합에서 같은 이름 0', () => {
    const mains = ['aww_t1', 'aww_t1_a', 'aww_t1_a_b', 'aww_a_t1', 'aww_zip1119_wf'];
    const tags = ['gmail_a2', 'gmail_f03', 'gmail_wire', 'a', 'a_b'];
    const seen = new Map<string, string>();
    for (const m of mains) for (const t of tags) {
      const n = auxDbName(m, t);
      expect(seen.get(n), `${m}+${t}`).toBeUndefined();
      seen.set(n, `${m}+${t}`);
    }
  });
  it('주 DB 이름: 밑줄 두 개·끝 밑줄·40자 초과 거부', () => {
    for (const db of ['aww_a__b', 'aww_a_', `aww_${'a'.repeat(37)}`]) {
      expect(validateTestDb({ admin: A(db), app: P(db), claim: db })).toEqual({ ok: false, code: 'BAD_DB_NAME' });
    }
  });
  it('잘못된 용도·이름은 BAD_AUX_NAME', () => {
    expect(() => auxDbName('aww_t1', 'a__b')).toThrow(/BAD_AUX_NAME/);
    expect(() => auxDbName('aww_t1', 'x; drop')).toThrow(/BAD_AUX_NAME/);
    expect(() => auxDbName('aww', 'gmail_a2')).toThrow(/BAD_AUX_NAME/);
  });
  it('잘못된 % 인코딩 주소는 BAD_URL로 통일', () => {
    expect(validateTestDb({ admin: 'postgres://u:%zz@127.0.0.1:55432/aww_x', app: P('aww_x'), claim: 'aww_x' })).toEqual({ ok: false, code: 'BAD_URL' });
    expect(validateTestDb({ admin: A('aww_x'), app: 'postgres://aww_app:p@127.0.0.1:55432/aww_%E0', claim: 'aww_x' })).toEqual({ ok: false, code: 'BAD_URL' });
  });
});

/** 모의 관리 세션: 실행한 질의를 기록하고, current_database()·pg_database 응답을 정해 둔다(실제 DB 연결 0). */
function mockAdmin(current: string, existing: string[]) {
  const calls: string[] = [];
  const sql = (async (strings: TemplateStringsArray, ...vals: unknown[]) => {
    const text = strings.join('$');
    calls.push(`q:${text.replace(/\s+/g, ' ').trim()}|${vals.join(',')}`);
    if (text.includes('current_database()')) return [{ db: current }];
    if (text.includes('datname = ')) return existing.includes(String(vals[0])) ? [{ '?column?': 1 }] : [];
    if (text.includes('starts_with')) return existing.filter((n) => n.startsWith(String(vals[0]))).sort().map((datname) => ({ datname }));
    return [];
  }) as any;
  sql.unsafe = async (text: string) => {
    calls.push(`ddl:${text}`);
    return [];
  };
  return { sql, calls, ddl: () => calls.filter((c) => c.startsWith('ddl:')) };
}

describe('A3 차단 회귀(모의 — 만들기·지우기·자식 실행 전에 중단)', () => {
  const T1 = { db: 'aww_t1', adminUrl: A('aww_t1'), appUrl: P('aww_t1') };
  const AUX = 'awwaux_t1__gmail_a2';
  it('기존 같은 이름 보조 DB가 있으면 AUX_EXISTS, create·drop 0', async () => {
    const m = mockAdmin('aww_t1', [AUX]);
    await expect(createAuxDb(m.sql, T1, AUX)).rejects.toThrow(/AUX_EXISTS/);
    expect(m.ddl()).toEqual([]);
  });
  it('관리 세션이 다른 DB면 WRONG_TARGET, 존재 확인·DDL 0', async () => {
    const m = mockAdmin('aww', []);
    await expect(createAuxDb(m.sql, T1, AUX)).rejects.toThrow(/WRONG_TARGET/);
    expect(m.calls).toHaveLength(1);
  });
  it('내 보조 이름 형식이 아니면(다른 작업자 주 DB 이름 등) BAD_AUX_NAME, DDL 0', async () => {
    for (const name of ['aww_t1_gmail_a2', 'awwaux_t2__gmail_a2', 'awwaux_t1__a__b']) {
      const m = mockAdmin('aww_t1', []);
      await expect(createAuxDb(m.sql, T1, name)).rejects.toThrow(/BAD_AUX_NAME/);
      await expect(dropAuxDb(m.sql, T1, name, true)).rejects.toThrow(/BAD_AUX_NAME/);
      expect(m.ddl()).toEqual([]);
    }
  });
  it('정상: 없으면 큰따옴표 이름으로 한 번 생성', async () => {
    const m = mockAdmin('aww_t1', ['aww_t1_gmail_a2']); // 다른 작업자의 주 DB가 있어도 영향 없음
    await expect(createAuxDb(m.sql, T1, AUX)).resolves.toBe(true);
    expect(m.ddl()).toEqual([`ddl:create database "${AUX}"`]);
  });
  it('정리: 이번 실행이 만들지 않았으면(created=false) 아무것도 안 함', async () => {
    const m = mockAdmin('aww_t1', [AUX]);
    await expect(dropAuxDb(m.sql, T1, AUX, false)).resolves.toBe(false);
    expect(m.calls).toEqual([]);
  });
  it('정리: 만든 것만, 같은 세션 확인 뒤 drop', async () => {
    const m = mockAdmin('aww_t1', [AUX]);
    await expect(dropAuxDb(m.sql, T1, AUX, true)).resolves.toBe(true);
    expect(m.ddl()).toEqual([`ddl:drop database if exists "${AUX}" with (force)`]);
    const w = mockAdmin('aww', [AUX]);
    await expect(dropAuxDb(w.sql, T1, AUX, true)).rejects.toThrow(/WRONG_TARGET/);
    expect(w.ddl()).toEqual([]);
  });
  it('실행기 사전 점검: 내 보조 DB 잔여만 찾음(다른 작업자 주 DB·다른 시험 DB 보조는 제외)', async () => {
    const m = mockAdmin('aww_t1', ['aww_t1_gmail_a2', 'awwaux_t1_x__gmail_a2', AUX, 'awwaux_t1__gmail_wire']);
    await expect(findAuxLeftovers(m.sql, 'aww_t1')).resolves.toEqual([AUX, 'awwaux_t1__gmail_wire']);
    const w = mockAdmin('aww', [AUX]);
    await expect(findAuxLeftovers(w.sql, 'aww_t1')).rejects.toThrow(/WRONG_TARGET/);
  });
});

describe('assertCurrentDatabase', () => {
  const fake = (db: string) => (async () => [{ db }]) as never;
  it('같은 세션의 실제 DB가 기대값이면 통과', async () => {
    await expect(assertCurrentDatabase(fake('aww_t1'), 'aww_t1')).resolves.toBeUndefined();
  });
  it('다르면 WRONG_TARGET으로 거부(호출자는 DDL·잠금·자식 실행 전에 멈춤)', async () => {
    await expect(assertCurrentDatabase(fake('aww'), 'aww_t1')).rejects.toThrow(/WRONG_TARGET/);
  });
});
