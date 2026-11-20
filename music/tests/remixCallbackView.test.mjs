// 리믹스 W6 — 콜백 결과 → 수동 화면 4종·웹훅 응답 매핑(lib/remixCallbackView.ts) 모의 시험. 2026-11-20 Master msg_7f3c20bb9a66. 네트워크·DB·키 없음.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mapCallbackResult, WEBHOOK_BY_INSERT, UNCERTAIN_RETRY_MESSAGE, UNCERTAIN_SAVE_MESSAGE } from "../lib/remixCallbackView.ts";
import { handleRemixCallback } from "../lib/remixCallbackCore.ts";
import { isAcquirable, CasRejectedError, insertingValue } from "../lib/remixSaveLock.ts";
import { CALLER_OUTCOMES, memoryRemixRow } from "./helpers/remixDoubles.mjs";

const NOW = new Date("2026-11-20T10:00:00.000Z");
const TA = "tokA-0001", TB = "tokB-0002";
const OK = "https://cdn1.suno.test/a1.mp3";
const P204 = { code: "PGRST204", message: "Could not find the 'lyrics' column of 'music_track_remix_variants' in the schema cache" };
const REMIX = { id: "R1", user_id: "U1", task_id: "T0", extend_hop_count: 0, status: "generating", mode: "cover", instrumental: false, lyrics: null, lang: "한국어", vocal_gender: null, target_duration_seconds: null };
const row = (init, inject) => memoryRemixRow({ isAcquirable, CasRejectedError }, init, inject);

function deps(mem, opts = {}) {
  return {
    cas: mem.cas,
    now: () => NOW,
    newToken: () => opts.token ?? TA,
    poll: async () => {
      if (opts.pollThrow) throw new Error("조회 실패");
      return "poll" in opts ? opts.poll : { state: "ready", tracks: [{ id: "A1", audio_url: OK, duration: 120 }] };
    },
    persist: async (path) => `https://store/${path}`,
    insert: async () => {
      const r = (opts.insert ?? [{ error: null, status: 201 }]).shift();
      if (!r) throw new Error("대역: 추가 insert");
      if (r.throw) throw new Error(r.throw);
      return r;
    },
    requestExtend: async () => opts.extend ?? { status: "accepted", taskId: "T1" },
  };
}
async function run(opts = {}, init, inject, remix = REMIX) {
  const mem = row(init, inject);
  const r = await handleRemixCallback(deps(mem, opts), remix, "T0");
  return { r, view: mapCallbackResult(r, remix.status), mem };
}

/** 지금 카드(components/remix/RemixCard.tsx handleSyncStatus)가 결과로 하는 일 — 소스 분기와 같은지는 아래 시험이 확인 */
const cardAction = (state) => ("error" in state && state.error ? `message:${state.error}` : state.status && state.status !== "generating" ? "refresh" : "message:not-finished");

test("웹훅 결과 표시 — 결과 7종이 공용 계약 CALLER_OUTCOMES.webhook과 같다", () => {
  assert.deepEqual(Object.keys(WEBHOOK_BY_INSERT).sort(), Object.keys(CALLER_OUTCOMES).sort());
  for (const [k, v] of Object.entries(CALLER_OUTCOMES)) assert.equal(WEBHOOK_BY_INSERT[k], v.webhook, k);
});

const INSERT_CASES = {
  ok: [{ error: null, status: 201 }],
  ok_without_lyrics_columns: [{ error: P204, status: 400 }, { error: null, status: 201 }],
  error: [{ error: { code: "23505", message: "d" }, status: 409 }],
  retry_failed: [{ error: P204, status: 400 }, { error: { code: "23505", message: "d" }, status: 409 }],
  uncertain: [{ error: null, status: 502 }],
  retry_uncertain: [{ error: P204, status: 400 }, { error: null }],
};
const MANUAL_FROM_CALLER = { completed: "completed", failed: "failed", uncertain: "uncertain" };

for (const [outcome, insert] of Object.entries(INSERT_CASES)) {
  test(`결과 7종 끝단(${outcome}) — 웹훅·수동이 공용 계약과 같고, 카드는 그대로 맞게 동작`, async () => {
    const { r, view } = await run({ insert: [...insert] });
    assert.equal(r.flow.insertOutcome, outcome);
    assert.equal(view.webhook.result, CALLER_OUTCOMES[outcome].webhook);
    assert.equal(view.webhook.ok, true);
    assert.equal(view.manual.kind, MANUAL_FROM_CALLER[CALLER_OUTCOMES[outcome].manual]);
    const expectCard = { completed: "refresh", failed: "refresh", uncertain: `message:${UNCERTAIN_SAVE_MESSAGE}` }[view.manual.kind];
    assert.equal(cardAction(view.manual.state), expectCard);
  });
}

test("완료 계열 + 연장 넘김 → 수동은 저장 중(generating), 웹훅은 saved — 연장 중이라 공용 계약의 completed보다 한 단계 앞", async () => {
  const { r, view } = await run({}, {}, {}, { ...REMIX, target_duration_seconds: 300 });
  assert.equal(r.flow.end, "extending");
  assert.deepEqual([view.manual.kind, view.manual.state, view.webhook.result], ["saving", { status: "generating" }, "saved"]);
  assert.equal(cardAction(view.manual.state), "message:not-finished");
});

test("연장 응답 불확실 → 수동은 저장 결과 불명 문구, 웹훅은 insert 결과대로 saved", async () => {
  const { r, view } = await run({ extend: { status: "uncertain" } }, {}, {}, { ...REMIX, target_duration_seconds: 300 });
  assert.equal(r.flow.end, "marker_kept");
  assert.deepEqual([view.manual.kind, view.manual.state, view.webhook.result], ["uncertain", { error: UNCERTAIN_SAVE_MESSAGE }, "saved"]);
});

test("단계별 매핑 표 — 저장 전 단계", async () => {
  const cases = [
    ["진행 중", { poll: { state: "processing" } }, undefined, undefined, REMIX, "saving", { status: "generating" }, { ok: true, result: "pending" }],
    ["조회 예외", { pollThrow: true }, undefined, undefined, REMIX, "uncertain", { error: UNCERTAIN_RETRY_MESSAGE }, { ok: true, result: "uncertain" }],
    ["곡 계약 밖", { poll: { state: "ready", tracks: [{}] } }, undefined, undefined, REMIX, "uncertain", { error: UNCERTAIN_RETRY_MESSAGE }, { ok: true, result: "uncertain" }],
    ["제공자 실패", { poll: { state: "failed", error: "x" } }, undefined, undefined, REMIX, "failed", { status: "failed" }, { ok: true, result: "failed" }],
    ["제공자 실패 표시 응답 유실", { poll: { state: "failed", error: "x" } }, undefined, { 1: "uncertain" }, REMIX, "uncertain", { error: UNCERTAIN_RETRY_MESSAGE }, { ok: true, result: "uncertain" }],
    ["남이 잡고 있음", {}, { error_message: insertingValue("T0", TB) }, undefined, REMIX, "saving", { status: "generating" }, { ok: true, result: "ignored", reason: "already processing" }],
    ["잡기 확정 거절", {}, undefined, { 0: "reject" }, REMIX, "uncertain", { error: UNCERTAIN_RETRY_MESSAGE }, { ok: true, result: "ignored", reason: "lock not applied" }],
    ["잡기 불확실", {}, undefined, { 0: "uncertain" }, REMIX, "uncertain", { error: UNCERTAIN_RETRY_MESSAGE }, { ok: true, result: "ignored", reason: "lock uncertain" }],
    ["이미 완료(늦은 콜백)", {}, { status: "completed" }, undefined, { ...REMIX, status: "completed" }, "completed", { status: "completed" }, { ok: true, result: "ignored", reason: "already processed" }],
    ["이미 실패(늦은 콜백)", {}, { status: "failed" }, undefined, { ...REMIX, status: "failed" }, "failed", { status: "failed" }, { ok: true, result: "ignored", reason: "already processed" }],
    ["토큰 이상", { token: "bad/../x" }, undefined, undefined, REMIX, "uncertain", { error: UNCERTAIN_RETRY_MESSAGE }, { ok: true, result: "ignored", reason: "snapshot mismatch" }],
  ];
  for (const [label, opts, init, inject, remix, kind, state, webhook] of cases) {
    const { view } = await run(opts, init, inject, remix);
    assert.deepEqual([view.manual.kind, view.manual.state, view.webhook], [kind, state, webhook], label);
  }
});

test("단계별 매핑 표 — 저장 흐름 안(복사 실패·승격 거절·승격 불확실·완료 갱신 불확실)", async () => {
  // 복사 실패 → 저장 0, 재확인 문구
  {
    const mem = row();
    const d = deps(mem);
    d.persist = async () => { throw new Error("복사 실패"); };
    const r = await handleRemixCallback(d, REMIX, "T0");
    assert.deepEqual(mapCallbackResult(r, "generating").manual.state, { error: UNCERTAIN_RETRY_MESSAGE });
  }
  // 승격 거절(잡기 0번째·조회 뒤 승격 1번째 갱신) → 저장 중, 웹훅 ignored
  {
    const { r, view } = await run({}, undefined, { 1: "reject" });
    assert.equal(r.flow.stage, "promote_not_applied");
    assert.deepEqual([view.manual.kind, view.webhook.reason], ["saving", "already processing"]);
  }
  // 승격 불확실 → 저장 결과 불명 문구
  {
    const { r, view } = await run({}, undefined, { 1: "applied_uncertain" });
    assert.equal(r.flow.stage, "promote_uncertain");
    assert.deepEqual([view.manual.state, view.webhook.result], [{ error: UNCERTAIN_SAVE_MESSAGE }, "uncertain"]);
  }
  // insert 성공 뒤 완료 갱신 응답 유실 → 수동은 확정하지 않음(저장 결과 불명), 웹훅은 saved
  {
    const { r, view } = await run({}, undefined, { 2: "uncertain" });
    assert.deepEqual([r.flow.insertOutcome, r.flow.end], ["ok", "unknown"]);
    assert.deepEqual([view.manual.state, view.webhook.result], [{ error: UNCERTAIN_SAVE_MESSAGE }, "saved"]);
  }
});

test("문구 계약 — 불확실 두 문구는 확정 실패·저장 중과 다르고 내부 정보(번호·토큰·표시·오류 코드)가 없음", () => {
  for (const m of [UNCERTAIN_RETRY_MESSAGE, UNCERTAIN_SAVE_MESSAGE]) {
    assert.ok(m.length > 10 && m.length < 80, m);
    for (const bad of ["task", "token", "__r", "PGRST", "42", "50", "Suno 생성에 실패", "실패했습니다"]) assert.ok(!m.includes(bad), `${m} / ${bad}`);
  }
  assert.notEqual(UNCERTAIN_RETRY_MESSAGE, UNCERTAIN_SAVE_MESSAGE);
  assert.match(UNCERTAIN_SAVE_MESSAGE, /곡이 보이면 정상 저장/);
});

test("웹훅 응답 계약 — 항상 ok:true(재전송 방지), reason은 ignored일 때만", async () => {
  const variety = [{}, { poll: { state: "processing" } }, { pollThrow: true }, { poll: { state: "failed", error: "x" } }, { insert: [{ error: null, status: 502 }] }];
  for (const opts of variety) {
    const { view } = await run(opts);
    assert.equal(view.webhook.ok, true);
    assert.equal("reason" in view.webhook, view.webhook.result === "ignored");
  }
});

test("카드 호환 — 지금 RemixCard.tsx의 분기(error → 문구, generating 아님 → 새로고침, 그 밖 → 아직)가 그대로 있다", () => {
  const src = readFileSync(new URL("../components/remix/RemixCard.tsx", import.meta.url), "utf8");
  assert.match(src, /if \(result\.error\) \{\s*setSyncError\(result\.error\);/);
  assert.match(src, /else if \(result\.status && result\.status !== "generating"\) \{\s*router\.refresh\(\);/);
  assert.match(src, /아직 Suno에서 생성이 끝나지 않았습니다/);
});
