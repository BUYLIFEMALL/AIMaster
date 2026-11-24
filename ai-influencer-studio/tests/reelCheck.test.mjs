// 릴스 영상 Range 읽기 검사 — 미연결·모의 전용 시험(2026-11-24, CC-SNS-01, Master msg_d45d70dd3914).
// 실제 HTTP·저장소·업로드·DB 0. 읽기 함수는 시험 안의 가짜(파일 바이트 배열에서 잘라 줌)만 쓴다.
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".")) return n(s + ".ts", c); throw e; }
}`));
const R = await import("../src/lib/shorts/reelCheck.ts").catch(() => ({}));

// ---------- 합성 MP4 ----------
const enc = new TextEncoder();
const cat = (...parts) => { const n = parts.reduce((a, p) => a + p.length, 0); const o = new Uint8Array(n); let i = 0; for (const p of parts) { o.set(p, i); i += p.length; } return o; };
const u32 = (v) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v); return b; };
const u64 = (v) => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, BigInt(v)); return b; };
const box = (type, ...kids) => { const body = cat(...kids); return cat(u32(8 + body.length), enc.encode(type), body); };
const zeros = (n) => new Uint8Array(n);
const mvhd = (ts, dur) => box("mvhd", new Uint8Array([0, 0, 0, 0]), zeros(8), u32(ts), u32(dur), zeros(80));
const hdlr = (kind) => box("hdlr", zeros(4), zeros(4), enc.encode(kind), zeros(12), new Uint8Array([0]));
const stsd = (entry) => box("stsd", zeros(4), u32(1), box(entry, zeros(28)));
const trak = (kind, entry) => box("trak", box("tkhd", zeros(84)), box("mdia", box("mdhd", zeros(24)), hdlr(kind), box("minf", box("stbl", stsd(entry)))));
const ftyp = box("ftyp", enc.encode("isom"), zeros(4), enc.encode("isommp41"));
const video = trak("vide", "avc1");
const MiB = 1024 * 1024;

/** 파일: [ftyp][moov(+채움)][사이 상자들][mdat 머리 + 내용] — 내용은 0으로 채운 실제 길이 */
function mp4({ audio = "mp4a", seconds = 12, moovPad = 0, between = [], mdatLen = 4096, noMdat = false, moovAfter = false } = {}) {
  const tr = [video];
  if (audio) tr.push(trak("soun", audio));
  const m = box("moov", mvhd(1000, seconds * 1000), ...tr, ...(moovPad ? [box("udta", zeros(moovPad))] : []));
  const mdat = cat(u32(8 + mdatLen), enc.encode("mdat"), zeros(mdatLen));
  if (moovAfter) return cat(ftyp, mdat, m);
  return noMdat ? cat(ftyp, m, ...between) : cat(ftyp, m, ...between, mdat);
}

/** 가짜 저장소 읽기 함수: 정상은 206 + Content-Range. mode로 비정상 응답을 흉내 낸다 */
function fakeReader(file, mode = {}) {
  const calls = [];
  const fn = async (start, endInclusive) => {
    calls.push([start, endInclusive]);
    if (mode.throwAt === calls.length) throw new Error("network down");
    const total = file.length;
    const end = Math.min(endInclusive, total - 1);
    if (mode.status200 === calls.length) return { status: 200, contentRange: null, body: file };
    let body = file.slice(start, end + 1);
    let cr = `bytes ${start}-${end}/${mode.totalLie === calls.length ? total + 1 : total}`;
    if (mode.badStart === calls.length) cr = `bytes ${start + 1}-${end}/${total}`;
    if (mode.noRange === calls.length) cr = null;
    if (mode.extraBody === calls.length) body = cat(body, zeros(10));
    if (mode.shortBody === calls.length) body = body.slice(0, body.length - 1);
    if (mode.overEnd === calls.length) cr = `bytes ${start}-${endInclusive + 100}/${total}`;
    if (mode.status416 === calls.length) return { status: 416, contentRange: `bytes */${total}`, body: new Uint8Array(0) };
    return { status: 206, contentRange: cr, body };
  };
  return { fn, calls };
}
const run = async (file, mode) => { const r = fakeReader(file, mode); const out = await R.checkReelObject(r.fn); return { out, calls: r.calls }; };
const readBytes = (calls) => calls.reduce((a, [s, e]) => a + (e - s + 1), 0);

// ---------- 정상 ----------
test("정상: 목차 앞·AAC·12초 → pass, 요청 1번(앞 2MiB 범위)", async () => {
  const { out, calls } = await run(mp4());
  assert.equal(out.kind, "pass", JSON.stringify(out));
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], [0, 2 * MiB - 1]);
  assert.equal(out.totalSize, mp4().length);
});

test("정상: 소리 없음(사진 쇼츠)도 pass(설계표 [미확인] 통과)", async () => {
  assert.equal((await run(mp4({ audio: null }))).out.kind, "pass");
});

test("정상: 큰 mdat(30MiB)여도 앞부분만 1번 읽고 pass", async () => {
  const { out, calls } = await run(mp4({ mdatLen: 30 * MiB }));
  assert.equal(out.kind, "pass");
  assert.equal(calls.length, 1);
  assert.ok(readBytes(calls) <= 2 * MiB);
});

test("추가 읽기: moov가 2MiB를 넘으면 2번째 요청 1번으로 끝까지 읽고 pass(합계 8MiB 이하)", async () => {
  const f = mp4({ moovPad: 3 * MiB });
  const { out, calls } = await run(f);
  assert.equal(out.kind, "pass", JSON.stringify(out));
  assert.equal(calls.length, 2);
  assert.equal(calls[1][0], 2 * MiB, "이어서 읽음");
  assert.ok(readBytes(calls) <= 8 * MiB);
});

// ---------- 형식 판정(불통·불명) ----------
test("형식: Opus → fail audio_not_allowed", async () => {
  const { out } = await run(mp4({ audio: "Opus" }));
  assert.deepEqual([out.kind, out.reason, out.detail], ["fail", "format", "audio_not_allowed"]);
});

test("형식: 목차 뒤(mdat가 앞) → 더 읽지 않고 unknown head_unknown", async () => {
  const { out, calls } = await run(mp4({ moovAfter: true, mdatLen: 3 * MiB }));
  assert.equal(out.kind, "unknown");
  assert.equal(out.reason, "format");
  assert.equal(calls.length, 1, "2MiB 안에 moov 머리가 없으면 추가 요청 없음");
});

test("형식: 파일에 mdat 없음 → fail not_fast_start(PASS 아님)", async () => {
  const { out } = await run(mp4({ noMdat: true }));
  assert.equal(out.kind, "fail");
  assert.equal(out.detail, "not_fast_start");
});

test("형식: moov 끝까지만 읽혀 mdat 머리를 못 봄(사이 free가 커서 머리가 8MiB 밖) → PASS 아님(unknown mdat_header_not_reached)", async () => {
  const f = mp4({ moovPad: 3 * MiB, between: [box("free", zeros(6 * MiB))] });
  const { out, calls } = await run(f);
  assert.notEqual(out.kind, "pass");
  assert.deepEqual([out.kind, out.detail], ["unknown", "mdat_header_not_reached"]);
  assert.ok(calls.length <= 2);
  assert.ok(readBytes(calls) <= 8 * MiB);
});

test("형식: moov 뒤 64비트 free 머리가 첫 읽기 끝에서 잘림 → 2번째에 이어 읽어 판정, 그래도 mdat 못 보면 PASS 아님", async () => {
  // free(64비트 머리)를 첫 2MiB 끝에 걸치게 둔다
  const head = cat(ftyp, box("moov", mvhd(1000, 12000), video, trak("soun", "mp4a")));
  const fill = 2 * MiB - head.length - 4; // 64비트 머리 16바이트 중 4바이트만 첫 범위 안
  const pre = box("skip", zeros(fill - 8));
  const big = cat(u32(1), enc.encode("free"), u64(16 + 7 * MiB), zeros(7 * MiB));
  const f = cat(head, pre, big, u32(8 + 100), enc.encode("mdat"), zeros(100));
  const { out, calls } = await run(f);
  assert.notEqual(out.kind, "pass", JSON.stringify(out));
  assert.deepEqual([out.kind, out.detail], ["unknown", "mdat_header_not_reached"]);
  assert.equal(calls.length, 2, "잘린 64비트 머리를 이어 읽음");
  assert.equal(calls[1][0], 2 * MiB);
});

test("형식: 길이 2초·16분 → fail duration_out_of_range, 길이 모름 → unknown duration_unknown", async () => {
  assert.equal((await run(mp4({ seconds: 2 }))).out.detail, "duration_out_of_range");
  assert.equal((await run(mp4({ seconds: 16 * 60 }))).out.detail, "duration_out_of_range");
  const noLen = cat(ftyp, box("moov", box("mvhd", new Uint8Array([0, 0, 0, 0]), zeros(8), u32(0), u32(5), zeros(80)), video), cat(u32(16), enc.encode("mdat"), zeros(8)));
  const r = (await run(noLen)).out;
  assert.deepEqual([r.kind, r.detail], ["unknown", "duration_unknown"]);
});

test("형식: moov가 8MiB를 넘어 두 요청으로 못 읽음 → 2번째 요청 없이 unknown head_too_large", async () => {
  const { out, calls } = await run(mp4({ moovPad: 9 * MiB }));
  assert.deepEqual([out.kind, out.detail], ["unknown", "head_too_large"]);
  assert.equal(calls.length, 1);
});

test("크기: 전체 300,000,000바이트 초과 → 더 읽지 않고 fail size_over", async () => {
  const small = mp4({ mdatLen: 3 * MiB }); // 첫 요청(2MiB)을 꽉 채우는 실제 앞부분 + 전체 크기만 크게 알림
  const fn = async (s, e) => ({ status: 206, contentRange: `bytes ${s}-${Math.min(e, small.length - 1)}/300000001`, body: small.slice(s, Math.min(e, small.length - 1) + 1) });
  const out = await R.checkReelObject(fn);
  assert.deepEqual([out.kind, out.detail], ["fail", "size_over"]);
});

// ---------- 운송·범위 실패(형식 판정과 구분) ----------
const bad = async (mode, detail, label, file = mp4()) => {
  const { out } = await run(file, mode);
  assert.equal(out.kind, "unknown", label);
  assert.equal(out.reason, detail === "transport" ? "transport" : "range", label);
  if (detail !== "transport") assert.equal(out.detail, detail, label);
};

test("범위: 200 전체 응답·416·Content-Range 없음·시작 다름·요청보다 긴 끝·본문 초과·본문 부족 → unknown(range), 판정 안 함", async () => {
  await bad({ status200: 1 }, "not_partial", "200");
  await bad({ status416: 1 }, "not_partial", "416");
  await bad({ noRange: 1 }, "bad_content_range", "Content-Range 없음");
  await bad({ badStart: 1 }, "range_mismatch", "시작 다름");
  await bad({ overEnd: 1 }, "range_mismatch", "끝이 요청 밖");
  await bad({ extraBody: 1 }, "length_mismatch", "본문 초과");
  await bad({ shortBody: 1 }, "length_mismatch", "본문 부족");
});

test("범위: 2번째 요청에서만 이상(전체 크기 바뀜·200) → unknown(range)", async () => {
  const f = mp4({ moovPad: 3 * MiB });
  await bad({ totalLie: 2 }, "total_changed", "전체 크기 바뀜", f);
  await bad({ status200: 2 }, "not_partial", "2번째 200", f);
});

test("운송: 읽기 함수가 던지면 unknown(transport), 2번째에서 던져도 같음", async () => {
  await bad({ throwAt: 1 }, "transport", "1번째");
  await bad({ throwAt: 2 }, "transport", "2번째", mp4({ moovPad: 3 * MiB }));
});

test("계약: 최대 요청 2번·합계 8MiB, 요청 범위는 늘 0 이상·끝 ≥ 시작", async () => {
  for (const f of [mp4(), mp4({ moovPad: 3 * MiB }), mp4({ moovPad: 7 * MiB }), mp4({ moovPad: 9 * MiB })]) {
    const { calls } = await run(f);
    assert.ok(calls.length <= 2);
    assert.ok(readBytes(calls) <= 8 * MiB, String(readBytes(calls)));
    for (const [s, e] of calls) assert.ok(s >= 0 && e >= s);
  }
  assert.equal(R.REEL_READ_LIMITS.maxRequests, 2);
  assert.equal(R.REEL_READ_LIMITS.maxTotalBytes, 8 * MiB);
});

// ---------- 8MiB 경계(CX-QA-01 반례 msg_6189214dd8ae, Master msg_625219a557fd) ----------
/** 파일 앞에서 정확히 T 바이트에서 끝나는 moov(ftyp 포함)를 만든다 */
function headEndingAt(T) {
  const tr = [video, trak("soun", "mp4a")];
  const base = box("moov", mvhd(1000, 12000), ...tr).length;
  const pad = T - ftyp.length - base - 8;
  const head = cat(ftyp, box("moov", mvhd(1000, 12000), ...tr, box("udta", zeros(pad))));
  assert.equal(head.length, T);
  return head;
}
const normalMdat = (len) => cat(u32(8 + len), enc.encode("mdat"), zeros(len));
const extendedMdat = (len) => cat(u32(1), enc.encode("mdat"), u64(16 + len), zeros(len));
const EIGHT = 8 * MiB;

test("경계 반례 1: moov 끝 8MiB−8 + 일반 mdat 머리 8B → 2번째 요청으로 정확히 8MiB까지 읽고 pass", async () => {
  const f = cat(headEndingAt(EIGHT - 8), normalMdat(1000));
  const { out, calls } = await run(f);
  assert.equal(out.kind, "pass", JSON.stringify(out));
  assert.equal(calls.length, 2);
  assert.equal(readBytes(calls), EIGHT);
});

test("경계 반례 2: moov 끝 8MiB−16 + 확장 mdat 머리 16B → 정확히 8MiB까지 읽고 pass", async () => {
  const f = cat(headEndingAt(EIGHT - 16), extendedMdat(1000));
  const { out, calls } = await run(f);
  assert.equal(out.kind, "pass", JSON.stringify(out));
  assert.equal(calls.length, 2);
  assert.equal(readBytes(calls), EIGHT);
});

test("경계: 일반 머리 필수 바이트가 상한을 1바이트 넘음(moov 끝 8MiB−7) → 2번째 요청 없이 unknown head_too_large", async () => {
  const f = cat(headEndingAt(EIGHT - 7), normalMdat(1000));
  const { out, calls } = await run(f);
  assert.deepEqual([out.kind, out.detail], ["unknown", "head_too_large"]);
  assert.equal(calls.length, 1);
});

test("경계: 확장 머리가 8MiB에서 1바이트 잘림(moov 끝 8MiB−15) → 8MiB까지 읽어도 PASS 아님(mdat_header_not_reached)", async () => {
  const f = cat(headEndingAt(EIGHT - 15), extendedMdat(1000));
  const { out, calls } = await run(f);
  assert.deepEqual([out.kind, out.detail], ["unknown", "mdat_header_not_reached"]);
  assert.ok(readBytes(calls) <= EIGHT);
});

test("경계: moov 끝 8MiB−8인데 확장 머리(16B 필요) → 8바이트만 들어와 PASS 아님", async () => {
  const f = cat(headEndingAt(EIGHT - 8), extendedMdat(1000));
  const { out, calls } = await run(f);
  assert.notEqual(out.kind, "pass", JSON.stringify(out));
  assert.equal(out.detail, "mdat_header_not_reached");
  assert.ok(readBytes(calls) <= EIGHT);
});

test("경계: moov 끝 8MiB−4(일반 머리 필수 바이트가 상한 4바이트 초과) → 2번째 요청 없이 PASS 아님", async () => {
  const f = cat(headEndingAt(EIGHT - 4), normalMdat(1000));
  const { out, calls } = await run(f);
  assert.deepEqual([out.kind, out.detail], ["unknown", "head_too_large"]);
  assert.equal(calls.length, 1);
});

// ---------- 2MiB 첫 응답에서 잘린 확장 머리(CX-QA-01 msg_c967ed974a11·msg_0a00cb7f4f6c, Master msg_5badcaa8bc47) ----------
test("첫 2MiB에 확장 mdat 머리가 8·9·11·15바이트만 → 2번째 요청으로 이어 읽고 pass", async () => {
  for (const k of [8, 9, 11, 15]) {
    const f = cat(headEndingAt(2 * MiB - k), extendedMdat(1000));
    const { out, calls } = await run(f);
    assert.equal(out.kind, "pass", `${k}바이트: ${JSON.stringify(out)}`);
    assert.equal(calls.length, 2, `${k}바이트`);
    assert.equal(calls[1][0], 2 * MiB);
  }
});

test("첫 2MiB에 확장 머리 7바이트만 → 2회 pass, 16바이트 전부 → 1회 pass(기존 유지)", async () => {
  const a = await run(cat(headEndingAt(2 * MiB - 7), extendedMdat(1000)));
  assert.deepEqual([a.out.kind, a.calls.length], ["pass", 2]);
  const b = await run(cat(headEndingAt(2 * MiB - 16), extendedMdat(1000)));
  assert.deepEqual([b.out.kind, b.calls.length], ["pass", 1]);
});

test("첫 2MiB에 확장 free 머리가 8·11·15바이트만, 뒤에 일반 mdat → 2회 pass(CX-QA-01 msg_37b218ad6b3d)", async () => {
  const extFree = cat(u32(1), enc.encode("free"), u64(16));
  for (const k of [7, 8, 11, 15, 16]) {
    const f = cat(headEndingAt(2 * MiB - k), extFree, normalMdat(1000));
    const { out, calls } = await run(f);
    assert.equal(out.kind, "pass", `${k}바이트: ${JSON.stringify(out)}`);
    assert.equal(calls.length, 2, `${k}바이트`);
  }
});
