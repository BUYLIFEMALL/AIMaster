// 리믹스 결과 파일 저장 어댑터(lib/remixPersist.ts) 대역 시험 — 2026-11-20 Master msg_9fa61d93ee15. 실제 저장소·네트워크·DB 없음.
import test from "node:test";
import assert from "node:assert/strict";
import { persistRemixAsset, makeRemixPersist, parseRemixTokenPath, PersistRefusedError, MAX_UPLOAD_BYTES } from "../lib/remixPersist.ts";
import { runRemixSaveFlow, remixAssetPath } from "../lib/remixSaveFlow.ts";
import { acquire, lockValue, isAcquirable, CasRejectedError } from "../lib/remixSaveLock.ts";
import { memoryRemixRow } from "./helpers/remixDoubles.mjs";

const TA = "tokA-0001", TB = "tokB-0002";
const SRC = "https://cdn1.suno.test/a1.mp3";
const PATH_A = remixAssetPath("U1", "R1", 0, TA, 0, "mp3");

/** 덮어쓰기를 거부하는 가짜 저장소 — upsert:false를 강제로 확인하고, 같은 경로면 409 */
function fakeStorage(opts = {}) {
  const files = new Map();
  const uploads = [];
  return {
    files,
    uploads,
    storage: {
      async upload(path, body, o) {
        uploads.push({ path, size: body.byteLength, upsert: o.upsert, contentType: o.contentType });
        assert.equal(o.upsert, false, "덮어쓰기 허용으로 올리면 안 됨");
        if (opts.uploadThrow) throw new Error("연결 끊김");
        if (opts.uploadError) return { error: opts.uploadError };
        if (files.has(path)) return { error: { statusCode: "409", message: "The resource already exists" } };
        files.set(path, { size: body.byteLength, owner: opts.owner ?? "?" });
        return { error: null };
      },
      getPublicUrl: (path) => ({ data: { publicUrl: `https://store.test/${path}` } }),
    },
  };
}
function fakeFetch(res = { ok: true, status: 200, size: 10 }) {
  const calls = [];
  const fn = (url, init) => {
    calls.push(url);
    if (res.hang) return new Promise((_, rej) => init.signal.addEventListener("abort", () => rej(new Error("aborted"))));
    if (res.throw) return Promise.reject(new TypeError("fetch failed"));
    return Promise.resolve({ ok: res.ok, status: res.status, arrayBuffer: async () => { if (res.bodyThrow) throw new Error("body"); return new ArrayBuffer(res.size); } });
  };
  return { fn, calls };
}
const deps = (st, f, extra = {}) => ({ fetch: f.fn, storage: st.storage, sourceTimeoutMs: 30, ...extra });

test("경로 계약 — 토큰 형식만 허용", () => {
  assert.deepEqual(parseRemixTokenPath(PATH_A), { user: "U1", remix: "R1", hop: 0, token: TA, index: 0, ext: "mp3" });
  assert.ok(parseRemixTokenPath(remixAssetPath("U1", "R1", 3, TB, 12, "jpg")));
  for (const bad of [
    "U1/remix/R1/h0-0.mp3", // 옛 형식(토큰 없음) — 처리끼리 덮어쓸 수 있던 경로
    "U1/remix/R1/h0-short-0.mp3", // 토큰 짧음
    "U1/remix/R1/h0-tokA-0001-0.wav",
    "U1/remix/R1/h01-tokA-0001-0.mp3",
    "U1/remix/R1/h0-tokA-0001-00.mp3",
    "U1/track/R1/h0-tokA-0001-0.mp3",
    "U1/remix/R1/x/h0-tokA-0001-0.mp3",
    "../remix/R1/h0-tokA-0001-0.mp3",
    "U1/remix/R 1/h0-tokA-0001-0.mp3",
    "U1/remix/R1/h0-tok/A-0001-0.mp3",
    "/U1/remix/R1/h0-tokA-0001-0.mp3",
    42,
  ]) assert.equal(parseRemixTokenPath(bad), null, String(bad));
});

test("경로·원본 형식 거절 → 예외, 원본 받기·업로드 0", async () => {
  for (const [path, src, reason] of [["U1/remix/R1/h0-0.mp3", SRC, "bad_path"], [PATH_A, "http://cdn1.suno.test/a.mp3", "bad_source"], [PATH_A, "https://suno/a.mp3", "bad_source"]]) {
    const st = fakeStorage();
    const f = fakeFetch();
    await assert.rejects(persistRemixAsset(deps(st, f), path, src, "audio/mpeg"), (e) => e instanceof PersistRefusedError && e.reason === reason);
    assert.deepEqual([f.calls.length, st.uploads.length], [0, 0]);
  }
});

test("저장 성공 — 원본 1번·업로드 1번(덮어쓰기 금지), 공개 주소", async () => {
  const st = fakeStorage();
  const f = fakeFetch();
  const r = await persistRemixAsset(deps(st, f), PATH_A, SRC, "audio/mpeg");
  assert.deepEqual(r, { url: `https://store.test/${PATH_A}`, outcome: "stored" });
  assert.deepEqual([f.calls.length, st.uploads.length, st.uploads[0].upsert, st.uploads[0].contentType], [1, 1, false, "audio/mpeg"]);
});

test("원본을 받지 못함 → 임시 주소(fallback_source), 업로드 0", { timeout: 3000 }, async () => {
  for (const res of [{ ok: false, status: 404 }, { ok: false, status: 500 }, { throw: true }, { ok: true, status: 200, bodyThrow: true }, { hang: true }]) {
    const st = fakeStorage();
    const f = fakeFetch(res);
    const r = await persistRemixAsset(deps(st, f), PATH_A, SRC, "audio/mpeg");
    assert.deepEqual([r.url, r.outcome, f.calls.length, st.uploads.length], [SRC, "fallback_source", 1, 0], JSON.stringify(res));
  }
});

test("50MB 초과 → 임시 주소(too_large), 업로드 0 / 정확히 50MB는 올림", async () => {
  const big = await persistRemixAsset(deps(fakeStorage(), fakeFetch({ ok: true, status: 200, size: MAX_UPLOAD_BYTES + 1 })), PATH_A, SRC, "audio/mpeg");
  assert.equal(big.outcome, "too_large");
  const st = fakeStorage();
  const edge = await persistRemixAsset(deps(st, fakeFetch({ ok: true, status: 200, size: MAX_UPLOAD_BYTES })), PATH_A, SRC, "audio/mpeg");
  assert.deepEqual([edge.outcome, st.uploads.length], ["stored", 1]);
});

test("업로드 결과 미확정 → 그 파일을 가리키지 않고 임시 주소(upload_uncertain), 재시도 0", async () => {
  for (const o of [{ uploadThrow: true }, { uploadError: { message: "x" } }, { uploadError: { statusCode: "500", message: "x" } }, { uploadError: { statusCode: "502" } }, { uploadError: { statusCode: "abc" } }]) {
    const st = fakeStorage(o);
    const r = await persistRemixAsset(deps(st, fakeFetch()), PATH_A, SRC, "audio/mpeg");
    assert.deepEqual([r.url, r.outcome, st.uploads.length], [SRC, "upload_uncertain", 1], JSON.stringify(o));
  }
});

test("업로드 확정 거절(413·400·403) → 임시 주소(upload_rejected)", async () => {
  for (const code of ["413", 400, "403"]) {
    const r = await persistRemixAsset(deps(fakeStorage({ uploadError: { statusCode: code } }), fakeFetch()), PATH_A, SRC, "audio/mpeg");
    assert.deepEqual([r.url, r.outcome], [SRC, "upload_rejected"], String(code));
  }
});

test("덮어쓰기 금지 — 같은 경로가 이미 있으면 예외(exists), 기존 파일 그대로", async () => {
  const st = fakeStorage({ owner: "B" });
  await persistRemixAsset(deps(st, fakeFetch({ ok: true, status: 200, size: 7 })), PATH_A, SRC, "audio/mpeg");
  await assert.rejects(persistRemixAsset(deps(st, fakeFetch({ ok: true, status: 200, size: 99 })), PATH_A, SRC, "audio/mpeg"), (e) => e.reason === "exists");
  assert.deepEqual(st.files.get(PATH_A), { size: 7, owner: "B" });
});

test("토큰별 경로 — 같은 리믹스·hop·번호라도 처리마다 다른 파일, 서로 덮지 않음", async () => {
  const st = fakeStorage();
  const pa = remixAssetPath("U1", "R1", 0, TA, 0, "mp3");
  const pb = remixAssetPath("U1", "R1", 0, TB, 0, "mp3");
  await persistRemixAsset(deps(st, fakeFetch()), pa, SRC, "audio/mpeg");
  await persistRemixAsset(deps(st, fakeFetch()), pb, SRC, "audio/mpeg");
  assert.equal(st.files.size, 2);
  assert.notEqual(pa, pb);
});

test("로그 없음 — 어떤 결과에도 console 출력 0, 예외 문구에 경로·주소 없음", async () => {
  const seen = [];
  const orig = { log: console.log, error: console.error, warn: console.warn, info: console.info };
  for (const k of Object.keys(orig)) console[k] = (...a) => seen.push(a);
  try {
    for (const o of [{}, { uploadThrow: true }, { uploadError: { statusCode: "413" } }]) await persistRemixAsset(deps(fakeStorage(o), fakeFetch()), PATH_A, SRC, "audio/mpeg");
    await persistRemixAsset(deps(fakeStorage(), fakeFetch({ throw: true })), PATH_A, SRC, "audio/mpeg");
    const err = await persistRemixAsset(deps(fakeStorage(), fakeFetch()), "U1/remix/R1/h0-0.mp3", SRC, "audio/mpeg").catch((e) => e);
    assert.ok(!String(err.message).includes("U1") && !String(err.message).includes("suno"));
  } finally {
    Object.assign(console, orig);
  }
  assert.equal(seen.length, 0);
});

// 저장 흐름 연결(모의) — 실제 runRemixSaveFlow + 메모리 행 + 이 어댑터
const NOW = new Date("2026-11-20T10:00:00.000Z");
const REMIX = { id: "R1", user_id: "U1", task_id: "T0", extend_hop_count: 0, mode: "cover", instrumental: false, lyrics: null, lang: "한국어", vocal_gender: null, target_duration_seconds: null };
const ITEMS = [{ id: "A1", audio_url: SRC, image_url: "https://cdn1.suno.test/a1.jpg", duration: 120 }];
async function flow(st, fetchRes, token = TA, mem) {
  mem = mem ?? memoryRemixRow({ isAcquirable, CasRejectedError });
  const ctx = { id: "R1", taskId: "T0", hop: 0, token, now: () => NOW };
  assert.equal(await acquire(mem.cas, ctx), "ok");
  const outcomes = [];
  const inserted = [];
  const d = {
    cas: mem.cas,
    persist: makeRemixPersist({ fetch: fakeFetch(fetchRes).fn, storage: st.storage, sourceTimeoutMs: 30, onOutcome: (o) => outcomes.push(o) }),
    insert: async (rows) => { inserted.push(rows); return { error: null, status: 201 }; },
  };
  const r = await runRemixSaveFlow(d, REMIX, ctx, ITEMS);
  return { r, mem, outcomes, inserted };
}

test("흐름 연결 — 저장 성공: 행이 내 토큰 경로 파일을 가리킴", async () => {
  const st = fakeStorage();
  const { r, outcomes, inserted } = await flow(st, { ok: true, status: 200, size: 10 });
  assert.equal(r.end, "completed");
  assert.deepEqual(outcomes, ["stored", "stored"]);
  assert.equal(inserted[0][0].audio_url, `https://store.test/${remixAssetPath("U1", "R1", 0, TA, 0, "mp3")}`);
  assert.equal(inserted[0][0].image_url, `https://store.test/${remixAssetPath("U1", "R1", 0, TA, 0, "jpg")}`);
});

test("흐름 연결 — 원본 실패·업로드 미확정: 임시 주소로 저장(지금 동작과 같음), 파일 가리키지 않음", async () => {
  const a = await flow(fakeStorage(), { ok: false, status: 404 });
  assert.deepEqual([a.r.end, a.outcomes, a.inserted[0][0].audio_url], ["completed", ["fallback_source", "fallback_source"], SRC]);
  const st = fakeStorage({ uploadThrow: true });
  const b = await flow(st, { ok: true, status: 200, size: 10 });
  assert.deepEqual([b.r.end, b.outcomes, b.inserted[0][0].audio_url], ["completed", ["upload_uncertain", "upload_uncertain"], SRC]);
});

test("흐름 연결 — 같은 토큰 경로에 파일이 이미 있으면 덮지 않고 승격 전 멈춤: 내 잡기 잠금 해제, insert 0, 기존 파일 그대로", async () => {
  const st = fakeStorage({ owner: "earlier" });
  await persistRemixAsset({ fetch: fakeFetch({ ok: true, status: 200, size: 3 }).fn, storage: st.storage }, remixAssetPath("U1", "R1", 0, TA, 0, "mp3"), SRC, "audio/mpeg");
  const { r, mem, inserted } = await flow(st, { ok: true, status: 200, size: 10 });
  assert.deepEqual([r.stage, r.end, inserted.length, mem.row.error_message], ["persist_error", "lock_released", 0, null]);
  assert.deepEqual(st.files.get(remixAssetPath("U1", "R1", 0, TA, 0, "mp3")), { size: 3, owner: "earlier" });
});

test("흐름 연결 — 늦은 writer: B 완료 뒤 A가 이어 달려도 B 파일 그대로, A는 자기 토큰 경로에만", async () => {
  const st = fakeStorage();
  const mem = memoryRemixRow({ isAcquirable, CasRejectedError }, { error_message: lockValue(TA), updated_at: "2026-11-20T09:00:00.000Z" });
  const b = await flow(st, { ok: true, status: 200, size: 10 }, TB, mem);
  assert.equal(b.r.end, "completed");
  const bFiles = new Map(st.files);
  // A는 잠금을 잃었으므로 잡기부터 실패 — 흐름 직접 실행(늦게 깨어난 A 재현)
  const outcomes = [];
  const ctx = { id: "R1", taskId: "T0", hop: 0, token: TA, now: () => NOW };
  const ra = await runRemixSaveFlow({ cas: mem.cas, persist: makeRemixPersist({ fetch: fakeFetch().fn, storage: st.storage, onOutcome: (o) => outcomes.push(o) }), insert: async () => assert.fail("A insert 금지") }, REMIX, ctx, ITEMS);
  assert.equal(ra.stage, "promote_not_applied");
  for (const [p, v] of bFiles) assert.deepEqual(st.files.get(p), v, "B 파일 그대로");
  assert.ok([...st.files.keys()].filter((p) => !bFiles.has(p)).every((p) => parseRemixTokenPath(p).token === TA));
});
