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
function streamOf(bytes, { hang = false, cancelHangs = false } = {}) {
  const st = { pulled: 0, cancelled: false };
  const cancel = async () => { st.cancelled = true; if (cancelHangs) return new Promise(() => {}); };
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
        cancel,
        releaseLock() {},
      };
    },
    cancel,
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
    if (mode.ignoreSignalAt === n) return new Promise(() => {}); // 신호를 무시하고 영원히 안 끝남
    const m = /^bytes=(\d+)-(\d+)$/.exec(init.headers.Range);
    const [s, e0] = [Number(m[1]), Number(m[2])];
    const e = Math.min(e0, file.length - 1);
    const etag = mode.etag !== undefined ? mode.etag : mode.noEtag ? null : mode.weakEtag ? 'W/"v1"' : mode.etagChangeAt === n ? '"v2"' : '"v1"';
    const crOverride = mode.crFn?.(n, s, e, file.length) ?? (mode.cr && mode.cr[n]);
    const headers = new Map([["content-range", crOverride ?? (mode.badStartAt === n ? `bytes ${s + 1}-${e}/${file.length}` : `bytes ${s}-${e}/${file.length}`)]]);
    if (etag) headers.set("etag", etag);
    const h = { get: (k) => headers.get(k.toLowerCase()) ?? null };
    let payload = file.slice(s, e + 1);
    let status = 206;
    if (mode.status200At === n) { status = 200; payload = file; headers.delete("content-range"); }
    if (mode.overflowAt === n) payload = cat(payload, zeros(3 * CHUNK));
    if (mode.plusOneAt === n) payload = cat(payload, zeros(1));
    const { body, st } = streamOf(payload, { hang: mode.bodyHangAt === n, cancelHangs: !!mode.cancelHangs });
    streams.push(st);
    const res = { status, headers: h, body, redirected: mode.redirectAt === n, url: mode.redirectAt === n ? "https://evil.example/x" : url };
    // 신호를 무시하고 늦게 응답·거부
    if (mode.lateResolveAt?.[0] === n) return new Promise((r) => setTimeout(() => r(res), mode.lateResolveAt[1]));
    if (mode.lateRejectAt?.[0] === n) return new Promise((_, rej) => setTimeout(() => rej(new TypeError("late")), mode.lateRejectAt[1]));
    return res;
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

// ---------- 보완 반례(Master msg_4515007f4614) ----------
test("본문 전 판정: 전체 크기 5·0·안전정수 초과, 끝이 요청/EOF와 안 맞는 bytes 0-9/100 → 0바이트 읽고 취소, unknown(range)", async () => {
  for (const cr of ["bytes 0-9/5", "bytes 0-0/0", `bytes 0-9/${2 ** 53 + 10}`, "bytes 0-9/100"]) {
    const f = fakeFetch(mp4(), { cr: { 1: cr } });
    const out = await A.checkStoredReel(deps(f));
    assert.equal(out.result.kind, "unknown", cr);
    assert.equal(out.result.reason, "range", cr);
    assert.equal(f.streams[0].pulled, 0, `${cr}: 본문을 읽지 않음`);
    assert.equal(f.streams[0].cancelled, true, cr);
  }
});

test("본문 전 판정: 2번째 응답의 전체 크기가 첫 응답과 다르면 0바이트 읽고 취소, unknown(range total_changed)", async () => {
  const file = mp4(3 * MiB);
  const f = fakeFetch(file, { crFn: (n, s, e, t) => (n === 2 ? `bytes ${s}-${e}/${t + 1}` : undefined) });
  const out = await A.checkStoredReel(deps(f));
  assert.deepEqual([out.result.kind, out.result.detail], ["unknown", "total_changed"]);
  assert.equal(f.calls.length, 2);
  assert.equal(f.streams[1].pulled, 0);
  assert.equal(f.streams[1].cancelled, true);
});

/** 걸린 시간을 재며 실행(마감 뒤에도 결과가 없으면 실패로 끝나게 1초 상한) */
async function timed(f, over) {
  const t0 = Date.now();
  const out = await Promise.race([A.checkStoredReel(deps(f, over)), new Promise((r) => setTimeout(() => r("NO_RESULT"), 1000))]);
  return { out, ms: Date.now() - t0 };
}

test("마감: fetch가 시간 초과 신호를 무시해도 마감(20ms)에 timeout으로 반환", async () => {
  const f = fakeFetch(mp4(), { ignoreSignalAt: 1 });
  const { out, ms } = await timed(f, { timeoutMs: 20 });
  assert.notEqual(out, "NO_RESULT");
  assert.equal(out.issue, "timeout");
  assert.deepEqual([out.result.kind, out.result.reason], ["unknown", "transport"]);
  assert.ok(ms < 300, String(ms));
});

test("마감: 취소(cancel)가 끝나지 않아도 기다리지 않음 — 200 응답·범위 오류·본문 초과·본문 멈춤 모두 바로 반환", async () => {
  const cases = [
    [{ status200At: 1, cancelHangs: true }, "not_partial"],
    [{ badStartAt: 1, cancelHangs: true }, "range_mismatch"],
    [{ overflowAt: 1, cancelHangs: true }, "length_mismatch"],
    [{ redirectAt: 1, cancelHangs: true }, null],
    [{ bodyHangAt: 1, cancelHangs: true }, null],
  ];
  for (const [mode, detail] of cases) {
    const f = fakeFetch(mp4(), mode);
    const { out, ms } = await timed(f, { timeoutMs: 20 });
    assert.notEqual(out, "NO_RESULT", JSON.stringify(mode));
    assert.notEqual(out.result?.kind, "pass", JSON.stringify(mode));
    if (detail) assert.equal(out.result.detail, detail, JSON.stringify(mode));
    assert.ok(ms < 300, `${JSON.stringify(mode)} ${ms}ms`);
  }
});

test("마감 뒤 늦게 온 응답은 본문을 취소하고, 늦게 온 거부는 처리되지 않은 거부로 남지 않음", async () => {
  const unhandled = [];
  const onUnhandled = (e) => unhandled.push(e);
  process.on("unhandledRejection", onUnhandled);
  try {
    const late = fakeFetch(mp4(), { lateResolveAt: [1, 60] });
    const r1 = await timed(late, { timeoutMs: 20 });
    assert.equal(r1.out.issue, "timeout");
    const rej = fakeFetch(mp4(), { lateRejectAt: [1, 60] });
    const r2 = await timed(rej, { timeoutMs: 20 });
    assert.equal(r2.out.issue, "timeout");
    await new Promise((r) => setTimeout(r, 120));
    assert.equal(late.streams[0].cancelled, true, "늦게 온 응답 본문 취소");
    assert.equal(late.streams[0].pulled, 0);
    assert.equal(unhandled.length, 0, String(unhandled[0]));
  } finally {
    process.off("unhandledRejection", onUnhandled);
  }
});

test("ETag: RFC 강한 검증값 형식만 같은 버전 근거 — 정상 형식은 2요청 pass, 이상한 형식은 2번째 요청 없이 version_unverified", async () => {
  for (const ok of ['"abc"', '"5f3b-1a2"', '""', '"a!#~"']) {
    const f = fakeFetch(mp4(3 * MiB), { etag: ok });
    const out = await A.checkStoredReel(deps(f));
    assert.equal(out.result.kind, "pass", `${ok} ${JSON.stringify(out)}`);
    assert.equal(f.calls.length, 2);
  }
  for (const bad of ["abc", '"a"b"', '"a b"', 'W/"x"', 'w/"x"', ' "x"', '"x" ', '"x', "*", '"a\\"b"']) {
    const f = fakeFetch(mp4(3 * MiB), { etag: bad });
    const out = await A.checkStoredReel(deps(f));
    assert.equal(out.issue, "version_unverified", bad);
    assert.equal(f.calls.length, 1, bad);
  }
});

// ---------- 예상 길이 +1 즉시 취소(CX-QA-01 msg_bfa189298942·msg_90e4a707beba, Master msg_96c2695272b4) ----------
/** 조각 길이(chunks)와 끝 동작(tail: eof|hang)을 정한 206 응답 하나. reads = read() 호출 수 */
function chunkFetch(chunks, tail) {
  const st = { reads: 0, cancelled: false };
  const fn = async (url, init) => {
    const m = /^bytes=(\d+)-(\d+)$/.exec(init.headers.Range);
    const [s, e] = [Number(m[1]), Number(m[2])];
    let i = 0;
    const reader = {
      async read() {
        st.reads++;
        if (st.cancelled) return { done: true };
        if (i < chunks.length) return { done: false, value: new Uint8Array(chunks[i++]) };
        if (tail === "hang") return new Promise(() => {});
        return { done: true };
      },
      async cancel() { st.cancelled = true; },
      releaseLock() {},
    };
    const headers = new Map([["content-range", `bytes ${s}-${e}/100000`], ["etag", '"v1"']]);
    return { status: 206, headers: { get: (k) => headers.get(k.toLowerCase()) ?? null }, body: { getReader: () => reader, cancel: reader.cancel }, redirected: false, url };
  };
  return { fn, st };
}
const readOnce = async (f, timeoutMs = 50) => {
  const made = await A.makeReelRangeReader({ userId: USER, path: PATH, signUrl: async () => SIGNED, storageOrigin: ORIGIN, fetch: f.fn, timeoutMs });
  assert.equal(made.ok, true);
  const t0 = Date.now();
  let res = null;
  let err = null;
  try { res = await made.read(0, 639); } catch (e) { err = e; }
  return { res, err, issue: made.issue(), ms: Date.now() - t0 };
};

test("+1: 640+1 두 조각이면 두 번째 조각에서 즉시 취소·overflow, 추가 read 0 — 뒤가 EOF든 미응답이든 같은 결과", async () => {
  for (const tail of ["eof", "hang"]) {
    const f = chunkFetch([640, 1], tail);
    const r = await readOnce(f);
    assert.equal(r.err, null, `${tail}: ${r.err}`);
    assert.equal(r.issue, "overflow", tail);
    assert.equal(r.res.body.length, 641, tail);
    assert.equal(f.st.reads, 2, `${tail}: 세 번째 read 없음`);
    assert.equal(f.st.cancelled, true, tail);
    assert.ok(r.ms < 40, `${tail}: 마감 전에 반환(${r.ms}ms)`);
  }
});

test("+1: 641 한 조각이면 즉시 취소·overflow, read 1번", async () => {
  for (const tail of ["eof", "hang"]) {
    const f = chunkFetch([641], tail);
    const r = await readOnce(f);
    assert.deepEqual([r.issue, r.res.body.length, f.st.reads, f.st.cancelled], ["overflow", 641, 1, true], tail);
  }
});

test("+1: 정확히 예상 길이(640)는 EOF를 확인한 뒤 정상 — overflow·취소 없음", async () => {
  for (const chunks of [[640], [320, 320], [639, 1]]) {
    const f = chunkFetch(chunks, "eof");
    const r = await readOnce(f);
    assert.equal(r.err, null);
    assert.equal(r.issue, null, JSON.stringify(chunks));
    assert.equal(r.res.body.length, 640);
    assert.equal(f.st.cancelled, false);
    assert.equal(f.st.reads, chunks.length + 1, "마지막 read가 EOF 확인");
  }
});

test("+1: 정확히 예상 길이인데 EOF 없이 멈추면 마감 timeout(정상으로 보지 않음)", async () => {
  const f = chunkFetch([640], "hang");
  const r = await readOnce(f, 30);
  assert.equal(r.issue, "timeout");
  assert.ok(r.err);
});

test("+1: checkStoredReel 경로에서도 640+1 → unknown(range length_mismatch)·issue overflow", async () => {
  // 실제 MP4 앞 640바이트 + 1바이트를 보내는 가짜(요청 범위를 640바이트로 맞추기 위해 파일 전체를 640으로)
  const file = mp4().slice(0, 640);
  const st = { cancelled: false, reads: 0 };
  const fn = async (url, init) => {
    const m = /^bytes=(\d+)-(\d+)$/.exec(init.headers.Range);
    const s = Number(m[1]);
    const e = Math.min(Number(m[2]), file.length - 1);
    const parts = [file.slice(s, e + 1), new Uint8Array(1)];
    let i = 0;
    const reader = { async read() { st.reads++; return i < parts.length ? { done: false, value: parts[i++] } : new Promise(() => {}); }, async cancel() { st.cancelled = true; }, releaseLock() {} };
    const headers = new Map([["content-range", `bytes ${s}-${e}/${file.length}`], ["etag", '"v1"']]);
    return { status: 206, headers: { get: (k) => headers.get(k.toLowerCase()) ?? null }, body: { getReader: () => reader, cancel: reader.cancel }, redirected: false, url };
  };
  const out = await A.checkStoredReel(deps({ fn }, { fetch: fn, timeoutMs: 50 }));
  assert.equal(out.issue, "overflow");
  assert.deepEqual([out.result.kind, out.result.detail], ["unknown", "length_mismatch"]);
  assert.equal(st.reads, 2);
  assert.equal(st.cancelled, true);
});

test("+1: 두 번째 요청(정상 6MiB 본문)에 정확히 1바이트가 더 붙으면 즉시 취소·overflow, PASS 아님(CX-QA-01 msg_5b8027869ec2)", async () => {
  const f = fakeFetch(mp4(7 * MiB));
  const ok = await A.checkStoredReel(deps(f));
  assert.equal(ok.result.kind, "pass", "덧붙임 없으면 정상");
  const g = fakeFetch(mp4(7 * MiB), { plusOneAt: 2 });
  const out = await A.checkStoredReel(deps(g));
  assert.equal(out.issue, "overflow");
  assert.deepEqual([out.result.kind, out.result.detail], ["unknown", "length_mismatch"]);
  assert.equal(g.streams[1].cancelled, true);
});

// ---------- 바깥 마감 신호 전파(Master msg_1969399eef86, CX-QA-01 msg_9c980283be09) ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test("신호: 이미 끊긴 신호면 서명·fetch 0, issue timeout", async () => {
  const f = fakeFetch(mp4());
  let signed = 0;
  const ac = new AbortController();
  ac.abort();
  const out = await A.checkStoredReel(deps(f, { signal: ac.signal, signUrl: async () => { signed++; return SIGNED; } }));
  assert.deepEqual([out.result, out.issue], [null, "timeout"]);
  assert.equal(signed, 0);
  assert.equal(f.calls.length, 0);
});

test("신호: 서명이 안 오면 마감에 timeout으로 반환, Range 0 — 늦게 온 서명·거부도 Range 0", async () => {
  for (const late of [null, "resolve", "reject"]) {
    const f = fakeFetch(mp4());
    const ac = new AbortController();
    let settle;
    const signUrl = () => new Promise((res, rej) => { settle = late === "reject" ? () => rej(new Error("late")) : () => res(SIGNED); });
    setTimeout(() => ac.abort(), 20);
    const t0 = Date.now();
    const out = await A.checkStoredReel(deps(f, { signal: ac.signal, signUrl, timeoutMs: 5000 }));
    assert.deepEqual([out.result, out.issue], [null, "timeout"], String(late));
    assert.ok(Date.now() - t0 < 300);
    if (late) settle();
    await sleep(30);
    assert.equal(f.calls.length, 0, `${late}: 늦은 서명 뒤 Range 0`);
  }
});

test("신호: 첫 Range가 진행 중(신호 무시)일 때 마감 → 바로 timeout, 늦게 풀린 첫 응답은 본문 취소, 2번째 Range 0", async () => {
  const f = fakeFetch(mp4(3 * MiB), { lateResolveAt: [1, 60] });
  const ac = new AbortController();
  setTimeout(() => ac.abort(), 20);
  const t0 = Date.now();
  const out = await A.checkStoredReel(deps(f, { signal: ac.signal, timeoutMs: 5000 }));
  assert.equal(out.issue, "timeout");
  assert.notEqual(out.result.kind, "pass");
  assert.ok(Date.now() - t0 < 300);
  await sleep(80);
  assert.equal(f.calls.length, 1, "2번째 Range 0");
  assert.equal(f.streams[0].cancelled, true, "늦은 첫 응답 본문 취소");
});

test("신호: 첫 Range 본문을 읽는 중 마감 → 읽기 취소, 2번째 Range 0", async () => {
  const f = fakeFetch(mp4(3 * MiB), { bodyHangAt: 1 });
  const ac = new AbortController();
  setTimeout(() => ac.abort(), 20);
  const t0 = Date.now();
  const out = await A.checkStoredReel(deps(f, { signal: ac.signal, timeoutMs: 5000 }));
  assert.ok(Date.now() - t0 < 300, "요청 시간(5초)이 아니라 바깥 마감에 반환");
  assert.equal(out.issue, "timeout");
  assert.equal(f.calls.length, 1);
  assert.equal(f.streams[0].cancelled, true);
});

test("신호: 첫 Range가 끝난 뒤 마감되면 2번째 Range를 보내지 않음", async () => {
  const ac = new AbortController();
  const base = fakeFetch(mp4(3 * MiB));
  const fn = async (url, init) => { const r = await base.fn(url, init); ac.abort(); return r; }; // 첫 응답 직후 마감
  const out = await A.checkStoredReel(deps({ fn }, { fetch: fn, signal: ac.signal, timeoutMs: 5000 }));
  assert.equal(out.issue, "timeout");
  assert.notEqual(out.result.kind, "pass");
  assert.equal(base.calls.length, 1);
});

test("신호: 마감 전에 끝나면 기존과 같은 결과(pass·2요청)", async () => {
  const f = fakeFetch(mp4(3 * MiB));
  const ac = new AbortController();
  const out = await A.checkStoredReel(deps(f, { signal: ac.signal }));
  assert.deepEqual([out.result.kind, out.issue, f.calls.length], ["pass", null, 2]);
});
