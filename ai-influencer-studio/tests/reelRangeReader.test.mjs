// 릴스 저장소 Range 읽기 어댑터 — 미연결·모의 fetch 시험(2026-11-24, CC-SNS-01, Master msg_d194df2f12cb).
// 실제 HTTP·저장소·업로드·DB 0. fetch·서명 주소는 모두 시험 안의 가짜다.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".")) return n(s + ".ts", c); throw e; }
}`));
const A = await import("../src/lib/shorts/reelRangeReader.ts").catch((e) => ({ __err: e }));
if (A.__err) throw A.__err;

// ---------- 합성 MP4 ----------
const enc = new TextEncoder();
const cat = (...parts) => { const n = parts.reduce((a, p) => a + p.length, 0); const o = new Uint8Array(n); let i = 0; for (const p of parts) { o.set(p, i); i += p.length; } return o; };
const u32 = (v) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v); return b; };
const box = (type, ...kids) => { const body = cat(...kids); return cat(u32(8 + body.length), enc.encode(type), body); };
const zeros = (n) => new Uint8Array(n);
const mvhd = box("mvhd", new Uint8Array([0, 0, 0, 0]), zeros(8), u32(1000), u32(12000), zeros(80));
const hdlr = (kind) => box("hdlr", zeros(4), zeros(4), enc.encode(kind), zeros(12), new Uint8Array([0]));
const trak = (kind, entry) => box("trak", box("tkhd", zeros(84)), box("mdia", box("mdhd", zeros(24)), hdlr(kind), box("minf", box("stbl", box("stsd", zeros(4), u32(1), box(entry, zeros(28)))))));
const ftyp = box("ftyp", enc.encode("isom"), zeros(4), enc.encode("isommp41"));
const MiB = 1024 * 1024;
const mp4 = (moovPad = 0) => cat(ftyp, box("moov", mvhd, trak("vide", "avc1"), trak("soun", "mp4a"), ...(moovPad ? [box("udta", zeros(moovPad))] : [])), u32(8 + 4096), enc.encode("mdat"), zeros(4096));

// ---------- 가짜 저장소 ----------
const USER = "11111111-2222-3333-4444-555555555555";
const PATH = `${USER}/influencer-insta/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee/reel.mp4`;
const ORIGIN = "https://proj.supabase.co";
const SIGNED = `${ORIGIN}/storage/v1/object/sign/insta-post-images/${PATH}?token=abc`;
const CHUNK = 64 * 1024;

/** 조각으로 흘려보내는 본문. pulled = 실제로 내보낸 바이트, cancelled = 취소됨 */
function streamOf(bytes, { hang = false } = {}) {
  const st = { pulled: 0, cancelled: false };
  let i = 0;
  const body = {
    getReader() {
      return {
        async read() {
          if (st.cancelled) return { done: true };
          if (hang) return new Promise(() => {}); // 영원히 안 끝남(시간 초과 시험)
          if (i >= bytes.length) return { done: true };
          const part = bytes.slice(i, i + CHUNK);
          i += part.length;
          st.pulled += part.length;
          return { done: false, value: part };
        },
        async cancel() { st.cancelled = true; },
        releaseLock() {},
      };
    },
    async cancel() { st.cancelled = true; },
  };
  return { body, st };
}

/** 가짜 fetch. mode로 비정상 응답을 흉내 낸다. calls에 요청을, streams에 본문 상태를 남긴다 */
function fakeFetch(file, mode = {}) {
  const calls = [];
  const streams = [];
  const fn = async (url, init) => {
    calls.push({ url, init });
    const n = calls.length;
    if (mode.rejectAt === n) throw new TypeError("fetch failed");
    if (mode.hangAt === n) {
      return new Promise((_, rej) => init.signal.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError"))));
    }
    const m = /^bytes=(\d+)-(\d+)$/.exec(init.headers.Range);
    const [s, e0] = [Number(m[1]), Number(m[2])];
    const e = Math.min(e0, file.length - 1);
    const etag = mode.noEtag ? null : mode.weakEtag ? 'W/"v1"' : mode.etagChangeAt === n ? '"v2"' : '"v1"';
    const headers = new Map([["content-range", mode.badStartAt === n ? `bytes ${s + 1}-${e}/${file.length}` : `bytes ${s}-${e}/${file.length}`]]);
    if (etag) headers.set("etag", etag);
    const h = { get: (k) => headers.get(k.toLowerCase()) ?? null };
    let payload = file.slice(s, e + 1);
    let status = 206;
    if (mode.status200At === n) { status = 200; payload = file; headers.delete("content-range"); }
    if (mode.overflowAt === n) payload = cat(payload, zeros(3 * CHUNK));
    const { body, st } = streamOf(payload, { hang: mode.bodyHangAt === n });
    streams.push(st);
    return { status, headers: h, body, redirected: mode.redirectAt === n, url: mode.redirectAt === n ? "https://evil.example/x" : url };
  };
  return { fn, calls, streams };
}

const deps = (f, over = {}) => ({ userId: USER, path: PATH, signUrl: async () => SIGNED, storageOrigin: ORIGIN, fetch: f.fn, timeoutMs: 200, ...over });

// ---------- 경로·주소 ----------
test("경로: validReelPath를 통과하지 못하면 서명 주소도 fetch도 만들지 않음", async () => {
  let signed = 0;
  const f = fakeFetch(mp4());
  for (const bad of ["x/influencer-insta/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee/reel.mp4", `${USER}/../other/reel.mp4`, "https://evil.example/reel.mp4", 42, null]) {
    const out = await A.checkStoredReel(deps(f, { path: bad, signUrl: async () => { signed++; return SIGNED; } }));
    assert.deepEqual([out.result, out.issue], [null, "bad_path"], String(bad));
  }
  assert.equal(signed, 0);
  assert.equal(f.calls.length, 0);
});

test("주소: 앱이 만든 서명 주소가 다른 출처·다른 버킷·다른 경로·http·계정 정보·토큰 없음·서명 실패면 fetch 0", async () => {
  const f = fakeFetch(mp4());
  const bads = [
    `https://evil.example/storage/v1/object/sign/insta-post-images/${PATH}?token=abc`,
    `${ORIGIN}/storage/v1/object/sign/other-bucket/${PATH}?token=abc`,
    `${ORIGIN}/storage/v1/object/sign/insta-post-images/${USER}/influencer-insta/ffffffff-bbbb-cccc-dddd-eeeeeeeeeeee/reel.mp4?token=abc`,
    `http://proj.supabase.co/storage/v1/object/sign/insta-post-images/${PATH}?token=abc`,
    `https://u:p@proj.supabase.co/storage/v1/object/sign/insta-post-images/${PATH}?token=abc`,
    `${ORIGIN}/storage/v1/object/sign/insta-post-images/${PATH}`,
    `${ORIGIN}/storage/v1/object/public/insta-post-images/${PATH}?token=abc`,
    "not a url",
    null,
  ];
  for (const u of bads) {
    const out = await A.checkStoredReel(deps(f, { signUrl: async () => u }));
    assert.deepEqual([out.result, out.issue], [null, "bad_signed_url"], String(u));
  }
  assert.equal(f.calls.length, 0);
});

test("버킷: REEL_BUCKET은 기존 INSTA_BUCKET 값과 같다(서버 전용 파일이라 원문 대조)", () => {
  const src = readFileSync(new URL("../src/lib/instagram/posting.ts", import.meta.url), "utf8");
  assert.match(src, /export const INSTA_BUCKET = "insta-post-images";/);
  assert.equal(A.REEL_BUCKET, "insta-post-images");
});

// ---------- 정상 ----------
test("정상: Range 헤더·리다이렉트 거부·no-store로 1번 요청, pass", async () => {
  const f = fakeFetch(mp4());
  const out = await A.checkStoredReel(deps(f));
  assert.equal(out.result.kind, "pass", JSON.stringify(out));
  assert.equal(out.issue, null);
  assert.equal(f.calls.length, 1);
  const { url, init } = f.calls[0];
  assert.equal(url, SIGNED);
  assert.equal(init.headers.Range, `bytes=0-${2 * MiB - 1}`);
  assert.equal(init.redirect, "error");
  assert.equal(init.cache, "no-store");
  assert.equal(init.method, "GET");
  assert.ok(init.signal, "시간 초과 신호");
});

test("정상: moov 3MiB → 같은 ETag로 2번 요청 pass, 합계 8MiB 이하", async () => {
  const f = fakeFetch(mp4(3 * MiB));
  const out = await A.checkStoredReel(deps(f));
  assert.equal(out.result.kind, "pass", JSON.stringify(out));
  assert.equal(f.calls.length, 2);
  assert.equal(f.calls[1].init.headers.Range.startsWith(`bytes=${2 * MiB}-`), true);
  assert.ok(out.result.bytesRead <= 8 * MiB);
});

// ---------- 본문 읽기 전 취소 ----------
test("200 전체 응답 → 본문을 한 바이트도 읽지 않고 취소, unknown(range not_partial)", async () => {
  const f = fakeFetch(mp4(), { status200At: 1 });
  const out = await A.checkStoredReel(deps(f));
  assert.deepEqual([out.result.kind, out.result.reason, out.result.detail], ["unknown", "range", "not_partial"]);
  assert.equal(f.streams[0].pulled, 0);
  assert.equal(f.streams[0].cancelled, true);
});

test("Content-Range 시작이 요청과 다름 → 본문 읽기 전 취소, unknown(range range_mismatch)", async () => {
  const f = fakeFetch(mp4(), { badStartAt: 1 });
  const out = await A.checkStoredReel(deps(f));
  assert.deepEqual([out.result.kind, out.result.detail], ["unknown", "range_mismatch"]);
  assert.equal(f.streams[0].pulled, 0);
  assert.equal(f.streams[0].cancelled, true);
});

test("리다이렉트된 응답 → 본문 읽기 전 취소, issue redirect, PASS 아님", async () => {
  const f = fakeFetch(mp4(), { redirectAt: 1 });
  const out = await A.checkStoredReel(deps(f));
  assert.equal(out.issue, "redirect");
  assert.notEqual(out.result.kind, "pass");
  assert.equal(f.streams[0].pulled, 0);
  assert.equal(f.streams[0].cancelled, true);
});

// ---------- 스트림 초과·시간 초과·운송 ----------
test("본문이 Content-Range보다 길게 옴 → 예상 길이+1에서 멈추고 취소, issue overflow, unknown(range length_mismatch)", async () => {
  const f = fakeFetch(mp4(), { overflowAt: 1 });
  const out = await A.checkStoredReel(deps(f));
  assert.equal(out.issue, "overflow");
  assert.deepEqual([out.result.kind, out.result.detail], ["unknown", "length_mismatch"]);
  assert.equal(f.streams[0].cancelled, true);
  assert.ok(f.streams[0].pulled <= mp4().length + CHUNK, String(f.streams[0].pulled));
});

test("응답이 안 옴·본문이 멈춤 → 시간 초과(issue timeout), unknown(transport), 오래 걸리지 않음", async () => {
  for (const mode of [{ hangAt: 1 }, { bodyHangAt: 1 }]) {
    const f = fakeFetch(mp4(), mode);
    const t0 = Date.now();
    const out = await A.checkStoredReel(deps(f, { timeoutMs: 50 }));
    assert.equal(out.issue, "timeout", JSON.stringify(mode));
    assert.deepEqual([out.result.kind, out.result.reason], ["unknown", "transport"]);
    assert.ok(Date.now() - t0 < 2000);
  }
});

test("fetch가 던짐(리다이렉트 거부 포함) → unknown(transport)", async () => {
  const f = fakeFetch(mp4(), { rejectAt: 1 });
  const out = await A.checkStoredReel(deps(f));
  assert.deepEqual([out.result.kind, out.result.reason], ["unknown", "transport"]);
});

// ---------- 같은 객체 버전 ----------
test("버전: 2번째 응답의 ETag가 다르면 issue version_changed, PASS 아님", async () => {
  const f = fakeFetch(mp4(3 * MiB), { etagChangeAt: 2 });
  const out = await A.checkStoredReel(deps(f));
  assert.equal(out.issue, "version_changed");
  assert.notEqual(out.result.kind, "pass");
});

test("버전: 첫 응답에 강한 ETag가 없으면(없음·약한 ETag) 2번째 요청을 보내지 않고 issue version_unverified", async () => {
  for (const mode of [{ noEtag: true }, { weakEtag: true }]) {
    const f = fakeFetch(mp4(3 * MiB), mode);
    const out = await A.checkStoredReel(deps(f));
    assert.equal(out.issue, "version_unverified", JSON.stringify(mode));
    assert.notEqual(out.result.kind, "pass");
    assert.equal(f.calls.length, 1, "2번째 요청 없음");
  }
});

test("버전: 요청이 1번이면 ETag가 없어도 판정에 영향 없음", async () => {
  const f = fakeFetch(mp4(), { noEtag: true });
  const out = await A.checkStoredReel(deps(f));
  assert.deepEqual([out.result.kind, out.issue], ["pass", null]);
});

test("계약: 요청은 최대 2번·합계 8MiB, 시간 초과 기본값은 양수", async () => {
  for (const pad of [0, 3 * MiB, 7 * MiB, 9 * MiB]) {
    const f = fakeFetch(mp4(pad));
    await A.checkStoredReel(deps(f));
    assert.ok(f.calls.length <= 2);
    const sum = f.calls.reduce((a, c) => { const m = /^bytes=(\d+)-(\d+)$/.exec(c.init.headers.Range); return a + Number(m[2]) - Number(m[1]) + 1; }, 0);
    assert.ok(sum <= 8 * MiB, String(sum));
  }
  assert.ok(A.REEL_READ_TIMEOUT_MS > 0);
});
