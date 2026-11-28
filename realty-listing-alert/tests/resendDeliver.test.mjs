// 받는 곳별 다시 보내기 — 발송 → 저장 경계 시험(2026-11-28 REALTY-RESEND-DUPLICATE-FIX).
// 가짜 chrome 저장소·가짜 fetch로 deliver()를 회차마다 부른다. 네트워크·실계정·외부 발송 0.
// RESEND_EXT 환경변수로 다른 확장 폴더(예: 고치기 전 판)를 가리킬 수 있다 — 기본은 ../extension.
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const EXT = process.env.RESEND_EXT || path.join(here, "../extension");

// ── 가짜 chrome ──
const store = new Map();
const fail = { get: null, set: null }; // (keys|obj) => boolean : true면 거절
const clone = (v) => (v === undefined ? undefined : structuredClone(v));
globalThis.chrome = {
  storage: { local: {
    async get(keys) {
      if (fail.get?.(keys)) throw new Error("가짜 저장소 읽기 거절");
      const list = keys == null ? [...store.keys()] : Array.isArray(keys) ? keys : [keys];
      const out = {};
      for (const k of list) if (store.has(k)) out[k] = clone(store.get(k));
      return out;
    },
    async set(obj) {
      if (fail.set?.(obj)) throw new Error("가짜 저장소 쓰기 거절");
      for (const [k, v] of Object.entries(obj)) store.set(k, clone(v));
    },
  } },
  alarms: { get: (_n, cb) => cb?.({}), create() {}, onAlarm: { addListener() {} } },
  runtime: { onInstalled: { addListener() {} }, onStartup: { addListener() {} }, onMessage: { addListener() {} } },
  tabs: {}, windows: {}, scripting: {},
};

// ── 가짜 fetch: 받는 곳별 다음 응답(number = 응답 코드, "network" = 응답 없음) ──
const plan = { telegram: [], kakao: [], email: [] };
const sent = [];
let round = "";
const resp = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body, text: async () => JSON.stringify(body) });
globalThis.fetch = async (url, init = {}) => {
  const u = String(url);
  const ch = u.includes("api.telegram.org") ? "telegram" : u.includes("kapi.kakao.com") ? "kakao" : u.includes("api.resend.com") ? "email" : null;
  if (!ch) throw new Error(`시험: 예상 밖 주소 ${u}`);
  if (ch === "telegram" && u.endsWith("/sendDocument")) return resp(200, { ok: true });
  const next = plan[ch].length ? plan[ch].shift() : 200;
  if (next === "network") throw new TypeError("fetch failed (가짜 네트워크 오류)");
  const text = ch === "kakao" ? JSON.parse(new URLSearchParams(init.body).get("template_object")).text : JSON.parse(init.body).text;
  if (next >= 200 && next < 300) sent.push({ ch, text, round });
  return ch === "telegram" ? resp(next, { ok: next < 300, description: "가짜" }) : resp(next, next < 300 ? { id: "x" } : { msg: "가짜", message: "가짜" });
};

const bg = await import(pathToFileURL(path.join(EXT, process.env.RESEND_BG || "background.js")).href);
const { deliver } = bg;

const T0 = Date.parse("2026-11-28T00:00:00Z");
const H = 3600e3;
const realNow = Date.now;
const item = (no) => ({ no, priceText: "5억", tradeName: "매매", complexNo: "2936", floor: "5/15", area: 84 });
const target = (nos) => [{ name: "백송두산", total: 10, firstRun: false, events: nos.map((no) => ({ type: "new", item: item(no) })) }];
const settingsFor = (chs) => ({
  telegram: chs.includes("telegram") ? { botToken: "000:fake", chatId: "1" } : null,
  kakao: chs.includes("kakao") ? { accessToken: "fake-kakao" } : null,
  email: chs.includes("email") ? { apiKey: "re_fake", to: "test@example.invalid" } : null,
  delivery: { deliverFile: false },
});
function reset() { store.clear(); sent.length = 0; for (const k of Object.keys(plan)) plan[k] = []; fail.get = fail.set = null; }
async function run(label, { at, chs, nos, telegram = [], kakao = [], email = [], failGet = null, failSet = null }) {
  round = label; plan.telegram = [...telegram]; plan.kakao = [...kakao]; plan.email = [...email]; fail.get = failGet; fail.set = failSet;
  Date.now = () => at;
  let threw = null;
  try { await deliver({ settings: settingsFor(chs), perTarget: target(nos), table: [], result: "ok", errMsg: "", trigger: "schedule" }); }
  catch (e) { threw = e.message; }
  finally { Date.now = realNow; fail.get = fail.set = null; }
  return threw;
}
const roundsWith = (no, ch) => sent.filter((s) => s.ch === ch && new RegExp(`[^0-9]${no}([^0-9]|$)`).test(s.text)).map((s) => s.round);
const pendingNos = (ch) => (store.get("resendPending")?.[ch] || []).map((p) => p.e.item.no);
const tgSentIn = (r) => sent.some((s) => s.round === r && s.ch === "telegram");
const R1 = { label: "R1", at: T0, nos: ["111111"], telegram: [502] };

test("정상: 1회차 502 → 2회차 함께 보내고 비움 → 3회차 다시 안 붙음", async () => {
  reset();
  const chs = ["telegram"];
  await run("R1", { ...R1, chs });
  await run("R2", { at: T0 + H, chs, nos: ["222222"] });
  await run("R3", { at: T0 + 2 * H, chs, nos: ["333333"] });
  assert.deepEqual(roundsWith("111111", "telegram"), ["R2"]);
});

test("저장 일시 거절: 텔레그램 성공 뒤 첫 저장 1번 거절 → 다시 저장해 중복 없음", async () => {
  reset();
  const chs = ["telegram"];
  await run("R1", { ...R1, chs });
  let rejected = 0;
  const threw = await run("R2", { at: T0 + H, chs, nos: ["222222"], failSet: (o) => "resendPending" in o && rejected++ === 0 });
  await run("R3", { at: T0 + 2 * H, chs, nos: ["333333"] });
  assert.equal(threw, null);
  assert.deepEqual(roundsWith("111111", "telegram"), ["R2"]);
});

test("저장 계속 거절(남는 한계): 다음 회차 1번 중복 — 예외 없이 끝나고 기록 시도", async () => {
  reset();
  const chs = ["telegram"];
  await run("R1", { ...R1, chs });
  const threw = await run("R2", { at: T0 + H, chs, nos: ["222222"], failSet: (o) => "resendPending" in o });
  await run("R3", { at: T0 + 2 * H, chs, nos: ["333333"] });
  assert.equal(threw, null);
  assert.deepEqual(roundsWith("111111", "telegram"), ["R2", "R3"]);
  assert.ok((store.get("log") || []).some((l) => l.includes("저장하지 못했어요")));
});

test("후속 카카오 처리 예외: 텔레그램 성공은 되돌리지 않음, 카카오는 모호 → 모으지 않음", async () => {
  reset();
  const chs = ["telegram", "kakao"];
  await run("R1", { ...R1, chs });
  const threw = await run("R2", { at: T0 + H, chs, nos: ["222222"], failGet: (k) => k === "kakaoFailed" && tgSentIn("R2") });
  assert.equal(threw, null);
  assert.deepEqual(pendingNos("telegram"), []);
  assert.deepEqual(pendingNos("kakao"), []);
  await run("R3", { at: T0 + 2 * H, chs, nos: ["333333"] });
  assert.deepEqual(roundsWith("111111", "telegram"), ["R2"]);
});

test("후속 이메일 500 + 기록 실패: 텔레그램은 비우고, 이메일은 확실한 실패라 모음", async () => {
  reset();
  const chs = ["telegram", "email"];
  await run("R1", { ...R1, chs });
  const threw = await run("R2", { at: T0 + H, chs, nos: ["222222"], email: [500], failSet: (o) => "log" in o && tgSentIn("R2") });
  assert.equal(threw, null);
  assert.deepEqual(pendingNos("telegram"), []);
  assert.deepEqual(pendingNos("email"), ["222222"]);
  await run("R3", { at: T0 + 2 * H, chs, nos: ["333333"] });
  assert.deepEqual(roundsWith("111111", "telegram"), ["R2"]);
  assert.deepEqual(roundsWith("222222", "email"), ["R3"]);
});

test("모호한 결과: 텔레그램 네트워크 오류는 모으지 않음(재실행 금지)", async () => {
  reset();
  const chs = ["telegram"];
  await run("R1", { label: "R1", at: T0, chs, nos: ["111111"], telegram: ["network"] });
  assert.deepEqual(pendingNos("telegram"), []);
  await run("R2", { at: T0 + H, chs, nos: ["222222"] });
  assert.deepEqual(roundsWith("111111", "telegram"), []);
});

test("처음 실패 시각 유지: 같은 매물이 다시 나와 또 실패해도 24시간 뒤 버림", async () => {
  reset();
  const chs = ["telegram"];
  await run("R1", { ...R1, chs });
  await run("R2", { at: T0 + 20 * H, chs, nos: ["111111"], telegram: [502] });
  assert.deepEqual((store.get("resendPending")?.telegram || []).map((p) => p.at), [new Date(T0).toISOString()]);
  await run("R3", { at: T0 + 30 * H, chs, nos: ["444444"] });
  assert.deepEqual(roundsWith("111111", "telegram"), []);
});
