// wp-blogger-auto DB — 실제 Postgres(도커, 네트워크 없음)에 마이그레이션을 적용해 확인한다. 운영 DB는 건드리지 않는다.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';

const container = execFileSync('docker', ['run', '--pull', 'never', '--rm', '-d', '--network', 'none', '--label', 'aimaster.wba-test=true',
  '-e', 'POSTGRES_HOST_AUTH_METHOD=trust', 'postgres:17-alpine'], { encoding: 'utf8', windowsHide: true }).trim();
const q = v => `'${String(v).replaceAll("'", "''")}'`;
const sql = (text, role = 'postgres', uid = null) => execFileSync('docker', ['exec', '-i', container, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres'], {
  input: (uid ? `select set_config('request.jwt.claim.sub', ${q(uid)}, false);` : '') + (role === 'postgres' ? '' : `set role ${role};`) + text,
  encoding: 'utf8', windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }).trim().split('\n').filter(l => l && !/^[0-9a-f-]{36}$/.test(l) || l === '').join('\n');
const errorOf = fn => { try { fn(); return ''; } catch (e) { return String(e.stderr || e.message); } };
let n = 0; const check = async (name, run) => { await run(); console.log(`ok ${++n} - ${name}`); };
// _register_program.sql은 메인 사이트 programs 표(이 시험 흉내 밖)에 쓰므로 제외(2026-11-27)
const migrations = readdirSync(new URL('../supabase/migrations/', import.meta.url)).filter(f => f.endsWith('.sql') && !f.endsWith('_register_program.sql')).sort()
  .map(f => readFileSync(new URL(`../supabase/migrations/${f}`, import.meta.url), 'utf8'));
// 글감·분류는 블로그 4개 프로그램 공용 표(루트 supabase/migrations/0079, 2026-11-27) — 이 시험 Postgres에는 pg_cron이 없어 예약 등록 줄만 빼고 적용한다
migrations.push(readFileSync(new URL('../../supabase/migrations/0079_blog_shared_collector.sql', import.meta.url), 'utf8')
  .split('\n').filter(l => !/cron\.(un)?schedule/.test(l)).join('\n'));
try {
  let ready = false;
  for (let i = 0; i < 100 && !ready; i++) {
    const logs = execFileSync('docker', ['logs', container], { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    if (logs.includes('init process complete')) { try { sql('select 1;'); ready = true; } catch {} }
    if (!ready) await new Promise(r => setTimeout(r, 150));
  }
  assert.ok(ready);
  // Supabase 흉내: 역할·auth.uid()·profiles·공용 연동 표·storage.buckets
  sql(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create schema storage;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth,public,storage to anon,authenticated,service_role;
    grant execute on function auth.uid() to anon,authenticated,service_role;
    alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
    create table public.profiles(id uuid primary key references auth.users(id),retention_exempt boolean not null default false);
    create table public.integration_catalog(key text primary key, kind text not null check (kind in ('oauth_account','api_key','account_set')), label text not null,
      description text, key_names text[] not null default '{}', scope_sets jsonb not null default '{}', guide_id uuid, connect_program_url text,
      sort_order int not null default 100, is_active boolean not null default true);
    insert into public.integration_catalog(key,kind,label) values ('youtube','oauth_account','YouTube 채널');
    create table public.member_platform_accounts(id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
      platform text not null references public.integration_catalog(key), external_id text not null, access_token text not null);
    create table storage.buckets(id text primary key, name text not null, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);`);
  for (const m of migrations) sql(m);

  const user = randomUUID(), other = randomUUID(), admin = randomUUID();
  sql(`insert into auth.users values(${q(user)}),(${q(other)}),(${q(admin)});
    insert into profiles(id,retention_exempt) values(${q(user)},false),(${q(other)},false),(${q(admin)},true);`);
  const add = (u, extra = '') => sql(`insert into wba_posts(user_id,platform,title,html,images${extra ? ',' + extra.split('=')[0] : ''})
    values(${q(u)},'blogger','t','<p>b</p>','[{"path":"${u}/x/1.jpg","url":"https://u/1.jpg"}]'${extra ? ',' + extra.split('=').slice(1).join('=') : ''}) returning id;`, 'service_role');

  await check('DB01 카탈로그에 wordpress·blogger 추가, 마이그레이션을 두 번 적용해도 오류 없음', () => {
    for (const m of migrations) sql(m);
    assert.equal(sql(`select string_agg(key, ',' order by key) from integration_catalog where key in ('wordpress','blogger');`), 'blogger,wordpress');
    assert.equal(sql(`select scope_sets->'publish'->>0 from integration_catalog where key='blogger';`), 'https://www.googleapis.com/auth/blogger');
    assert.equal(sql(`select public::text from storage.buckets where id='wba-images';`), 'true');
  });

  await check('DB02 회원은 자기 글만 보이고, 넣기·고치기는 못 하며, 자기 글 지우기만 가능', () => {
    add(user); add(other);
    assert.equal(sql(`select count(*) from wba_posts;`, 'authenticated', user), '1');
    assert.match(errorOf(() => sql(`insert into wba_posts(user_id,platform) values(${q(user)},'wordpress');`, 'authenticated', user)), /permission denied/);
    assert.match(errorOf(() => sql(`update wba_posts set status='published';`, 'authenticated', user)), /permission denied/);
    sql(`delete from wba_posts;`, 'authenticated', user);
    assert.equal(sql(`select count(*) from wba_posts where user_id=${q(other)};`), '1', '다른 회원 글은 남음');
    assert.equal(sql(`select count(*) from wba_posts where user_id=${q(user)};`), '0');
  });

  await check('DB03 비로그인(anon)은 읽기 불가, 회원은 정리 함수 실행 불가', () => {
    assert.match(errorOf(() => sql(`select count(*) from wba_posts;`, 'anon')), /permission denied/);
    assert.match(errorOf(() => sql(`select * from wba_cleanup();`, 'authenticated', user)), /permission denied/);
  });

  await check('DB04 30일 정리: 만료 일반 글 삭제+이미지 경로 반환, 관리자·시험 계정 제외, 구글 발행 글은 본문만 비움, 기한 전 글 유지', () => {
    sql(`delete from wba_posts;`);
    add(user, `expires_at=now() - interval '1 day'`);
    add(admin, `expires_at=now() - interval '1 day'`);
    add(other, `expires_at=now() - interval '1 day'`);
    sql(`update wba_posts set keep_images=true, status='published' where user_id=${q(other)};`);
    add(user, `expires_at=now() + interval '10 days'`);
    const paths = sql(`select * from wba_cleanup();`, 'service_role');
    assert.equal(paths, `${user}/x/1.jpg`, '만료된 일반 글의 이미지 경로만');
    assert.equal(sql(`select count(*) from wba_posts where user_id=${q(user)};`), '1', '기한 전 글은 남음');
    assert.equal(sql(`select count(*) from wba_posts where user_id=${q(admin)};`), '1', '관리자·시험 계정 열외');
    // 2026-11-11 「발행 1년」 규칙(20261111130000): 실제 발행 글은 발행일+1년까지 원고·이미지·기록을 그대로 둔다(예전 「본문만 비움」 기대값 갱신)
    assert.equal(sql(`select html || '|' || jsonb_array_length(images) from wba_posts where user_id=${q(other)};`), '<p>b</p>|1', '발행 글은 1년 동안 그대로');
    assert.equal(sql(`select count(*) from wba_cleanup();`, 'service_role'), '0', '두 번째 정리는 할 일 없음');
  });

  await check('DB05 상태·방식 값 제한', () => {
    assert.match(errorOf(() => sql(`insert into wba_posts(user_id,platform,status) values(${q(user)},'blogger','done');`, 'service_role')), /check constraint/);
    assert.match(errorOf(() => sql(`insert into wba_posts(user_id,platform) values(${q(user)},'tistory');`, 'service_role')), /check constraint/);
    assert.match(errorOf(() => sql(`insert into wba_posts(user_id,platform,mode) values(${q(user)},'wordpress','now');`, 'service_role')), /check constraint/);
  });
  // --- 글 수집(공용 0079_blog_shared_collector.sql + 20261127120000_wba_collector.sql) ---
  const mat = (u, extra = '') => sql(`insert into blog_collected_materials(user_id,source_slug,candidate${extra ? ',created_at,expires_at' : ''})
    values(${q(u)},'wp-blogger-auto','{"title":"t"}'${extra ? ',' + extra : ''}) returning 'id:' || id;`, 'service_role').replace(/^id:/, '');

  await check('DB06 글감: 회원은 본인·만료 전만 읽고, 직접 쓰기·고치기·지우기 불가, 30일 넘는 만료는 거절', () => {
    sql(`delete from blog_collected_materials;`);
    mat(user); mat(other); mat(user, `now() - interval '31 days', now() - interval '1 day'`);
    assert.equal(sql(`select count(*) from blog_collected_materials;`, 'authenticated', user), '1');
    assert.match(errorOf(() => sql(`insert into blog_collected_materials(user_id,source_slug,candidate) values(${q(user)},'wp-blogger-auto','{}');`, 'authenticated', user)), /permission denied/);
    assert.match(errorOf(() => sql(`update blog_collected_materials set candidate='{}';`, 'authenticated', user)), /permission denied/);
    assert.match(errorOf(() => sql(`delete from blog_collected_materials;`, 'authenticated', user)), /permission denied/);
    assert.match(errorOf(() => sql(`select count(*) from blog_collected_materials;`, 'anon')), /permission denied/);
    assert.match(errorOf(() => sql(`insert into blog_collected_materials(user_id,source_slug,candidate,expires_at) values(${q(user)},'wp-blogger-auto','{}',now() + interval '40 days');`, 'service_role')), /check constraint/);
    assert.match(errorOf(() => sql(`insert into blog_collected_materials(user_id,source_slug,candidate) values(${q(user)},'wp-blogger-auto','[]');`, 'service_role')), /check constraint/);
  });

  await check('DB07 글감 수정 함수: 서버만 실행, 맞는 버전이면 수정·삭제, 남의 것·옛 버전이면 전체 취소(source_conflict)', () => {
    sql(`delete from blog_collected_materials;`);
    const id1 = mat(user), id2 = mat(user), theirs = mat(other);
    const rev = (id) => sql(`select updated_at from blog_collected_materials where id=${q(id)};`);
    assert.match(errorOf(() => sql(`select blog_edit_collected_materials(${q(user)}, '[]');`, 'authenticated', user)), /permission denied/);
    const ch = (arr) => q(JSON.stringify(arr));
    sql(`select blog_edit_collected_materials(${q(user)}, ${ch([{ id: id1, revision: rev(id1), fields: { status: 'used' } }])}::jsonb);`, 'service_role');
    assert.equal(sql(`select candidate->>'status' from blog_collected_materials where id=${q(id1)};`), 'used');
    assert.match(errorOf(() => sql(`select blog_edit_collected_materials(${q(user)}, ${ch([{ id: id2, revision: rev(id2), delete: true }, { id: theirs, revision: rev(theirs), delete: true }])}::jsonb);`, 'service_role')), /source_conflict/);
    assert.equal(sql(`select count(*) from blog_collected_materials;`), '3', '한 건이라도 남의 것이면 아무것도 지우지 않음');
    assert.match(errorOf(() => sql(`select blog_edit_collected_materials(${q(user)}, ${ch([{ id: id1, revision: '2000-01-01T00:00:00Z', fields: { status: 'ready' } }])}::jsonb);`, 'service_role')), /source_conflict/);
    sql(`select blog_edit_collected_materials(${q(user)}, ${ch([{ id: id2, revision: rev(id2), delete: true }])}::jsonb);`, 'service_role');
    assert.equal(sql(`select count(*) from blog_collected_materials where id=${q(id2)};`), '0');
  });

  await check('DB08 분류: 회원은 본인 분류만 관리, 비로그인 불가', () => {
    sql(`insert into blog_content_categories(user_id,id,name) values(${q(other)},'c1','남의 분류');`);
    sql(`insert into blog_content_categories(user_id,id,name) values(${q(user)},'c1','내 분류');`, 'authenticated', user);
    assert.equal(sql(`select string_agg(name, ',') from blog_content_categories;`, 'authenticated', user), '내 분류');
    assert.match(errorOf(() => sql(`insert into blog_content_categories(user_id,id,name) values(${q(other)},'c2','x');`, 'authenticated', user)), /row-level security/);
    sql(`delete from blog_content_categories;`, 'authenticated', user);
    assert.equal(sql(`select count(*) from blog_content_categories;`), '1', '남의 분류는 남음');
    assert.match(errorOf(() => sql(`select count(*) from blog_content_categories;`, 'anon')), /permission denied/);
  });

  await check('DB09 정리 함수: 만료 글감 삭제(예외 회원 제외), source_bundle 칸은 객체만', () => {
    sql(`delete from blog_collected_materials;`);
    mat(user, `now() - interval '31 days', now() - interval '1 day'`);
    mat(admin, `now() - interval '31 days', now() - interval '1 day'`);
    mat(user);
    assert.match(errorOf(() => sql(`select blog_collected_materials_cleanup();`, 'authenticated', user)), /permission denied/);
    assert.equal(sql(`select blog_collected_materials_cleanup();`, 'service_role'), '1', '만료 1건만 지움');
    assert.equal(sql(`select count(*) from blog_collected_materials where user_id=${q(user)};`), '1', '만료분만 지움');
    assert.equal(sql(`select count(*) from blog_collected_materials where user_id=${q(admin)};`), '1', '관리자·시험 계정 열외');
    assert.match(errorOf(() => sql(`insert into wba_posts(user_id,platform,source_bundle) values(${q(user)},'wordpress','[1]');`, 'service_role')), /check constraint/);
    sql(`insert into wba_posts(user_id,platform,source_bundle) values(${q(user)},'wordpress','{"id":"x"}');`, 'service_role');
  });
  await check('DB10 공용 글감: 블로그 4개 프로그램 이름만 허용, 다른 프로그램에서 모은 본인 글감도 함께 보임', () => {
    sql(`delete from blog_collected_materials;`);
    for (const slug of ['naver-blog-agent','wp-blogger-auto','naver-blog-seo-studio','blog-keyword']) sql(`insert into blog_collected_materials(user_id,source_slug,candidate) values(${q(user)},${q(slug)},'{}');`, 'service_role');
    assert.match(errorOf(() => sql(`insert into blog_collected_materials(user_id,source_slug,candidate) values(${q(user)},'tistory-auto-blog','{}');`, 'service_role')), /check constraint/);
    assert.equal(sql(`select count(distinct source_slug) from blog_collected_materials;`, 'authenticated', user), '4');
    assert.equal(sql(`select count(*) from blog_collected_materials;`, 'authenticated', other), '0', '다른 회원에게는 안 보임');
  });
  console.log(`\n${n}개 통과`);
} finally {
  execFileSync('docker', ['rm', '-f', container], { stdio: 'ignore', windowsHide: true });
}
