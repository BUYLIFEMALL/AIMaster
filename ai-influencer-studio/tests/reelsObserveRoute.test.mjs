// 즉시 릴스 게시 경로의 관찰 연결 시험(2026-11-24, CC-SNS-01, Master msg_6b6eef3b9fa9). 실제 HTTP·저장소·인스타·DB 0.
// 실제 라우트 파일(src/app/api/shorts/reels/route.ts)을 불러오고, 외부와 닿는 모듈만 가짜로 바꾼다.
// 관찰은 서버 환경 변수 AIF_REEL_CHECK = "observe"일 때만 켜지고, 판정은 버려 기존 흐름·응답을 바꾸지 않아야 한다.
import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

const SRC = new URL("../src/", import.meta.url).href;
const stub = (code) => "data:text/javascript," + encodeURIComponent(code);
const G = "globalThis.__aifReels";
const STUBS = {
  "@/lib/access": stub(`export const checkProgramAccessApi = (...a) => ${G}.access(...a);`),
  "@/lib/supabase/admin": stub(`export const createAdminClient = (...a) => ${G}.admin(...a);`),
  "@/lib/instagram/memberAccount": stub(`export const getMemberInstagramAccount = (...a) => ${G}.account(...a);`),
  "@/lib/instagram/posting": stub(`export const INSTA_BUCKET = "insta-post-images"; export const fetchRecentMedia = (...a) => ${G}.recent(...a); export const removeImages = (...a) => ${G}.remove(...a);`),
  "@/lib/instagram/publish": stub(`export const graphBaseFor = () => "https://graph.example";`),
  "@/lib/shorts/reels": stub(`export const publishReelOnce = (...a) => ${G}.publish(...a);`),
  "@/lib/platformPostsStore": stub(`export const recordPlatformPost = (...a) => ${G}.record(...a);`),
  // 판정(check)을 지정하면 가짜, 아니면 진짜 어댑터(실제 서명·Range 흐름을 모의 저장소·fetch로)
  "@/lib/shorts/reelRangeReader": stub(`import * as real from ${JSON.stringify(SRC + "lib/shorts/reelRangeReader.ts")}; export const REEL_READ_TIMEOUT_MS = real.REEL_READ_TIMEOUT_MS; export const checkStoredReel = (...a) => (${G}.check ? ${G}.check(...a) : real.checkStoredReel(...a));`),
};
register(stub(`
const SRC = ${JSON.stringify(SRC)}; const STUBS = ${JSON.stringify(STUBS)};
export async function resolve(s, c, n) {
  if (STUBS[s]) return { url: STUBS[s], shortCircuit: true };
  if (s === "next/server") return n("next/server.js", c);
  if (s.startsWith("@/")) return n(SRC + s.slice(2) + ".ts", c);
  try { return await n(s, c); } catch (e) { if (s.startsWith(".") && !/\\.[a-z]+$/.test(s)) return n(s + ".ts", c); throw e; }
}`));

const { POST } = await import("../src/app/api/shorts/reels/route.ts");

const U = "11111111-2222-3333-4444-555555555555";
const PATH = `${U}/influencer-insta/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee/reel.mp4`;
const SIGNED = `https://proj.supabase.co/storage/v1/object/sign/insta-post-images/${PATH}?token=SECRETTOKEN`;

/** 가짜 세계. order에 호출 순서를, n에 횟수를 남긴다. check(관찰 판정)는 behaviour로 바꾼다 */
function world({ real = false, sign = null, check = async () => ({ result: { kind: "pass" }, issue: null }), account = { igUserId: "ig1", accessToken: "AT", authMethod: "facebook", username: "me", expired: false }, publishOut = { state: "published", permalink: "https://ig/p/1" } } = {}) {
  const order = [];
  const n = { check: 0, sign: 0, publish: 0, record: 0, remove: 0 };
  const checkArgs = [];
  globalThis.__aifReels = {
    access: async () => ({ allowed: true, user: { id: U } }),
    admin: () => ({
      storage: {
        from: (bucket) => ({
          bucket,
          createSignedUploadUrl: async (p) => ({ data: { token: "UPTOKEN", path: p }, error: null }),
          getPublicUrl: (p) => ({ data: { publicUrl: `https://proj.supabase.co/storage/v1/object/public/${bucket}/${p}` } }),
          createSignedUrl: async (p, ttl) => { n.sign++; order.push("sign"); return sign ? sign(p, ttl) : { data: { signedUrl: SIGNED }, error: null, ttl }; },
        }),
      },
    }),
    account: async () => account,
    recent: async () => [],
    remove: async (paths) => { n.remove++; order.push(`remove:${paths.join(",")}`); },
    publish: async () => { n.publish++; order.push("publish"); return publishOut; },
    record: async () => { n.record++; order.push("record"); },
    check: real ? null : async (deps) => { n.check++; order.push("check"); checkArgs.push(deps); return check(deps); },
  };
  return { order, n, checkArgs };
}

const req = (body) => new Request("https://app.example/api/shorts/reels", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const publishBody = (extra = {}) => ({ action: "publish", path: PATH, caption: "릴스 글", personaId: null, ...extra });
async function call(body) {
  const res = await POST(req(body));
  return { status: res.status, json: await res.json() };
}
async function withEnv(value, fn) {
  const prev = process.env.AIF_REEL_CHECK;
  const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (value === undefined) delete process.env.AIF_REEL_CHECK; else process.env.AIF_REEL_CHECK = value;
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://proj.supabase.co";
  try { return await fn(); } finally {
    if (prev === undefined) delete process.env.AIF_REEL_CHECK; else process.env.AIF_REEL_CHECK = prev;
    if (prevUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL; else process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
  }
}

// 기준: 관찰 꺼짐 상태의 응답·호출 순서
// 기준 응답(관찰 꺼짐·게시 성공). 시험 하나만 골라 돌려도 비지 않게 고정값으로 둔다
const BASE = { status: 200, json: { state: "published", permalink: "https://ig/p/1" } };
test("기본 꺼짐: 서명·Range 검사 0, 기존 게시 → 기록 → 정리 순서 그대로", async () => {
  await withEnv(undefined, async () => {
    const w = world();
    const out = await call(publishBody());
    assert.deepEqual(w.n, { check: 0, sign: 0, publish: 1, record: 1, remove: 1 });
    assert.deepEqual(w.order, ["publish", "record", `remove:${PATH}`]);
    assert.deepEqual(out, BASE);
  });
});

test("꺼짐 유지: 환경 변수가 observe가 아니면(on·OBSERVE·1·빈 값·공백) 검사 0", async () => {
  for (const v of ["on", "OBSERVE", "1", "", " observe", "observe "]) {
    await withEnv(v, async () => {
      const w = world();
      const out = await call(publishBody());
      assert.equal(w.n.check, 0, JSON.stringify(v));
      assert.equal(w.n.sign, 0, JSON.stringify(v));
      assert.deepEqual(out, BASE, JSON.stringify(v));
    });
  }
});

test("요청 본문으로는 켤 수 없음(observe·reelCheck·AIF_REEL_CHECK 필드를 넣어도 검사 0)", async () => {
  await withEnv(undefined, async () => {
    const w = world();
    const out = await call(publishBody({ observe: true, reelCheck: "observe", AIF_REEL_CHECK: "observe", env: { AIF_REEL_CHECK: "observe" } }));
    assert.equal(w.n.check, 0);
    assert.deepEqual(out, BASE);
  });
});

test("관찰 켜짐: pass·fail·unknown·null 결과·예외 모두 게시 1번·기록 1번·정리 1번, 응답은 꺼짐과 같음, 관찰은 게시 직전", async () => {
  const outcomes = [
    async () => ({ result: { kind: "pass" }, issue: null }),
    async () => ({ result: { kind: "fail", reason: "format", detail: "audio_not_allowed" }, issue: null }),
    async () => ({ result: { kind: "unknown", reason: "range", detail: "not_partial" }, issue: "overflow" }),
    async () => ({ result: null, issue: "bad_signed_url" }),
    async () => { throw new Error("boom"); },
  ];
  for (const check of outcomes) {
    await withEnv("observe", async () => {
      const w = world({ check });
      const out = await call(publishBody());
      assert.deepEqual({ ...w.n, sign: 0 }, { check: 1, sign: 0, publish: 1, record: 1, remove: 1 }, String(check));
      assert.deepEqual(w.order.filter((x) => x !== "sign"), ["check", "publish", "record", `remove:${PATH}`]);
      assert.deepEqual(out, BASE, "응답 동일(토큰·주소·판정 노출 없음)");
    });
  }
});

test("관찰 켜짐: 검사에 넘기는 값 — 검증된 회원 id·경로, 저장소 출처, 앱 저장소 클라이언트로 만든 서명 주소(60초), fetch", async () => {
  await withEnv("observe", async () => {
    let seen = null;
    const w = world({ check: async (deps) => { seen = await deps.signUrl(deps.path); return { result: { kind: "pass" }, issue: null }; } });
    await call(publishBody());
    const d = w.checkArgs[0];
    assert.equal(d.userId, U);
    assert.equal(d.path, PATH);
    assert.equal(d.storageOrigin, "https://proj.supabase.co");
    assert.equal(typeof d.fetch, "function");
    assert.equal(seen, SIGNED);
    assert.equal(w.n.sign, 1);
    assert.deepEqual(Object.keys(d).sort(), ["fetch", "path", "signUrl", "signal", "storageOrigin", "userId"]);
    assert.equal(d.signal instanceof AbortSignal, true, "관찰 전체 마감 신호");
    assert.equal(d.signal.aborted, true, "관찰이 끝나면 신호를 끊음(남은 작업 중단)");
  });
});

test("관찰 켜짐이라도 앞 검사에서 막힌 요청은 관찰하지 않음(경로·글·연결) — 기존 오류 응답 그대로", async () => {
  await withEnv("observe", async () => {
    const bad = [
      [publishBody({ path: "other/reel.mp4" }), 400],
      [publishBody({ caption: "" }), 400],
    ];
    for (const [body, status] of bad) {
      const w = world();
      const out = await call(body);
      assert.equal(out.status, status);
      assert.equal(w.n.check, 0);
      assert.equal(w.n.publish, 0);
    }
    const w = world({ account: null });
    const out = await call(publishBody());
    assert.equal(out.status, 400);
    assert.equal(w.n.check, 0);
  });
});

test("업로드 주소 분기는 관찰하지 않음", async () => {
  await withEnv("observe", async () => {
    const w = world();
    const out = await call({ action: "upload" });
    assert.equal(out.status, 200);
    assert.equal(w.n.check, 0);
  });
});

test("관찰 켜짐인데 저장소 출처 설정이 없으면 검사하지 않고 흐름 그대로", async () => {
  const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  process.env.AIF_REEL_CHECK = "observe";
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  try {
    const w = world();
    const out = await call(publishBody());
    assert.equal(w.n.check, 0);
    assert.deepEqual(out, BASE);
  } finally {
    delete process.env.AIF_REEL_CHECK;
    if (prevUrl !== undefined) process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
  }
});

test("게시 실패 응답도 관찰 여부와 무관하게 같음", async () => {
  const fail = { error: "인스타가 거절했습니다.", state: "failed" };
  let off;
  await withEnv(undefined, async () => { world({ publishOut: fail }); off = await call(publishBody()); });
  await withEnv("observe", async () => {
    const w = world({ publishOut: fail, check: async () => { throw new Error("x"); } });
    const on = await call(publishBody());
    assert.deepEqual(on, off);
    assert.equal(on.status, 502);
    assert.deepEqual([w.n.publish, w.n.record, w.n.remove], [1, 1, 1]);
  });
});

// ---------- 관찰 전체 마감(실제 어댑터 + 모의 저장소·fetch, 가짜 타이머로 10초 진행) — Master msg_1969399eef86, CX-QA-01 msg_9c980283be09 ----------

const flush = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)); };

/** 가짜 fetch: Range 요청마다 기록. plan(n)으로 응답을 정한다 */
function fakeGlobalFetch(plan) {
  const calls = [];
  const fn = (url, init) => { calls.push({ url, range: init.headers.Range }); return plan(calls.length, init); };
  return { fn, calls };
}

/** 정상 206 응답 하나(본문 취소 여부 기록) */
function okRes(bytes, start, end, total) {
  const st = { cancelled: false };
  let sent = false;
  const reader = { async read() { if (st.cancelled || sent) return { done: true }; sent = true; return { done: false, value: bytes.slice(start, end + 1) }; }, async cancel() { st.cancelled = true; }, releaseLock() {} };
  const h = new Map([["content-range", `bytes ${start}-${end}/${total}`], ["etag", '"v1"']]);
  return { res: { status: 206, headers: { get: (k) => h.get(k.toLowerCase()) ?? null }, body: { getReader: () => reader, cancel: reader.cancel }, redirected: false, url: SIGNED }, st };
}

/** 간단한 정상 MP4(목차 앞·AAC·12초) */
function tinyMp4() {
  const enc = new TextEncoder();
  const cat = (...p) => { const n = p.reduce((a, x) => a + x.length, 0); const o = new Uint8Array(n); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; };
  const u32 = (v) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v); return b; };
  const box = (t, ...k) => { const b = cat(...k); return cat(u32(8 + b.length), enc.encode(t), b); };
  const z = (n) => new Uint8Array(n);
  const hdlr = (k) => box("hdlr", z(4), z(4), enc.encode(k), z(12), new Uint8Array([0]));
  const trak = (k, e) => box("trak", box("tkhd", z(84)), box("mdia", box("mdhd", z(24)), hdlr(k), box("minf", box("stbl", box("stsd", z(4), u32(1), box(e, z(28)))))));
  return cat(box("ftyp", enc.encode("isom"), z(4), enc.encode("isommp41")), box("moov", box("mvhd", new Uint8Array([0, 0, 0, 0]), z(8), u32(1000), u32(12000), z(80)), trak("vide", "avc1"), trak("soun", "mp4a")), u32(8 + 100), enc.encode("mdat"), z(100));
}

async function withObserveAndTimers(fetchFn, fn) {
  const prevFetch = globalThis.fetch;
  globalThis.fetch = fetchFn;
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    return await withEnv("observe", fn);
  } finally {
    mock.timers.reset();
    globalThis.fetch = prevFetch;
  }
}

test("마감(실제 어댑터): 서명이 영영 안 오면 10초에 기존 게시로 한 번만 복귀 — 게시·기록·정리 각 1, 응답 동일, Range 0", async () => {
  const f = fakeGlobalFetch(() => { throw new Error("Range를 보내면 안 됨"); });
  await withObserveAndTimers(f.fn, async () => {
    const w = world({ real: true, sign: () => new Promise(() => {}) });
    let done = null;
    const p = call(publishBody()).then((v) => (done = v));
    await flush();
    assert.equal(done, null, "마감 전에는 대기");
    assert.equal(w.n.publish, 0);
    mock.timers.tick(10_000);
    await flush();
    await p;
    assert.deepEqual([w.n.publish, w.n.record, w.n.remove], [1, 1, 1]);
    assert.deepEqual(done, BASE);
    assert.equal(f.calls.length, 0);
  });
});

test("마감(실제 어댑터): 서명이 마감 뒤 늦게 오거나 늦게 거부돼도 첫 Range 0·추가 호출 0", async () => {
  for (const late of ["resolve", "reject"]) {
    const f = fakeGlobalFetch(() => { throw new Error("Range를 보내면 안 됨"); });
    await withObserveAndTimers(f.fn, async () => {
      let settle;
      const w = world({ real: true, sign: () => new Promise((res, rej) => { settle = late === "resolve" ? () => res({ data: { signedUrl: SIGNED }, error: null }) : () => rej(new Error("late")); }) });
      const p = call(publishBody());
      await flush();
      mock.timers.tick(10_000);
      const out = await p;
      assert.deepEqual(out, BASE);
      settle();
      await flush();
      assert.equal(f.calls.length, 0, `${late}: 늦은 서명 뒤 첫 Range 0`);
      assert.deepEqual([w.n.publish, w.n.record, w.n.remove], [1, 1, 1], late);
    });
  }
});

test("마감(실제 어댑터): 서명에 6초 걸린 뒤 첫 Range가 진행 중(신호 무시)이면 관찰 전체 10초에 복귀(요청별 10초가 아님), 늦게 풀린 응답은 본문 취소·후속 Range 0", async () => {
  const mp4 = tinyMp4();
  let release;
  const late = okRes(mp4, 0, mp4.length - 1, mp4.length);
  const f = fakeGlobalFetch(() => new Promise((r) => { release = () => r(late.res); }));
  await withObserveAndTimers(f.fn, async () => {
    const w = world({ real: true, sign: () => new Promise((r) => setTimeout(() => r({ data: { signedUrl: SIGNED }, error: null }), 6_000)) });
    let done = null;
    const p = call(publishBody()).then((v) => (done = v));
    await flush();
    mock.timers.tick(6_000);
    await flush();
    assert.equal(f.calls.length, 1, "6초에 서명 → 첫 Range 시작");
    mock.timers.tick(3_999);
    await flush();
    assert.equal(done, null, "관찰 시작 9.999초: 아직 대기");
    mock.timers.tick(1);
    await flush();
    assert.notEqual(done, null, "관찰 시작 10초: 기존 게시로 복귀(첫 Range 시작 4초 뒤)");
    const out = await p;
    assert.deepEqual(out, BASE);
    assert.deepEqual([w.n.publish, w.n.record, w.n.remove], [1, 1, 1]);
    release();
    await flush();
    assert.equal(late.st.cancelled, true, "늦은 응답 본문 취소");
    assert.equal(f.calls.length, 1, "후속 Range 0");
  });
});

test("마감 전에 끝나는 정상 관찰(실제 어댑터): Range 1번, 게시 흐름·응답 동일", async () => {
  const mp4 = tinyMp4();
  const f = fakeGlobalFetch((n, init) => {
    const m = /^bytes=(\d+)-(\d+)$/.exec(init.headers.Range);
    const s = Number(m[1]);
    const e = Math.min(Number(m[2]), mp4.length - 1);
    return Promise.resolve(okRes(mp4, s, e, mp4.length).res);
  });
  const prevFetch = globalThis.fetch;
  globalThis.fetch = f.fn;
  try {
    await withEnv("observe", async () => {
      const w = world({ real: true });
      const out = await call(publishBody());
      assert.deepEqual(out, BASE);
      assert.deepEqual([w.n.sign, w.n.publish, w.n.record, w.n.remove], [1, 1, 1, 1]);
      assert.equal(f.calls.length, 1);
      assert.equal(f.calls[0].url, SIGNED);
    });
  } finally {
    globalThis.fetch = prevFetch;
  }
});
