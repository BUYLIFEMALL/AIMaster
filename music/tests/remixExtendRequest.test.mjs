// 리믹스 연장 요청 어댑터 W4(lib/remixExtendRequest.ts) 모의 시험 — 2026-11-20 Master msg_3a5fdb8b53b1. 실제 네트워크·키·DB 없음(가짜 fetch).
// 공용 requestSunoExtend 본문과의 대조는 tests/server/remixExtendRequest.test.mjs(server-only 조건)에서 한다.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { requestRemixExtend, buildExtendBody, buildRemixExtendInput, buildExtendContinuationPrompt, EXTEND_REJECT_CODES } from "../lib/remixExtendRequest.ts";
import { normalizeExtendResponse, runRemixSaveFlow } from "../lib/remixSaveFlow.ts";
import { isAcquirable, CasRejectedError, acquire, insertingValue } from "../lib/remixSaveLock.ts";
import { memoryRemixRow } from "./helpers/remixDoubles.mjs";

const KEY = "sk-test-secret-0001";
const BODY = { audioId: "A1", continueAt: 117, model: "V6" };

/** 가짜 fetch — 응답을 정해 두고 호출을 센다. hang이면 abort 신호가 올 때까지 기다린다 */
function fakeFetch(res) {
  const calls = [];
  const fn = (url, init) => {
    calls.push({ url, init });
    if (res.hang) return new Promise((_, reject) => init.signal.addEventListener("abort", () => reject(new Error("aborted"))));
    if (res.throw) return Promise.reject(new TypeError(res.throw));
    return Promise.resolve({
      ok: res.status >= 200 && res.status < 300,
      status: res.status,
      json: async () => {
        if (res.badJson) throw new SyntaxError("Unexpected token");
        return res.body;
      },
    });
  };
  return { fn, calls };
}
const call = async (res, opts = {}) => {
  const f = fakeFetch(res);
  const out = await requestRemixExtend(opts.body ?? BODY, opts.key ?? KEY, { fetch: f.fn, timeoutMs: opts.timeoutMs ?? 50 });
  return { out, calls: f.calls };
};

test("성공 — HTTP 2xx + code 200 + taskId → accepted, 정규화도 accepted, 요청 1번·주소·키 머리글·본문", async () => {
  const { out, calls } = await call({ status: 200, body: { code: 200, msg: "success", data: { taskId: "T1" } } });
  assert.deepEqual(out, { status: "accepted", taskId: "T1", httpStatus: 200 });
  assert.deepEqual(normalizeExtendResponse(out), { status: "accepted", taskId: "T1" });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.sunoapi.org/api/v1/generate/extend");
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].init.headers.Authorization, `Bearer ${KEY}`);
  assert.deepEqual(JSON.parse(calls[0].init.body), BODY);
});

test("확정 거절 — 문서 코드(HTTP 상태·본문 code 모두) → rejected, 1번만", async () => {
  assert.deepEqual([...EXTEND_REJECT_CODES].sort((a, b) => a - b), [400, 401, 405, 413, 429, 430, 455]);
  for (const c of EXTEND_REJECT_CODES) {
    const h = await call({ status: c, body: { code: c, msg: "x" } });
    assert.deepEqual([h.out.status, h.calls.length], ["rejected", 1], `HTTP ${c}`);
    assert.equal(normalizeExtendResponse(h.out).status, "rejected");
    const b = await call({ status: 200, body: { code: c, msg: "x" } });
    assert.deepEqual([b.out.status, b.out.bodyCode, b.calls.length], ["rejected", c, 1], `본문 code ${c}`);
  }
});

const UNCERTAIN = [
  ["HTTP 404", { status: 404, body: {} }],
  ["HTTP 408", { status: 408, body: {} }],
  ["HTTP 500", { status: 500, body: { code: 500 } }],
  ["HTTP 502", { status: 502, body: {} }],
  ["HTTP 503", { status: 503, body: {} }],
  ["HTTP 504", { status: 504, body: {} }],
  ["HTTP 3xx", { status: 302, body: {} }],
  ["본문 code 500", { status: 200, body: { code: 500 } }],
  ["본문 code 501(콜백 실패 코드)", { status: 200, body: { code: 501 } }],
  ["본문 code 531", { status: 200, body: { code: 531 } }],
  ["본문 code 문자열 '200'", { status: 200, body: { code: "200", data: { taskId: "T1" } } }],
  ["본문 code 없음", { status: 200, body: { data: { taskId: "T1" } } }],
  ["code 200인데 data 없음", { status: 200, body: { code: 200 } }],
  ["code 200인데 taskId 숫자", { status: 200, body: { code: 200, data: { taskId: 1 } } }],
  ["code 200인데 data 배열", { status: 200, body: { code: 200, data: [{ taskId: "T1" }] } }],
  ["본문 null", { status: 200, body: null }],
  ["본문 배열", { status: 200, body: [] }],
  ["본문 문자열", { status: 200, body: "ok" }],
  ["JSON 해석 실패", { status: 200, badJson: true }],
  ["연결 끊김", { throw: "fetch failed" }],
  ["시간 초과", { hang: true }],
];
for (const [label, res] of UNCERTAIN) {
  test(`불확실(${label}) → uncertain, 재시도 0`, { timeout: 3000 }, async () => {
    const { out, calls } = await call(res);
    assert.equal(out.status, "uncertain");
    assert.equal(calls.length, 1);
    assert.equal(normalizeExtendResponse(out).status, "uncertain");
  });
}

test("accepted인데 번호가 공백·빈 문자열이면 경계 정규화에서 uncertain", async () => {
  for (const taskId of ["", "  ", "T 1"]) {
    const { out } = await call({ status: 200, body: { code: 200, data: { taskId } } });
    assert.equal(out.status, "accepted");
    assert.equal(normalizeExtendResponse(out).status, "uncertain", JSON.stringify(taskId));
  }
});

test("키 없음 → 요청 0번, rejected", async () => {
  const { out, calls } = await call({ status: 200, body: { code: 200, data: { taskId: "T1" } } }, { key: "" });
  assert.deepEqual([out.status, calls.length], ["rejected", 0]);
});

test("시간 초과는 제한 시간 안에 끝나고 신호로 요청을 끊는다", { timeout: 3000 }, async () => {
  const t0 = Date.now();
  const { out, calls } = await call({ hang: true }, { timeoutMs: 30 });
  assert.equal(out.status, "uncertain");
  assert.ok(Date.now() - t0 < 2000);
  assert.equal(calls[0].init.signal.aborted, true);
});

test("로그·원문 없음 — 어떤 경우에도 console 출력 0, 결과에 키·가사·응답 문구 없음", async () => {
  const seen = [];
  const orig = { log: console.log, error: console.error, warn: console.warn, info: console.info };
  for (const k of Object.keys(orig)) console[k] = (...a) => seen.push(a);
  try {
    const body = buildExtendBody(buildRemixExtendInput({ source_title: "곡", style_description: "pop", vocal_gender: "여성", suno_model: "V6", instrumental: false, lang: "한국어" }, { audioId: "A1", continueAt: 10 }));
    const results = [];
    for (const res of [{ status: 200, body: { code: 200, data: { taskId: "T1" }, msg: "secret-msg" } }, { status: 401, body: { msg: "secret-msg" } }, { status: 500, body: { msg: "secret-msg" } }, { throw: "secret-msg" }, { status: 200, badJson: true }]) {
      results.push((await call(res, { body })).out);
    }
    const text = JSON.stringify(results);
    for (const bad of [KEY, "secret-msg", "Continue this remix", "Bearer"]) assert.ok(!text.includes(bad), bad);
  } finally {
    Object.assign(console, orig);
  }
  assert.equal(seen.length, 0);
});

test("인자 — 지금 maybeAutoExtendRemix와 같은 값(보컬·반주·혼성·제목 없음)", () => {
  const plan = { audioId: "A1", continueAt: 117 };
  const base = { source_title: "원곡", style_description: "lofi", vocal_gender: "여성", suno_model: "V6", instrumental: false, lang: "한국어" };
  assert.deepEqual(buildRemixExtendInput(base, plan), { audioId: "A1", continueAt: 117, title: "원곡 Remix", styleDescription: "lofi", instrumental: false, prompt: buildExtendContinuationPrompt("한국어", "여성"), vocalGender: "f", model: "V6" });
  const inst = buildRemixExtendInput({ ...base, instrumental: true, vocal_gender: null }, plan);
  assert.deepEqual([inst.prompt, inst.vocalGender], [undefined, undefined]);
  const duet = buildRemixExtendInput({ ...base, vocal_gender: "혼성" }, plan);
  assert.match(duet.prompt, /duet\.$/);
  assert.equal(duet.vocalGender, undefined);
  const noTitle = buildRemixExtendInput({ ...base, source_title: null, style_description: null }, plan);
  assert.deepEqual([noTitle.title, noTitle.styleDescription], ["리믹스 Remix", ""]);
});

test("인자 — remixSync.ts 원문과 같은 연장 지시문·제목·필드 구성", () => {
  const src = readFileSync(new URL("../lib/remixSync.ts", import.meta.url), "utf8");
  assert.ok(src.includes("const base = `Continue this remix naturally into a new section that fits the same style and mood as before, written in ${lang}.`;"));
  assert.ok(src.includes("return `${base} Keep alternating between male and female vocals as a duet.`;"));
  assert.ok(src.includes('title: `${remix.source_title ?? "리믹스"} Remix`,'));
  assert.ok(src.includes('styleDescription: remix.style_description ?? "",'));
  assert.ok(src.includes("prompt: remix.instrumental ? undefined : buildExtendContinuationPrompt(remix.lang, remix.vocal_gender),"));
  assert.ok(src.includes("vocalGender: toSunoVocalGender(remix.vocal_gender),"));
  assert.ok(src.includes("model: remix.suno_model,"));
});

test("저장 흐름 연결(모의) — 어댑터 결과가 흐름에서 거절 → 완료 1 / 불확실·시간 초과 → 표시 유지 / 성공 → 넘기기, fetch 1번", { timeout: 5000 }, async () => {
  const NOW = new Date("2026-11-20T10:00:00.000Z");
  const TA = "tokA-0001";
  const REMIX = { id: "R1", user_id: "U1", task_id: "T0", extend_hop_count: 0, mode: "cover", instrumental: false, lyrics: null, lang: "한국어", vocal_gender: null, target_duration_seconds: 300, source_title: "원곡", style_description: "pop", suno_model: "V6" };
  const ITEMS = [{ id: "A1", audio_url: "https://cdn1.suno.test/a1.mp3", duration: 120 }];
  const cases = [
    [{ status: 200, body: { code: 200, data: { taskId: "T1" } } }, "extending", "T1", ["promote", "extend_handoff"]],
    [{ status: 429, body: { code: 429, msg: "credits" } }, "completed", "T0", ["promote", "finish_completed"]],
    [{ status: 429, body: {} }, "marker_kept", "T0", ["promote"]],
    [{ status: 503, body: {} }, "marker_kept", "T0", ["promote"]],
    [{ hang: true }, "marker_kept", "T0", ["promote"]],
  ];
  for (const [res, end, task, steps] of cases) {
    const mem = memoryRemixRow({ isAcquirable, CasRejectedError });
    const ctx = { id: "R1", taskId: "T0", hop: 0, token: TA, now: () => NOW };
    assert.equal(await acquire(mem.cas, ctx), "ok");
    const f = fakeFetch(res);
    const d = {
      cas: mem.cas,
      persist: async (p) => `https://store/${p}`,
      insert: async () => ({ error: null, status: 201 }),
      requestExtend: (plan) => requestRemixExtend(buildExtendBody(buildRemixExtendInput(REMIX, plan)), KEY, { fetch: f.fn, timeoutMs: 30 }),
    };
    const r = await runRemixSaveFlow(d, REMIX, ctx, ITEMS);
    assert.deepEqual([r.end, mem.row.task_id, r.steps.map((s) => s.name), f.calls.length], [end, task, steps, 1], JSON.stringify(res));
    if (end === "marker_kept") assert.equal(mem.row.error_message, insertingValue("T0", TA));
  }
});

// HTTP 응답 불확실 보완(2026-11-20 Master msg_8695a1a70384, Mac msg_9864ecc9c365)
test("HTTP 상태만으로는 거절 금지 — 본문 계약이 없거나 어긋나면 uncertain", async () => {
  const cases = [
    ["429 빈 객체", { status: 429, body: {} }],
    ["430 본문 null", { status: 430, body: null }],
    ["455 JSON 아님", { status: 455, badJson: true }],
    ["400 문자열 본문", { status: 400, body: "Bad Request" }],
    ["401 msg 없음", { status: 401, body: { code: 401 } }],
    ["403 문서 밖 4xx", { status: 403, body: { code: 403, msg: "x" } }],
    ["409 문서 밖 4xx", { status: 409, body: { code: 409, msg: "x" } }],
    ["422 문서 밖 4xx", { status: 422, body: { code: 422, msg: "x" } }],
    ["429인데 본문 code 430(불일치)", { status: 429, body: { code: 429 + 1, msg: "x" } }],
    ["429인데 본문 code 200", { status: 429, body: { code: 200, data: { taskId: "T1" } } }],
    ["429 본문에 data 있음", { status: 429, body: { code: 429, msg: "x", data: { taskId: "T1" } } }],
    ["429 code 문자열", { status: 429, body: { code: "429", msg: "x" } }],
    ["200인데 본문 code 429·msg 숫자", { status: 200, body: { code: 429, msg: 1 } }],
    ["200인데 본문 code 429·data 있음", { status: 200, body: { code: 429, msg: "x", data: {} } }],
  ];
  for (const [label, res] of cases) {
    const { out, calls } = await call(res);
    assert.deepEqual([out.status, calls.length], ["uncertain", 1], label);
    assert.equal(normalizeExtendResponse(out).status, "uncertain", label);
  }
});

test("본문 계약이 확인된 거절만 rejected — 2xx 본문 code 또는 HTTP 상태 = 본문 code, msg 문자열, data 없음/null", async () => {
  for (const c of [400, 401, 405, 413, 429, 430, 455]) {
    for (const res of [{ status: 200, body: { code: c, msg: "m" } }, { status: c, body: { code: c, msg: "m" } }, { status: c, body: { code: c, msg: "m", data: null } }]) {
      const { out } = await call(res);
      assert.deepEqual([out.status, out.bodyCode], ["rejected", c], JSON.stringify(res));
    }
  }
});

test("완료 경계 — 중단 신호를 무시하는 대역이 제한 시간 뒤 accepted를 보내도 채택하지 않음(1번 요청)", { timeout: 5000 }, async () => {
  for (const late of ["fetch", "json"]) {
    const calls = [];
    let resolveLate;
    const lateDone = new Promise((r) => (resolveLate = r));
    const fn = (url, init) => {
      calls.push(init);
      const resp = { ok: true, status: 200, json: () => (late === "json" ? new Promise((r) => setTimeout(() => { r({ code: 200, data: { taskId: "T-LATE" } }); resolveLate(); }, 120)) : Promise.resolve({ code: 200, data: { taskId: "T-LATE" } })) };
      // 신호 무시: abort가 와도 계속 진행해 늦게 응답
      return late === "fetch" ? new Promise((r) => setTimeout(() => { r(resp); resolveLate(); }, 120)) : Promise.resolve(resp);
    };
    const t0 = Date.now();
    const out = await requestRemixExtend(BODY, KEY, { fetch: fn, timeoutMs: 30 });
    assert.ok(Date.now() - t0 < 110, `${late}: 제한 시간에 끝남`);
    assert.deepEqual(out, { status: "uncertain", httpStatus: null, bodyCode: null }, late);
    await lateDone; // 늦은 응답이 실제로 도착한 뒤에도
    assert.deepEqual(out, { status: "uncertain", httpStatus: null, bodyCode: null }, `${late}: 늦은 accepted 채택 안 함`);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].signal.aborted, true, "신호는 보냄");
  }
});

test("완료 경계 — 제한 시간 전에 온 응답은 그대로(경계가 정상 응답을 가리지 않음)", async () => {
  const fn = () => new Promise((r) => setTimeout(() => r({ ok: true, status: 200, json: async () => ({ code: 200, data: { taskId: "T1" } }) }), 5));
  const out = await requestRemixExtend(BODY, KEY, { fetch: fn, timeoutMs: 200 });
  assert.deepEqual(out, { status: "accepted", taskId: "T1", httpStatus: 200 });
});

test("늦은 응답이 예외로 끝나도 처리되지 않은 거부 없음", { timeout: 5000 }, async () => {
  const unhandled = [];
  const onUnhandled = (e) => unhandled.push(e);
  process.on("unhandledRejection", onUnhandled);
  try {
    const fn = () => new Promise((_, rej) => setTimeout(() => rej(new Error("late failure")), 60));
    const out = await requestRemixExtend(BODY, KEY, { fetch: fn, timeoutMs: 10 });
    assert.equal(out.status, "uncertain");
    await new Promise((r) => setTimeout(r, 120));
  } finally {
    process.off("unhandledRejection", onUnhandled);
  }
  assert.equal(unhandled.length, 0);
});

// 경과 시간 확인(2026-11-20 Master msg_80de6ad54e84, Mac msg_1314f406fa72) — 타이머 콜백이 늦어도 채택 전 단조 시계로 확인
const ACCEPT = { code: 200, data: { taskId: "T1" } };
const REJECT = { code: 429, msg: "credits" };
/** 시계를 바꿔 넣는 대역: fetch가 돌려주기 직전 시계를 fetchAt으로, 본문을 돌려주기 직전 bodyAt으로 옮긴다 */
async function clocked(fetchAt, bodyAt, body = ACCEPT, limit = 1000) {
  let t = 0;
  const calls = [];
  const fn = async (url, init) => {
    calls.push(init);
    t = fetchAt;
    return { ok: true, status: 200, json: async () => { t = bodyAt; return body; } };
  };
  const out = await requestRemixExtend(BODY, KEY, { fetch: fn, timeoutMs: limit, now: () => t });
  return { out, calls };
}

test("정확 경계 — fetch 직후 확인: 경과 = 제한이면 uncertain, 1ms 덜이면 정상", async () => {
  assert.equal((await clocked(1000, 1000)).out.status, "uncertain");
  assert.equal((await clocked(1001, 1001)).out.status, "uncertain");
  assert.equal((await clocked(999, 999)).out.status, "accepted");
  assert.equal((await clocked(999.999, 999.999)).out.status, "accepted");
});

test("정확 경계 — 본문 읽기 직후 확인: fetch는 제한 안, 본문이 제한에 닿으면 uncertain", async () => {
  assert.equal((await clocked(10, 1000)).out.status, "uncertain");
  assert.equal((await clocked(10, 999)).out.status, "accepted");
  // 확정 거절 본문도 제한을 넘기면 채택하지 않음
  assert.equal((await clocked(10, 1000, REJECT)).out.status, "uncertain");
  assert.equal((await clocked(10, 999, REJECT)).out.status, "rejected");
  assert.equal((await clocked(1000, 1000, REJECT)).out.status, "uncertain");
});

test("시작 시각은 fetch 호출 전 — 첫 시각이 0이 아니어도 상대 경과로 판정", async () => {
  let t = 5_000_000;
  const fn = async () => { t += 1000; return { ok: true, status: 200, json: async () => ACCEPT }; };
  assert.equal((await requestRemixExtend(BODY, KEY, { fetch: fn, timeoutMs: 1000, now: () => t })).status, "uncertain");
  t = 5_000_000;
  const fn2 = async () => { t += 999; return { ok: true, status: 200, json: async () => ACCEPT }; };
  assert.equal((await requestRemixExtend(BODY, KEY, { fetch: fn2, timeoutMs: 1000, now: () => t })).status, "accepted");
});

const busy = (ms) => { const end = performance.now() + ms; while (performance.now() < end) { /* 이벤트 루프를 막음 */ } };

test("동기 블로킹 반례 — fetch 안에서 이벤트 루프를 막아 타이머가 못 돌아도 실제 경과로 uncertain(요청 1번)", { timeout: 5000 }, async () => {
  const calls = [];
  const fn = (url, init) => {
    calls.push(init);
    busy(80); // 제한(20ms)보다 오래 막은 뒤 곧바로 성공 응답
    return Promise.resolve({ ok: true, status: 200, json: async () => ACCEPT });
  };
  const out = await requestRemixExtend(BODY, KEY, { fetch: fn, timeoutMs: 20 });
  assert.deepEqual([out.status, calls.length], ["uncertain", 1]);
});

test("동기 블로킹 반례 — 본문 읽기에서 막아도 uncertain", { timeout: 5000 }, async () => {
  const fn = () => Promise.resolve({ ok: true, status: 200, json: () => { busy(80); return Promise.resolve(ACCEPT); } });
  const out = await requestRemixExtend(BODY, KEY, { fetch: fn, timeoutMs: 20 });
  assert.equal(out.status, "uncertain");
});

test("동기 블로킹 대조 — 막힘이 제한보다 짧으면 정상 채택", { timeout: 5000 }, async () => {
  const fn = () => { busy(5); return Promise.resolve({ ok: true, status: 200, json: async () => ACCEPT }); };
  const out = await requestRemixExtend(BODY, KEY, { fetch: fn, timeoutMs: 500 });
  assert.deepEqual(out, { status: "accepted", taskId: "T1", httpStatus: 200 });
});

test("fetch 직후 확인 — 제한을 넘긴 응답은 본문을 읽지도 않음(본문 읽기 0번), 넘기지 않았으면 1번", async () => {
  for (const [fetchAt, expectReads, expectStatus] of [[1000, 0, "uncertain"], [999, 1, "accepted"]]) {
    let t = 0;
    let reads = 0;
    const fn = async () => { t = fetchAt; return { ok: true, status: 200, json: async () => { reads++; return ACCEPT; } }; };
    const out = await requestRemixExtend(BODY, KEY, { fetch: fn, timeoutMs: 1000, now: () => t });
    assert.deepEqual([out.status, reads], [expectStatus, expectReads], String(fetchAt));
  }
});
