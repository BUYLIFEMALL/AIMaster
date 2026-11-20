// 리믹스 W8 끝단 대역(2026-11-20 Master msg_f738278092fd) — W5 핵심 → 저장 흐름 → W6 매핑 → W7 표시를 하나의 메모리 행·움직이는 시계로 묶어,
// 불확실 표시가 남은 뒤 웹훅·수동 재알림이 즉시·5분 뒤·하루 뒤에 와도 중복 insert·연장·조회가 0인지, 정상 경로와 대조한다.
// 잠금 단위의 시간 경과(tests/remixSaveLock.test.mjs)·각 모듈 단위 시험과 겹치지 않게 끝단 횟수·화면만 본다. 실제 API·DB·저장소 없음.
import test from "node:test";
import assert from "node:assert/strict";
import { handleRemixCallback } from "../lib/remixCallbackCore.ts";
import { mapCallbackResult, NEUTRAL_RECHECK_MESSAGE, UNCERTAIN_SAVE_MESSAGE } from "../lib/remixCallbackView.ts";
import { remixDisplayState } from "../lib/remixDisplayState.ts";
import { isAcquirable, CasRejectedError, lockValue, STALE_MS } from "../lib/remixSaveLock.ts";
import { memoryRemixRow } from "./helpers/remixDoubles.mjs";

const T0 = Date.parse("2026-11-20T10:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;
const READY = { state: "ready", tracks: [{ id: "A1", audio_url: "https://cdn1.suno.test/a1.mp3", duration: 120 }] };
const BASE = { id: "R1", user_id: "U1", task_id: "T0", extend_hop_count: 0, mode: "cover", instrumental: false, lyrics: null, lang: "한국어", vocal_gender: null, target_duration_seconds: null };

/** 하나의 행·시계·호출 집계를 공유하는 끝단 대역 */
function world({ rowInit = {}, insertResp = { error: null, status: 201 }, extendResp = { status: "accepted", taskId: "T1" }, poll = READY } = {}) {
  const mem = memoryRemixRow({ isAcquirable, CasRejectedError }, { updated_at: new Date(T0 - 1000).toISOString(), ...rowInit });
  let clock = T0;
  let tokenN = 0;
  const counts = { poll: 0, insert: 0, extend: 0, persist: 0 };
  const deps = {
    cas: mem.cas,
    now: () => new Date(clock),
    newToken: () => `tok${String(++tokenN).padStart(5, "0")}`,
    poll: async () => { counts.poll++; return typeof poll === "function" ? poll() : poll; },
    persist: async (p) => { counts.persist++; return `https://store.test/${p}`; },
    insert: async () => { counts.insert++; if (insertResp === "throw") throw new Error("insert 연결 끊김"); return insertResp; },
    requestExtend: async () => { counts.extend++; return extendResp; },
  };
  /** 지금 행 상태로 알림 1번(웹훅이면 콜백 작업 번호, 수동이면 null) */
  const notify = async (kind, callbackTask) => {
    const snap = { ...BASE, task_id: mem.row.task_id, extend_hop_count: mem.row.extend_hop_count, status: mem.row.status, target_duration_seconds: rowInit.target ?? null };
    const r = await handleRemixCallback(deps, snap, kind === "webhook" ? (callbackTask ?? mem.row.task_id) : null);
    return { r, view: mapCallbackResult(r, snap.status), display: remixDisplayState(mem.row) };
  };
  return { mem, counts, notify, advance: (ms) => (clock += ms), setPoll: (p) => (poll = p) };
}

const LATER = [["즉시", 0], ["5분 1초 뒤", STALE_MS + 1000], ["하루 뒤", DAY]];

for (const [label, insertResp] of [["insert 응답 503", { error: null, status: 503 }], ["insert 예외", "throw"]]) {
  test(`불확실(${label}) 뒤 웹훅·수동 재알림 — 즉시·5분 뒤·하루 뒤 모두 조회·insert·연장 0, 화면은 저장 확인 필요 유지`, async () => {
    const w = world({ insertResp, rowInit: { target: 300 } });
    const first = await w.notify("webhook");
    assert.deepEqual([first.r.flow.end, w.counts.insert, w.counts.extend], ["marker_kept", 1, 0]);
    assert.equal(first.display.kind, "save_unknown");
    const base = { ...w.counts };
    for (const [when, ms] of LATER) {
      w.advance(ms);
      for (const kind of ["webhook", "manual"]) {
        const { r, view, display } = await w.notify(kind);
        assert.equal(r.stage, "acquire_lost", `${when}/${kind}`);
        assert.deepEqual([w.counts.poll, w.counts.insert, w.counts.extend, w.counts.persist], [base.poll, base.insert, base.extend, base.persist], `${when}/${kind}: 추가 호출 0`);
        assert.deepEqual([view.manual.state, display.kind, display.message], [{ error: NEUTRAL_RECHECK_MESSAGE }, "save_unknown", UNCERTAIN_SAVE_MESSAGE], `${when}/${kind}`);
      }
    }
    assert.equal(w.mem.row.status, "generating", "표시 그대로 — 자동으로 완료·실패 확정 안 함");
  });
}

test("연장 응답 불확실 뒤 재알림 — 하루가 지나도 연장 재요청 0·insert 추가 0", async () => {
  const w = world({ extendResp: { status: "uncertain" }, rowInit: { target: 300 } });
  const first = await w.notify("webhook");
  assert.deepEqual([first.r.flow.extend, w.counts.insert, w.counts.extend], ["request_uncertain", 1, 1]);
  for (const [, ms] of LATER) {
    w.advance(ms);
    for (const kind of ["webhook", "manual"]) await w.notify(kind);
  }
  assert.deepEqual([w.counts.insert, w.counts.extend, w.counts.poll], [1, 1, 1]);
  assert.equal(remixDisplayState(w.mem.row).kind, "save_unknown");
});

test("대조 — 정상 완료 뒤 재알림은 늦은 콜백으로 무시(조회 0), 화면 완료", async () => {
  const w = world();
  const first = await w.notify("webhook");
  assert.deepEqual([first.view.manual.state, first.display.kind, w.counts.insert], [{ status: "completed" }, "completed", 1]);
  for (const [, ms] of LATER) {
    w.advance(ms);
    for (const kind of ["webhook", "manual"]) {
      const { r, view } = await w.notify(kind);
      assert.equal(r.stage, "not_generating");
      assert.deepEqual(view.manual.state, { status: "completed" });
    }
  }
  assert.deepEqual([w.counts.poll, w.counts.insert], [1, 1]);
});

test("대조 — 승격 전에 멈춘 잡기 잠금은 5분 안엔 그대로, 5분 지나면 한 번만 정상 저장(insert 1)", async () => {
  const w = world({ rowInit: { error_message: lockValue("tokOLD000"), updated_at: new Date(T0).toISOString() } });
  const early = await w.notify("webhook");
  assert.deepEqual([early.r.stage, w.counts.poll, w.counts.insert], ["acquire_lost", 0, 0]);
  w.advance(STALE_MS + 1000);
  const late = await w.notify("manual");
  assert.deepEqual([late.r.stage, late.view.manual.state, late.display.kind, w.counts.insert], ["saved_flow", { status: "completed" }, "completed", 1]);
  w.advance(DAY);
  await w.notify("webhook");
  assert.equal(w.counts.insert, 1, "완료 뒤 재알림으로 다시 저장하지 않음");
});

test("대조 — 진행 중 응답 뒤 재알림은 매번 조회하고, 완료되면 그때 한 번만 저장", async () => {
  const w = world({ poll: { state: "processing" } });
  for (const kind of ["webhook", "manual", "webhook"]) {
    const { r, view } = await w.notify(kind);
    assert.deepEqual([r.stage, view.manual.state], ["processing", { status: "generating" }]);
    w.advance(60_000);
  }
  assert.deepEqual([w.counts.poll, w.counts.insert], [3, 0]);
  w.setPoll(READY);
  const done = await w.notify("webhook");
  assert.equal(done.display.kind, "completed");
  assert.deepEqual([w.counts.poll, w.counts.insert], [4, 1]);
});

test("대조 — 연장을 넘긴 뒤 옛 작업 재알림은 0, 새 작업 알림은 한 번 처리", async () => {
  const w = world({ rowInit: { target: 300 } });
  const first = await w.notify("webhook");
  assert.deepEqual([first.r.flow.end, w.mem.row.task_id, w.counts.extend], ["extending", "T1", 1]);
  assert.deepEqual([first.view.manual.state, first.display.kind, first.display.isExtending], [{ status: "generating" }, "generating", true]);
  for (const [, ms] of LATER) {
    w.advance(ms);
    const { r } = await w.notify("webhook", "T0"); // 옛 작업 번호로 온 재알림
    assert.equal(r.stage, "snapshot_mismatch");
  }
  assert.deepEqual([w.counts.poll, w.counts.insert, w.counts.extend], [1, 1, 1]);
  const next = await w.notify("webhook", "T1");
  assert.equal(next.r.stage, "saved_flow");
  assert.deepEqual([w.counts.poll, w.counts.insert], [2, 2], "새 작업 결과는 한 번 저장");
});
