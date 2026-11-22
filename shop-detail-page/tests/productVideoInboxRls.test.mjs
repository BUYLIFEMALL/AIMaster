// MOV-20261119-01 받는 쪽 격리 DB 시험(계약 A6 5절 「권한(격리 DB)」「만료·변경」「비원자 구간」) — 2026-11-22.
// 원스톱 표 마이그레이션 원본(shorts-onestop-studio/supabase/migrations/0002_shorts_onestop_items.sql)과
// 상세페이지 표 마이그레이션 원본(supabase/migrations/20261120_product_videos.sql)을 내장형 Postgres(PGlite)에 그대로 적용하고,
// 「붙이기」 서버 동작(lib/actions/productVideos.ts)과 같은 순서를 로그인 회원 역할의 SQL로 재현한다:
//   회원 세션으로 원스톱 행 재조회(lib/productVideoStore.ts readProjectVideo와 같은 조건) → pickProjectVideo → 본인 상품 확인 → insert on conflict do nothing.
// 운영 DB·Supabase 는 건드리지 않는다. PGlite 는 이 프로그램의 의존성이 아니다 — 저장소 밖에 설치한 뒤 알려 줄 때만 돈다:
//   PGLITE_MODULE=<…/node_modules/@electric-sql/pglite/dist/index.js> node --test tests/productVideoInboxRls.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { pickProjectVideo, DETAIL_PAGE_FROM, INBOX_NOT_FOUND, NOT_OWN_PRODUCT } from "../lib/productVideo.ts";

const where = process.env.PGLITE_MODULE;
const skip = { skip: !where && "PGLITE_MODULE 없음" };
const A = "11111111-1111-4111-8111-111111111111", B = "22222222-2222-4222-8222-222222222222";
const PA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", PB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const VID = "dQw4w9WgXcQ", VID2 = "abcdefghijk";

const upload = (over = {}) => ({ videoId: VID, url: `https://youtu.be/${VID}`, title: "텀블러 홍보 쇼츠", privacy: "public", publishAt: null, channel: null, uploadedAt: "2026-11-22T01:00:00Z", ...over });
const projectData = (productId, uploads = [upload()]) => ({ youtube: uploads, product: { name: "텀블러", from: DETAIL_PAGE_FROM, id: productId, photos: 0 } });

async function freshDb() {
  const { PGlite } = await import(pathToFileURL(where).href);
  const db = new PGlite();
  await db.exec(`
    create role authenticated nologin;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to authenticated;
    create table public.shop_products (id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade, name text, product_label text);
    alter table public.shop_products enable row level security;
    create policy "shop_products_select_own" on public.shop_products for select using (auth.uid() = user_id);
    insert into auth.users values ('${A}'), ('${B}');
    insert into public.shop_products (id, user_id, name) values ('${PA}', '${A}', 'A의 상품'), ('${PB}', '${B}', 'B의 상품');
  `);
  await db.exec(await readFile(new URL("../../shorts-onestop-studio/supabase/migrations/0002_shorts_onestop_items.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/20261120_product_videos.sql", import.meta.url), "utf8"));
  // Supabase 기본값처럼 표 권한은 모두 주고, 막는 일은 권한 정책(RLS)만 하게 한다
  await db.exec(`grant select, insert, update, delete on public.shop_products, public.shop_product_videos, public.shorts_onestop_items to authenticated;`);
  const as = async (userId, sql, params = []) => {
    await db.exec(`set role authenticated; set request.jwt.claim.sub = '${userId}';`);
    try { return await db.query(sql, params); } finally { await db.exec(`reset role; reset request.jwt.claim.sub;`); }
  };
  /** 원스톱에서 회원이 프로젝트를 저장한 것처럼(본인 세션) */
  const saveProject = async (userId, data) => (await as(userId, `insert into public.shorts_onestop_items (user_id, kind, title, data) values ($1, 'project', '쇼츠', $2) returning id`, [userId, data])).rows[0].id;
  /** readProjectVideo와 같은 재조회 조건(회원 세션) */
  const reread = (userId, item) => as(userId, `select data from public.shorts_onestop_items where id = $1 and user_id = $2 and kind = 'project'`, [item, userId]);
  const savedRows = async () => (await db.query(`select user_id, product_id, video_id, title, privacy, publish_at, source_item_id from public.shop_product_videos order by created_at`)).rows;
  /** 「붙이기」 서버 순서 재현. beforeInsert는 재조회와 저장 사이에 끼어드는 일(비원자 구간) */
  const attach = async (userId, item, video, beforeInsert) => {
    const r = await reread(userId, item);
    if (!r.rows.length) return { error: INBOX_NOT_FOUND };
    const picked = pickProjectVideo(item, r.rows[0].data, video);
    if ("error" in picked) return picked;
    const own = await as(userId, `select id from public.shop_products where id = $1 and user_id = $2`, [picked.input.productId, userId]);
    if (!own.rows.length) return { error: NOT_OWN_PRODUCT };
    if (beforeInsert) await beforeInsert();
    const v = picked.input;
    const ins = await as(userId, `insert into public.shop_product_videos (user_id, product_id, video_id, title, privacy, publish_at, uploaded_at, source_item_id)
      values ($1, $2, $3, $4, $5, $6, $7, $8) on conflict (user_id, product_id, video_id) do nothing returning id`,
      [userId, v.productId, v.videoId, v.title, v.privacy, v.publishAt, v.uploadedAt, v.sourceItemId]);
    return { ok: true, duplicate: ins.rows.length === 0 };
  };
  return { db, as, saveProject, reread, attach, savedRows };
}

test("다른 회원의 링크 — 남의 원스톱 항목은 회원 세션으로 0행(조건을 빼도 0행), 3단계에서 끝나고 저장 0", skip, async () => {
  const { as, saveProject, reread, attach, savedRows } = await freshDb();
  const itemA = await saveProject(A, projectData(PA));
  assert.equal((await reread(B, itemA)).rows.length, 0);
  assert.equal((await as(B, `select data from public.shorts_onestop_items where id = $1`, [itemA])).rows.length, 0, "user_id 조건이 없어도 권한 정책이 막는다");
  assert.deepEqual(await attach(B, itemA, VID), { error: INBOX_NOT_FOUND });
  assert.equal((await savedRows()).length, 0);
});

test("정상 붙이기 1행(값은 재조회한 행에서), 같은 링크 다시·연타는 0행이고 기존 값 유지", skip, async () => {
  const { as, saveProject, attach, savedRows } = await freshDb();
  const item = await saveProject(A, projectData(PA, [upload({ videoId: VID2 }), upload()]));
  assert.deepEqual(await attach(A, item, VID), { ok: true, duplicate: false });
  const [row] = await savedRows();
  assert.deepEqual({ ...row, publish_at: row.publish_at }, { user_id: A, product_id: PA, video_id: VID, title: "텀블러 홍보 쇼츠", privacy: "public", publish_at: null, source_item_id: item });
  // 원스톱에서 제목을 바꾼 뒤 다시·연타 → 1행 그대로, 갱신 없음
  await as(A, `update public.shorts_onestop_items set data = $1 where id = $2`, [projectData(PA, [upload({ title: "바뀐 제목" })]), item]);
  const again = await Promise.all([attach(A, item, VID), attach(A, item, VID)]);
  assert.ok(again.every((r) => r.ok && r.duplicate));
  const rows = await savedRows();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].title, "텀블러 홍보 쇼츠");
});

test("만료·변경 — 확인 화면 뒤 원스톱 행 삭제·기록 없음·예약 없는 비공개로 바뀜은 거절(저장 0), 유효한 예약 비공개는 1행", skip, async () => {
  const { as, saveProject, attach, savedRows } = await freshDb();
  const gone = await saveProject(A, projectData(PA));
  await as(A, `delete from public.shorts_onestop_items where id = $1`, [gone]);
  assert.deepEqual(await attach(A, gone, VID), { error: INBOX_NOT_FOUND }, "지운 프로젝트");
  const noRecord = await saveProject(A, projectData(PA, [upload({ videoId: VID2 })]));
  assert.deepEqual(await attach(A, noRecord, VID), { error: INBOX_NOT_FOUND }, "업로드 기록에 없는 영상");
  const turnedPrivate = await saveProject(A, projectData(PA));
  await as(A, `update public.shorts_onestop_items set data = $1 where id = $2`, [projectData(PA, [upload({ privacy: "private" })]), turnedPrivate]);
  assert.match((await attach(A, turnedPrivate, VID)).error, /비공개 영상은/);
  assert.equal((await savedRows()).length, 0, "거절된 경우 저장 0");
  const scheduled = await saveProject(A, projectData(PA, [upload({ privacy: "private", publishAt: "2026-12-01T09:00:00+09:00" })]));
  assert.deepEqual(await attach(A, scheduled, VID), { ok: true, duplicate: false });
  const rows = await savedRows();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].privacy, "private");
  assert.equal(new Date(rows[0].publish_at).toISOString(), "2026-12-01T00:00:00.000Z");
});

test("비원자 구간 — 재조회 직후 원스톱 행이 지워져도 재조회한 값으로 1행 저장되고 오류 없음(계약 3-2 원자성 범위)", skip, async () => {
  const { as, saveProject, attach, savedRows } = await freshDb();
  const item = await saveProject(A, projectData(PA));
  const r = await attach(A, item, VID, () => as(A, `delete from public.shorts_onestop_items where id = $1`, [item]));
  assert.deepEqual(r, { ok: true, duplicate: false });
  const rows = await savedRows();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].source_item_id, item, "지워진 원스톱 항목 번호는 기록용으로만 남는다(외래 키 없음)");
});

test("남의 상품을 겨냥 — 본인 원스톱 기록에 남의 상품 번호를 적어도 본인 상품 확인에서 끝나고, 직접 넣기도 DB가 거절", skip, async () => {
  const { as, saveProject, attach, savedRows } = await freshDb();
  const forged = await saveProject(B, projectData(PA));
  assert.deepEqual(await attach(B, forged, VID), { error: NOT_OWN_PRODUCT });
  await assert.rejects(
    as(B, `insert into public.shop_product_videos (user_id, product_id, video_id, privacy) values ($1, $2, $3, 'public')`, [B, PA, VID]),
    (e) => e.code === "42501" || /row-level security/.test(String(e.message)),
  );
  assert.equal((await savedRows()).length, 0);
});

test("지원 경로 밖 직접 넣기(계약 3-8) — 본인 상품이면 원스톱에 없는 영상 번호도 저장된다(DB 비강제, 기대 결과). 다른 회원에게는 0행", skip, async () => {
  const { as, savedRows } = await freshDb();
  const ins = await as(A, `insert into public.shop_product_videos (user_id, product_id, video_id, title, privacy) values ($1, $2, $3, '임의', 'public') returning id`, [A, PA, VID2]);
  assert.equal(ins.rows.length, 1);
  assert.equal((await savedRows()).length, 1);
  assert.equal((await as(B, `select id from public.shop_product_videos`)).rows.length, 0);
  assert.equal((await as(A, `select id from public.shop_product_videos`)).rows.length, 1);
});
