// 히스토리 작은 사진 시험 — 2026-11-23, CC-SNS-01, 주인님 「히스토리 목록용 작은 사진을 따로」.
// 축소는 실제 sharp, 저장소·DB는 가짜. ★ 이 시험으로 알 수 없는 것: 배포 환경의 sharp, 실제 서명 주소.
import test, { afterEach } from "node:test";
import { importHistoryStore } from "./helpers/importHistoryStore.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { makeHistoryThumb } from "../src/lib/historyThumb.ts";

const S = await importHistoryStore();

const U = "11111111-1111-1111-1111-111111111111";
const DELETE_ID = "22222222-2222-4222-8222-222222222222";
const rpcErrors = [];
afterEach(() => assert.deepEqual(rpcErrors.splice(0), [], "Unknown or out-of-sequence deletion RPC"));

const big = await sharp(randomBytes(800 * 1400 * 3), { raw: { width: 800, height: 1400, channels: 3 } }).png().toBuffer();

function fake({ rows = [], thumbFail = false, missing = [] } = {}) {
  const uploads = [], removed = [], signed = [], gateCalls = [];
  const records = rows.map((row) => ({ ...row, user_id: U }));
  const objects = new Set(records.flatMap(({ image_path }) => [image_path, image_path.replace(/\.[^./]+$/, ".thumb.jpg")]));
  const steps = [
    ["observe", []],
    ["begin_delete", ["p_revision"]],
    ["claim_remove", ["p_token"]],
    ["remove_confirmed", ["p_token"]],
    ["finish", []],
  ];
  let removeToken;
  const rpc = async (name, args) => {
    try {
      assert.equal(name, "aif_gallery_step");
      assert.equal(args.p_user, U);
      assert.equal(args.p_kind, "photo");
      assert.equal(args.p_item, DELETE_ID);
      const expected = steps[gateCalls.length];
      assert(expected);
      const [step, extra] = expected;
      assert.equal(args.p_step, step);
      assert.deepEqual(Object.keys(args).sort(), ["p_user","p_kind","p_item","p_step",...extra].sort());
      const index = records.findIndex((row) => row.id === DELETE_ID && row.user_id === U);
      assert.notEqual(index, -1);
      const original = records[index].image_path;
      assert.equal(original, `${U}/history/${DELETE_ID}.webp`);
      gateCalls.push(step);

      if (step === "observe") return { data: { status: "absent", revision: -1 }, error: null };
      if (step === "begin_delete") {
        assert.equal(args.p_revision, -1);
        return { data: { status: "storage_pending", revision: 1, original_path: original }, error: null };
      }
      if (step === "claim_remove") {
        assert.match(args.p_token, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
        removeToken = args.p_token;
        return { data: { status: "storage_pending", revision: 2, io_token: removeToken }, error: null };
      }
      if (step === "remove_confirmed") {
        assert.equal(args.p_token, removeToken);
        assert.equal(objects.size, 0);
        return { data: { status: "files_removed", revision: 3 }, error: null };
      }
      records.splice(index,1);
      return { data: { status: "deleted", revision: 4 }, error: null };
    } catch (error) {
      rpcErrors.push(error.message);
      throw error;
    }
  };
  const from = (table) => {
    assert.equal(table, "aif_history");
    let owner, limit;
    const query = {
      insert: () => query,
      select: () => query,
      order: () => query,
      eq(column, value) { assert.equal(column,"user_id"); owner = value; return query; },
      range(start, end) { assert.equal(start,0); limit = end + 1; return query; },
      single: async () => ({ data: { created_at: "2026-11-23T00:00:00.000Z" }, error: null }),
      then(resolve) {
        assert.equal(owner, U);
        const data = records.filter((row) => row.user_id === owner);
        return resolve({ data: limit === undefined ? data : data.slice(0, limit), error: null });
      },
    };
    return query;
  };
  const storage = { from: (bucket) => {
    assert.equal(bucket,"aif-history");
    return {
      upload: async (path, bytes, opts) => {
        if (thumbFail && path.endsWith(".thumb.jpg")) return { error: { message: "x" } };
        uploads.push({ path, bytes, opts }); return { error: null };
      },
      remove: async (paths) => {
        assert(removeToken);
        paths.forEach((path) => objects.delete(path));
        removed.push(...paths);
        return { error: null };
      },
      exists: async (path) => objects.has(path) ? { data: true, error: null } : { data: false, error: { status: 404 } },
      createSignedUrl: async (p, ttl) => { signed.push([p, ttl]); return { data: { signedUrl: "https://s/" + p } }; },
      createSignedUrls: async (ps, ttl) => { signed.push([ps, ttl]); return { data: ps.map((path) => ({ path, signedUrl: missing.includes(path) ? null : "https://s/" + path })) }; },
    };
  } };
  return { uploads, removed, signed, gateCalls, deps: { admin: { from, storage, rpc }, userId: U, loadExemptIds: async () => new Set([U]) } };
}
const save = (f, bytes, makeThumb) => S.saveHistoryRecord({ ...f.deps, makeThumb }, { bytes, mime: "image/png", captions: [], config: {}, summary: "" }, () => "id-1");

test("축소: 360×480 안의 JPEG, 비율 그대로", async () => {
  const m = await sharp(await makeHistoryThumb(big)).metadata();
  assert.equal(m.format, "jpeg"); assert.ok(m.width <= 360 && m.height <= 480);
  assert.ok(Math.abs(m.width / m.height - 800 / 1400) < 0.01);
});

test("축소: 그림이 아니면 null(던지지 않음)", async () => {
  assert.equal(await makeHistoryThumb(Buffer.from("not an image")), null);
});

test("저장: 원본은 그대로, 옆에 작은 사진(주소 12시간)", async () => {
  const f = fake();
  const r = await save(f, big, makeHistoryThumb);
  assert.deepEqual(f.uploads.map((u) => u.path), [`${U}/history/id-1.png`, `${U}/history/id-1.thumb.jpg`]);
  assert.ok(big.equals(f.uploads[0].bytes)); assert.ok(f.uploads[1].bytes.length < big.length / 10);
  assert.match(r.body.item.thumbUrl, /id-1\.thumb\.jpg$/);
  assert.ok(f.signed.some(([p, ttl]) => p === `${U}/history/id-1.thumb.jpg` && ttl === 12 * 3600));
});

test("저장: 300KB 이하는 만들지 않는다", async () => {
  const f = fake();
  let called = 0;
  await save(f, Buffer.alloc(300 * 1024), async () => { called++; return null; });
  assert.equal(called, 0); assert.equal(f.uploads.length, 1);
});

test("작은 사진이 실패해도 원본 저장은 성공", async () => {
  for (const [f, make] of [[fake({ thumbFail: true }), makeHistoryThumb], [fake(), async () => null], [fake(), async () => { throw new Error("x"); }]]) {
    const r = await save(f, big, make);
    assert.equal(r.status, 200); assert.equal(r.body.item.thumbUrl, undefined); assert.equal(f.removed.length, 0);
  }
});

test("목록: 있으면 작은 사진 주소, 예전 사진은 원본", async () => {
  const row = (id) => ({ id, image_path: `${U}/history/${id}.png`, captions: [], config: {}, summary: "", created_at: new Date().toISOString() });
  const f = fake({ rows: [row("a"), row("b")], missing: [`${U}/history/b.thumb.jpg`] });
  const { items } = (await S.getHistory(f.deps)).body;
  assert.match(items[0].thumbUrl, /a\.thumb\.jpg$/); assert.equal(items[1].thumbUrl, undefined); assert.match(items[1].imageUrl, /b\.png$/);
});

test("삭제: 원본과 작은 사진을 함께", async () => {
  const f = fake({ rows: [{ id: DELETE_ID, image_path: `${U}/history/${DELETE_ID}.webp` }] });
  const result = await S.deleteHistory(f.deps, { id: null, all: true });
  assert.deepEqual(result, { status: 200, body: { ok: true, removed: 1 } });
  assert.deepEqual(f.removed, [`${U}/history/${DELETE_ID}.webp`, `${U}/history/${DELETE_ID}.thumb.jpg`]);
  assert.deepEqual(f.gateCalls, ["observe", "begin_delete", "claim_remove", "remove_confirmed", "finish"]);
});

test("화면: 목록 세 곳은 작은 사진, 게시·예약·선택은 원본", () => {
  const read = (f) => readFileSync(new URL(`../src/components/${f}.tsx`, import.meta.url), "utf8");
  assert.match(read("GalleryView"), /src=\{item\.thumbUrl \?\? item\.imageUrl\}/);
  assert.match(read("InstagramPublishPanel"), /src=\{p\.thumb \?\? p\.url\}/);
  assert.match(read("RoutineSchedulePanel"), /src=\{h\.thumbUrl \?\? h\.imageUrl\}/);
  assert.match(read("RoutineSchedulePanel"), /toFeedJpeg\(h\.imageUrl\)/);
  assert.match(read("InstagramPublishPanel"), /toFeedJpeg\(p\.url\)/);
});
