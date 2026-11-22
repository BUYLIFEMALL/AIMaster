// MOV-20261119-01 받는 화면 — 원스톱 행에서 붙일 값 꺼내기·표시·서버 순서(계약 A6 3-2·3-6·3-8·5). 실행: node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  checkInboxQuery, pickProjectVideo, videoDisplay, kstLabel, shortsUrl, attachVideo,
  DETAIL_PAGE_FROM, INBOX_BAD_URL, INBOX_NOT_FOUND, INBOX_NOT_DETAIL, INBOX_TITLE_TOO_LONG, INBOX_CONFIRM_NOTE, PRODUCT_VIDEOS_NOTE,
} from "../lib/productVideo.ts";

const ITEM = "dddddddd-dddd-4ddd-8ddd-dddddddddddd", PROD = "cccccccc-cccc-4ccc-8ccc-cccccccccccc", ME = "11111111-1111-4111-8111-111111111111";
const VID = "dQw4w9WgXcQ", VID2 = "abcdefghijk";
const up = (over = {}) => ({ videoId: VID, url: "https://evil.example/x", title: "텀블러 홍보 쇼츠", privacy: "public", publishAt: null, channel: "남의채널", uploadedAt: "2026-11-22T01:00:00Z", ...over });
const project = (o = {}) => ({ youtube: [up({ videoId: VID2 }), up()], product: { name: "텀블러", from: DETAIL_PAGE_FROM, id: PROD, photos: 0 }, ...o });

test("주소 값 — item은 UUID, video는 11자만. 나머지는 같은 문구로 거절", () => {
  assert.deepEqual(checkInboxQuery(ITEM.toUpperCase(), VID), { item: ITEM, video: VID });
  for (const [i, v] of [["x", VID], [ITEM, "short"], [ITEM, `${VID}x`], [ITEM, "dQw4w9WgX/Q"], [undefined, VID], [ITEM, undefined], [[ITEM], VID]]) {
    assert.deepEqual(checkInboxQuery(i, v), { error: INBOX_BAD_URL }, JSON.stringify([i, v]));
  }
});

test("원스톱 행 읽기 — 기록에 있는 영상만, 상세페이지 출처·상품 UUID만, 값은 행에서만(주소·채널 무시)", () => {
  const r = pickProjectVideo(ITEM, project(), VID);
  assert.ok("raw" in r);
  assert.deepEqual(r.input, { productId: PROD, videoId: VID, title: "텀블러 홍보 쇼츠", privacy: "public", publishAt: null, uploadedAt: "2026-11-22T01:00:00.000Z", sourceItemId: ITEM });
  assert.ok(!JSON.stringify(r).includes("evil") && !JSON.stringify(r).includes("남의채널"), "업로드 기록의 주소·채널은 읽지 않는다");
  assert.equal(shortsUrl(VID), `https://www.youtube.com/shorts/${VID}`, "주소는 영상 번호로 다시 만든다");
  // 없음·남의 것·지운 것은 같은 문구
  for (const data of [null, {}, { youtube: "x" }, project({ youtube: [] }), project({ youtube: [up({ videoId: VID2 })] })]) {
    assert.deepEqual(pickProjectVideo(ITEM, data, VID), { error: INBOX_NOT_FOUND });
  }
  // 상세페이지에서 넘어온 상품이 아님
  for (const product of [undefined, null, { from: "다른 프로그램", id: PROD }, { from: DETAIL_PAGE_FROM, id: "abc_DEF-123" }, { from: DETAIL_PAGE_FROM }]) {
    assert.deepEqual(pickProjectVideo(ITEM, project({ product }), VID), { error: INBOX_NOT_DETAIL }, JSON.stringify(product));
  }
});

test("공개 범위 — 공개·일부 공개 허용, 예약 공개 비공개 허용, 예약 없는 비공개·그 밖 거절. 100자 넘는 제목은 자르지 않고 거절", () => {
  const pick = (u) => pickProjectVideo(ITEM, project({ youtube: [up(u)] }), VID);
  assert.ok("raw" in pick({ privacy: "unlisted" }));
  const sched = pick({ privacy: "private", publishAt: "2026-12-01T09:00:00+09:00" });
  assert.ok("raw" in sched);
  assert.equal(sched.input.publishAt, "2026-12-01T00:00:00.000Z");
  assert.match(pick({ privacy: "private" }).error, /비공개 영상은/);
  assert.match(pick({ privacy: "private", publishAt: "" }).error, /비공개 영상은/);
  assert.match(pick({ privacy: "secret" }).error, /공개 범위/);
  assert.match(pick({ uploadedAt: "어제" }).error, /시각/);
  assert.ok("raw" in pick({ title: "가".repeat(100) }), "딱 100자는 받는다");
  assert.deepEqual(pick({ title: "가".repeat(101) }), { error: INBOX_TITLE_TOO_LONG });
  assert.ok("raw" in pick({ title: "🎬".repeat(100) }), "이모지는 한 글자로 센다");
});

test("붙이기 순서 — 재조회한 값으로 attachVideo, 중복은 기존 값 유지(1행)", async () => {
  const rows = new Map();
  const store = {
    async ownProductLabel(u, p) { return u === ME && p === PROD ? "텀블러" : null; },
    async insert(u, v) { const k = `${u}|${v.productId}|${v.videoId}`; if (rows.has(k)) return "duplicate"; rows.set(k, v); return "inserted"; },
  };
  const r = pickProjectVideo(ITEM, project(), VID);
  const first = await attachVideo(store, ME, r.raw);
  assert.deepEqual(first, { ok: true, duplicate: false, error: "", productLabel: "텀블러" });
  const changed = pickProjectVideo(ITEM, project({ youtube: [up({ title: "바뀐 제목" })] }), VID);
  const again = await Promise.all([attachVideo(store, ME, changed.raw), attachVideo(store, ME, changed.raw)]);
  assert.ok(again.every((a) => a.ok && a.duplicate), "다시·연타는 「이미 붙어 있습니다」");
  assert.equal(rows.size, 1);
  assert.equal([...rows.values()][0].title, "텀블러 홍보 쇼츠", "기존 값은 갱신하지 않는다");
  assert.equal((await attachVideo(store, "22222222-2222-4222-8222-222222222222", r.raw)).ok, false, "남의 상품이면 저장 0");
  assert.equal(rows.size, 1);
});

test("상품 화면 표시 — 예약 전에는 링크를 숨기고 한국 시각, 지나면 확인 안내", () => {
  const now = Date.parse("2026-11-22T00:00:00Z");
  assert.deepEqual(videoDisplay({ video_id: VID, privacy: "public", publish_at: null }, now), { url: shortsUrl(VID), note: "공개" });
  assert.deepEqual(videoDisplay({ video_id: VID, privacy: "unlisted", publish_at: null }, now), { url: shortsUrl(VID), note: "일부 공개" });
  assert.deepEqual(videoDisplay({ video_id: VID, privacy: "private", publish_at: "2026-12-01T00:30:00Z" }, now), { url: null, note: "12월 1일 9시 30분 공개 예정(KST)" });
  assert.deepEqual(videoDisplay({ video_id: VID, privacy: "private", publish_at: "2026-11-21T00:00:00Z" }, now), { url: shortsUrl(VID), note: "예약 시각 지남 — 유튜브에서 확인" });
  assert.deepEqual(videoDisplay({ video_id: VID, privacy: "private", publish_at: null }, now), { url: null, note: "공개 범위 확인 필요" });
  assert.equal(videoDisplay({ video_id: "bad", privacy: "public", publish_at: null }, now).url, null);
  assert.equal(kstLabel("2026-12-31T15:00:00Z"), "1월 1일 0시");
  assert.equal(kstLabel("내일"), "");
});

test("화면·서버 동작 소스 — GET 화면은 저장 0, POST는 권한 → 주소 검사 → 회원 세션 재조회 → 저장, 관리자 키 0, 문구 2줄", async () => {
  const read = (rel) => readFile(new URL(`../${rel}`, import.meta.url), "utf8");
  const page = await read("app/(dashboard)/products/video-inbox/page.tsx");
  assert.match(page, /export const dynamic = "force-dynamic";/);
  assert.match(page, /export const fetchCache = "force-no-store";/);
  assert.match(page, /requireProgramAccess\(\)/);
  assert.ok(!/saveProductVideo|attachProductVideoAction|\.insert\(|\.upsert\(/.test(page), "확인 화면은 저장하지 않는다");
  assert.match(page, /INBOX_CONFIRM_NOTE/);
  const act = await read("lib/actions/productVideos.ts");
  assert.match(act, /^"use server";/);
  const order = ["requireProgramAccess()", "checkInboxQuery(", "createClient()", "readProjectVideo(", "saveProductVideo("].map((s) => act.indexOf(s));
  assert.ok(order.every((n, i) => n > 0 && (i === 0 || n > order[i - 1])), `순서 ${order}`);
  assert.match(act, /saveProductVideo\(supabase, user\.id, found\.raw\)/, "저장 값은 재조회한 행에서만");
  assert.match(act, /export async function attachProductVideoAction\(item: string, video: string\)/, "화면이 넘기는 값은 두 개뿐");
  for (const src of [page, act, await read("lib/productVideoStore.ts"), await read("components/products/ProductVideos.tsx")]) {
    assert.ok(!/createAdminClient|createServiceClient|SERVICE_ROLE|SECRET_KEY|googleapis|youtube\/v3/.test(src), "관리자 키·유튜브 호출 없음");
  }
  const store = await read("lib/productVideoStore.ts");
  assert.match(store, /from\("shorts_onestop_items"\)\.select\("data"\)\.eq\("id", itemId\)\.eq\("user_id", userId\)\.eq\("kind", "project"\)/);
  const list = await read("components/products/ProductVideos.tsx");
  assert.match(list, /PRODUCT_VIDEOS_NOTE/);
  assert.match(list, /rel="noopener noreferrer"/);
  assert.match(INBOX_CONFIRM_NOTE, /유튜브의 현재 공개 상태는 확인하지 않았습니다/);
  assert.match(PRODUCT_VIDEOS_NOTE, /여기 기록은 바뀌지 않습니다/);
  // 출처 문자열이 보내는 쪽 넘기기(shortsLink.ts)와 같다
  assert.match(await read("lib/shortsLink.ts"), new RegExp(`const FROM = "${DETAIL_PAGE_FROM}"`));
});
