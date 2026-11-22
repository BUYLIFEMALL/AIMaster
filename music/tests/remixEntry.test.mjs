// 리믹스 본 연결 진입점(2026-11-22, 6단계) — 웹훅 조기 응답·백그라운드 완료를 따로, 미확정 재알림의 추가 호출 0을 진입점을 거쳐 확인.
// 실제 핵심(handleRemixCallback)과 메모리 행 대역을 진입점(remixWebhookEntry·remixManualEntry)에 물린다. 실제 API·DB·저장소 없음.
import test from "node:test";
import assert from "node:assert/strict";
import { remixWebhookEntry, remixManualEntry, toCallbackRemix, REMIX_CALLBACK_SELECT } from "../lib/remixEntry.ts";
import { handleRemixCallback } from "../lib/remixCallbackCore.ts";
import { NEUTRAL_RECHECK_MESSAGE } from "../lib/remixCallbackView.ts";
import { isAcquirable, CasRejectedError, STALE_MS } from "../lib/remixSaveLock.ts";
import { memoryRemixRow } from "./helpers/remixDoubles.mjs";

const T0 = Date.parse("2026-11-22T10:00:00.000Z");
const ROW = { id: "R1", user_id: "U1", task_id: "T0", status: "generating", mode: "cover", lyrics: null, source_title: "원곡", style_description: "pop", vocal_gender: null, suno_model: "V6", instrumental: false, target_duration_seconds: null, extend_hop_count: 0, lang: "한국어" };
const READY = { state: "ready", tracks: [{ id: "A1", audio_url: "https://cdn1.suno.test/a1.mp3", duration: 120 }] };

test("조회 칸 — 핵심·연장 입력이 쓰는 칸을 모두 포함", () => {
  for (const c of ["id", "user_id", "task_id", "status", "mode", "lyrics", "source_title", "style_description", "vocal_gender", "suno_model", "instrumental", "target_duration_seconds", "extend_hop_count", "lang"]) {
    assert.ok(REMIX_CALLBACK_SELECT.split(", ").includes(c), c);
  }
  const r = toCallbackRemix({ ...ROW, task_id: null, lyrics: 3, instrumental: "true" });
  assert.deepEqual([r.task_id, r.lyrics, r.instrumental], ["", null, false]);
});

test("웹훅 — 백그라운드 저장이 끝나기 전에 응답하고, 백그라운드는 따로 끝까지 돈다", async () => {
  let release;
  const gate = new Promise((r) => (release = r));
  const scheduled = [];
  const logs = [];
  const reply = await remixWebhookEntry(
    {
      findByTask: async () => ({ ...ROW }),
      getKey: async () => "k",
      run: async () => { await gate; return { stage: "poll_uncertain", steps: [], pollCalls: 1 }; },
      schedule: (p) => scheduled.push(p),
      log: (lv, m, d) => logs.push([lv, d]),
    },
    "T0",
  );
  assert.deepEqual(reply, { ok: true }, "응답 시점: 저장 완료를 기다리지 않음");
  assert.equal(scheduled.length, 1);
  assert.deepEqual(logs, [], "아직 백그라운드 결과 없음");
  release();
  await scheduled[0];
  assert.deepEqual(logs, [["warn", "uncertain/poll_uncertain"]], "완료 시점: 결과는 로그로만(응답 본문과 섞지 않음)");
});

test("웹훅 — 백그라운드 예외는 삼키고 기록(응답 이미 나감)", async () => {
  const scheduled = [];
  const logs = [];
  await remixWebhookEntry({ findByTask: async () => ({ ...ROW }), getKey: async () => "k", run: async () => { throw new Error("boom"); }, schedule: (p) => scheduled.push(p), log: (lv, m, d) => logs.push([lv, d]) }, "T0");
  await scheduled[0];
  assert.deepEqual(logs, [["error", "boom"]]);
});

for (const [label, row, key, want] of [
  ["모르는 작업 번호", null, "k", "unknown task_id"],
  ["이미 처리됨", { ...ROW, status: "completed" }, "k", "already processed"],
  ["회원 키 없음", { ...ROW }, null, "no member key"],
]) {
  test(`웹훅 — ${label}: 무시하고 핵심·백그라운드 0`, async () => {
    let runs = 0;
    const scheduled = [];
    const reply = await remixWebhookEntry({ findByTask: async () => row, getKey: async () => key, run: async () => { runs++; }, schedule: (p) => scheduled.push(p) }, "T0");
    assert.deepEqual([reply, runs, scheduled.length], [{ ok: true, ignored: want }, 0, 0]);
  });
}

for (const [label, row, key, want] of [
  ["행 없음(남의 리믹스 포함)", null, "k", { error: "리믹스를 찾을 수 없습니다." }],
  ["이미 완료", { ...ROW, status: "completed" }, "k", { status: "completed" }],
  ["작업 번호 없음", { ...ROW, task_id: null }, "k", { error: "이 리믹스는 아직 Suno에 생성 요청이 전달되지 않았습니다." }],
  ["회원 키 없음", { ...ROW }, null, { error: "Suno API 키가 없습니다. 설정 페이지에서 본인 키를 등록해주세요." }],
]) {
  test(`수동 — ${label}`, async () => {
    let runs = 0;
    const r = await remixManualEntry({ findOwn: async () => row, getKey: async () => key, run: async () => { runs++; }, revalidate: () => {} }, "R1");
    assert.deepEqual([r, runs], [want, 0]);
  });
}

test("수동 — 핵심 예외는 오류 문구로", async () => {
  const r = await remixManualEntry({ findOwn: async () => ({ ...ROW }), getKey: async () => "k", run: async () => { throw new Error("x"); }, revalidate: () => {} }, "R1");
  assert.deepEqual(r, { error: "x" });
});

/** 진입점 → 실제 핵심 → 메모리 행. 웹훅·수동이 같은 행·시계·집계를 공유 */
function world({ insertResp = { error: null, status: 201 } } = {}) {
  const mem = memoryRemixRow({ isAcquirable, CasRejectedError }, { updated_at: new Date(T0 - 1000).toISOString() });
  let clock = T0;
  let n = 0;
  const counts = { poll: 0, insert: 0, extend: 0, persist: 0, revalidate: 0 };
  const deps = {
    cas: mem.cas,
    now: () => new Date(clock),
    newToken: () => `tok${String(++n).padStart(5, "0")}`,
    poll: async () => { counts.poll++; return READY; },
    persist: async (p) => { counts.persist++; return `https://store.test/${p}`; },
    insert: async () => { counts.insert++; if (insertResp === "throw") throw new Error("끊김"); return insertResp; },
    requestExtend: async () => { counts.extend++; return { status: "accepted", taskId: "T1" }; },
  };
  const current = () => ({ ...ROW, task_id: mem.row.task_id, status: mem.row.status, extend_hop_count: mem.row.extend_hop_count });
  const webhook = async () => {
    const scheduled = [];
    const reply = await remixWebhookEntry({ findByTask: async () => current(), getKey: async () => "k", run: (remix, _k, cb) => handleRemixCallback(deps, remix, cb), schedule: (p) => scheduled.push(p) }, mem.row.task_id);
    await Promise.all(scheduled);
    return reply;
  };
  const manual = () => remixManualEntry({ findOwn: async () => current(), getKey: async () => "k", run: (remix) => handleRemixCallback(deps, remix, null), revalidate: () => counts.revalidate++ }, "R1");
  return { mem, counts, webhook, manual, advance: (ms) => (clock += ms) };
}

test("정상 — 웹훅이 저장·완료하면 뒤이은 수동 확인은 완료를 그대로 알려 주고 추가 호출 0", async () => {
  const w = world();
  assert.deepEqual(await w.webhook(), { ok: true });
  assert.deepEqual([w.mem.row.status, w.counts.insert], ["completed", 1]);
  const base = { ...w.counts };
  assert.deepEqual(await w.manual(), { status: "completed" });
  assert.deepEqual([w.counts.poll, w.counts.insert, w.counts.persist], [base.poll, base.insert, base.persist]);
});

test("정상 — 수동 확인이 먼저 저장해도 같은 핵심, 웹훅은 이미 처리로 무시", async () => {
  const w = world();
  assert.deepEqual(await w.manual(), { status: "completed" });
  assert.equal(w.counts.revalidate, 1);
  assert.deepEqual(await w.webhook(), { ok: true, ignored: "already processed" });
  assert.equal(w.counts.insert, 1);
});

for (const [label, insertResp] of [["insert 503", { error: null, status: 503 }], ["insert 예외", "throw"]]) {
  test(`미확정(${label}) 뒤 진입점 재알림 — 즉시·5분 뒤·하루 뒤 웹훅·수동 모두 조회·insert·연장·복사 추가 0`, async () => {
    const w = world({ insertResp });
    await w.webhook();
    assert.equal(w.mem.row.status, "generating");
    assert.ok(String(w.mem.row.error_message).startsWith("__rins__:"));
    const base = { ...w.counts };
    for (const ms of [0, STALE_MS + 1000, 24 * 60 * 60 * 1000]) {
      w.advance(ms);
      assert.deepEqual(await w.webhook(), { ok: true });
      assert.deepEqual(await w.manual(), { error: NEUTRAL_RECHECK_MESSAGE });
      assert.deepEqual([w.counts.poll, w.counts.insert, w.counts.extend, w.counts.persist], [base.poll, base.insert, base.extend, base.persist]);
    }
  });
}
