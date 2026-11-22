// 리믹스 저장 흐름 W2·W3(lib/remixSaveFlow.ts, lib/remixSaveLock.ts failFromLock·extendFromInserting) 대역 시험 — 2026-11-20 Master msg_480afc5f019f.
// 메모리 리믹스 행 대역이 실제 조건부 갱신과 같은 규칙(id·task_id·hop·status·error_message 조건)으로 움직인다. 네트워크·DB·키 없음, 가사 원문 미출력.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runRemixSaveFlow, autoExtendPlan, remixAssetPath, normalizeExtendResponse, MAX_AUTO_EXTEND_HOPS, AUTO_EXTEND_TOLERANCE, EXTEND_TAIL_MARGIN_SECONDS, NO_AUDIO_MESSAGE, SAVE_FAILED_MESSAGE } from "../lib/remixSaveFlow.ts";
import { acquire, promote, finish, release, failFromLock, extendFromInserting, lockValue, insertingValue, isAcquirable, CasRejectedError } from "../lib/remixSaveLock.ts";
import { CALLER_OUTCOMES } from "./helpers/remixDoubles.mjs";

const NOW = new Date("2026-11-20T10:00:00.000Z");
const TA = "tokA-0001", TB = "tokB-0002";
const P204 = { code: "PGRST204", message: "Could not find the 'lyrics' column of 'music_track_remix_variants' in the schema cache" };

/** 메모리 리믹스 행 + CasFn. inject[n] = 'reject' | 'uncertain' | 'applied_uncertain'(적용됐지만 응답 유실) — n번째 갱신 호출에 적용 */
function memoryRow(init = {}, inject = {}) {
  const row = { id: "R1", task_id: "T0", extend_hop_count: 0, status: "generating", error_message: null, updated_at: "2026-11-20T09:59:00.000Z", ...init };
  const log = [];
  let n = 0;
  const cas = async (set, where) => {
    const idx = n++;
    const mode = inject[idx];
    log.push({ set: { ...set }, where: JSON.parse(JSON.stringify(where)) });
    if (mode === "reject") throw new CasRejectedError("42501");
    if (mode === "uncertain") throw new Error("응답 유실");
    const em = where.errorMessage;
    const emOk = "eq" in em ? row.error_message === em.eq : isAcquirable(row.error_message, row.updated_at, em.acquirable.staleBefore);
    const hit = row.id === where.id && row.task_id === where.taskId && row.extend_hop_count === where.hop && row.status === where.status && emOk;
    if (hit) Object.assign(row, set);
    if (mode === "applied_uncertain") throw new Error("적용 뒤 응답 유실");
    return hit ? 1 : 0;
  };
  return { row, log, cas };
}

function insertDouble(responses = [{ error: null, status: 201 }]) {
  const calls = [];
  let i = 0;
  const fn = async (rows) => {
    calls.push(rows.map((r) => ({ keys: Object.keys(r).sort(), lyricsLen: typeof r.lyrics === "string" ? [...r.lyrics].length : null, status: r.lyrics_status, task: r.suno_task_id })));
    const r = responses[i++];
    if (!r) throw new Error("대역: 준비되지 않은 추가 insert");
    if (r.throw) throw new Error(r.throw);
    return r;
  };
  return { fn, calls };
}

const REMIX = { id: "R1", user_id: "U1", task_id: "T0", extend_hop_count: 0, mode: "add_vocals", instrumental: false, lyrics: "회원 가사 한 줄", lang: "한국어", vocal_gender: "여성", target_duration_seconds: null };
const ITEMS = [
  { id: "A1", audio_url: "https://suno/a1.mp3", image_url: "https://suno/a1.jpg", duration: 120.4 },
  { id: "A2", audio_url: "https://suno/a2.mp3", duration: 118 },
];
const ctx = (token = TA, over = {}) => ({ id: "R1", taskId: "T0", hop: 0, token, now: () => NOW, ...over });

function deps(mem, opts = {}) {
  const ins = insertDouble(opts.insert);
  const persisted = [];
  const extendCalls = [];
  const d = {
    cas: mem.cas,
    persist: async (path, src, type) => {
      if (opts.persistThrowAt !== undefined && persisted.length === opts.persistThrowAt) throw new Error("복사 실패");
      persisted.push({ path, type });
      return `https://store/${path}`;
    },
    insert: ins.fn,
    ...(opts.extend === undefined && !("extendRaw" in opts) ? {} : {
      requestExtend: async (plan) => {
        extendCalls.push(plan);
        if ("extendRaw" in opts) return opts.extendRaw;
        if (opts.extend === "throw") throw new Error("연장 요청 실패");
        if (opts.extend === "rejected" || opts.extend === "uncertain") return { status: opts.extend };
        if (typeof opts.extend === "object") return opts.extend;
        return { status: "accepted", taskId: opts.extend };
      },
    }),
  };
  return { d, ins, persisted, extendCalls };
}

/** 잠금을 잡은 상태에서 시작(W5/W6가 이미 잡았다고 보는 계약) */
async function lockedRow(init, inject, token = TA) {
  const mem = memoryRow(init, inject);
  assert.equal(await acquire(mem.cas, ctx(token)), "ok");
  mem.log.length = 0;
  return mem;
}
const shift = (inject) => Object.fromEntries(Object.entries(inject).map(([k, v]) => [Number(k) + 1, v])); // 잡기 1회를 건너뜀
const names = (r) => r.steps.map((s) => `${s.name}:${s.result}`);

test("W3 완료 — 연장 필요 없음: 승격 → insert 1 → 완료, 행 completed·표시 비움, 곡별 가사 3칸", async () => {
  const mem = await lockedRow();
  const { d, ins, persisted } = deps(mem);
  const r = await runRemixSaveFlow(d, REMIX, ctx(), ITEMS);
  assert.deepEqual(names(r), ["promote:ok", "finish_completed:ok"]);
  assert.deepEqual([r.stage, r.insertOutcome, r.insertCalls, r.extend, r.extendRequested, r.end], ["inserted", "ok", 1, "not_needed", 0, "completed"]);
  assert.deepEqual([mem.row.status, mem.row.error_message], ["completed", null]);
  assert.equal(persisted.length, 3, "음원 2 + 커버 1, 승격 전에 복사");
  assert.equal(ins.calls[0].length, 2);
  for (const row of ins.calls[0]) {
    assert.ok(["lyrics", "lyrics_status", "suno_task_id"].every((k) => row.keys.includes(k)));
    assert.equal(row.task, "T0");
  }
});

test("W3 가사 — 반주곡은 not_applicable·가사 null, 회원 가사 원문은 결과에 없음", async () => {
  const mem = await lockedRow();
  const { d, ins } = deps(mem);
  const r = await runRemixSaveFlow(d, { ...REMIX, instrumental: true, mode: "add_instrumental", lyrics: null }, ctx(), ITEMS);
  assert.equal(r.end, "completed");
  assert.deepEqual(ins.calls[0].map((x) => [x.status, x.lyricsLen]), [["not_applicable", null], ["not_applicable", null]]);
  assert.ok(!JSON.stringify(r).includes("회원 가사"));
});

test("W3 연장 — 짧으면 유료 연장 1회 → 연장 넘기기(task_id 새 번호·hop+1·표시 비움·generating 유지)", async () => {
  const mem = await lockedRow();
  const { d, extendCalls } = deps(mem, { extend: "T1" });
  const r = await runRemixSaveFlow(d, { ...REMIX, target_duration_seconds: 200 }, ctx(), ITEMS);
  assert.deepEqual(names(r), ["promote:ok", "extend_handoff:ok"]);
  assert.deepEqual([r.extend, r.extendRequested, r.end], ["handed_off", 1, "extending"]);
  assert.deepEqual(extendCalls, [{ audioId: "A1", continueAt: 90 }], "가장 긴 곡 끝 30초 전");
  assert.deepEqual([mem.row.task_id, mem.row.extend_hop_count, mem.row.status, mem.row.error_message], ["T1", 1, "generating", null]);
});

test("중복 — 연장을 넘긴 뒤 옛 작업(T0·hop 0) 알림이 다시 와도 잡기 0행 → 저장·연장 0", async () => {
  const mem = await lockedRow();
  const first = deps(mem, { extend: "T1" });
  await runRemixSaveFlow(first.d, { ...REMIX, target_duration_seconds: 200 }, ctx(), ITEMS);
  assert.equal(await acquire(mem.cas, ctx(TB)), "lost", "옛 task_id·hop으로는 못 잡음");
  assert.equal(await promote(mem.cas, ctx(TA)), "lost", "옛 토큰 승격도 0행");
  assert.equal(await extendFromInserting(mem.cas, ctx(TA), "T9"), "lost", "같은 연장을 두 번 넘기지 못함");
  assert.equal(await finish(mem.cas, ctx(TA), "completed"), "lost", "넘긴 뒤 옛 표시로 완료하지 못함");
  assert.deepEqual([mem.row.task_id, mem.row.extend_hop_count, mem.row.status], ["T1", 1, "generating"]);
});

test("중복 — 같은 알림 두 처리(토큰 A·B): 영속 표시 뒤 B는 잡기·승격 0행, insert 총 1회", async () => {
  const mem = await lockedRow({}, {}, TA);
  assert.equal(await promote(mem.cas, ctx(TA)), "ok");
  assert.equal(await acquire(mem.cas, ctx(TB)), "lost");
  const b = deps(mem);
  const r = await runRemixSaveFlow(b.d, REMIX, ctx(TB), ITEMS);
  assert.equal(r.stage, "promote_not_applied");
  assert.equal(b.ins.calls.length, 0);
  assert.equal(mem.row.error_message, insertingValue("T0", TA), "A의 영속 표시 그대로(B의 해제는 0행)");
  assert.deepEqual(names(r), ["promote:lost", "release:lost"]);
});

for (const [label, extend] of [["예외", "throw"], ["uncertain 응답", "uncertain"], ["accepted인데 번호 없음", { status: "accepted", taskId: "" }], ["형식 이상", { status: "weird" }]]) {
  test(`연장 요청 불확실(${label}) → 완료로 확정하지 않음, 영속 표시(증거) 유지, 재요청·추가 쓰기 0`, async () => {
    const mem = await lockedRow();
    const { d, extendCalls } = deps(mem, { extend });
    const r = await runRemixSaveFlow(d, { ...REMIX, target_duration_seconds: 200 }, ctx(), ITEMS);
    assert.deepEqual(names(r), ["promote:ok"]);
    assert.deepEqual([r.extend, r.extendRequested, extendCalls.length, r.end], ["request_uncertain", 1, 1, "marker_kept"]);
    assert.deepEqual([mem.row.status, mem.row.error_message, mem.row.task_id, mem.log.length], ["generating", insertingValue("T0", TA), "T0", 1]);
  });
}

test("연장 요청 분명한 거절 → 별도로 완료 1(재요청 0)", async () => {
  const mem = await lockedRow();
  const { d, extendCalls } = deps(mem, { extend: "rejected" });
  const r = await runRemixSaveFlow(d, { ...REMIX, target_duration_seconds: 200 }, ctx(), ITEMS);
  assert.deepEqual(names(r), ["promote:ok", "finish_completed:ok"]);
  assert.deepEqual([r.extend, extendCalls.length, r.end, mem.row.status, mem.row.error_message], ["request_rejected", 1, "completed", "completed", null]);
});

test("연장 넘기기 확정 거절 → 완료로 마감 / 0행 → 더 안 씀 / 불확실 → 더 안 씀", async () => {
  {
    const mem = await lockedRow({}, shift({ 1: "reject" }));
    const r = await runRemixSaveFlow(deps(mem, { extend: "T1" }).d, { ...REMIX, target_duration_seconds: 200 }, ctx(), ITEMS);
    assert.deepEqual(names(r), ["promote:ok", "extend_handoff:rejected", "finish_completed:ok"]);
    assert.deepEqual([r.extend, mem.row.status, mem.row.task_id], ["handoff_rejected", "completed", "T0"]);
  }
  for (const [mode, label] of [["uncertain", "handoff_uncertain"], ["applied_uncertain", "handoff_uncertain"]]) {
    const mem = await lockedRow({}, shift({ 1: mode }));
    const r = await runRemixSaveFlow(deps(mem, { extend: "T1" }).d, { ...REMIX, target_duration_seconds: 200 }, ctx(), ITEMS);
    assert.deepEqual(names(r), ["promote:ok", "extend_handoff:uncertain"], mode);
    assert.equal(r.extend, label);
    assert.equal(mem.log.length, 2, `${mode}: 승격·넘기기 2번 뒤 쓰기 0`);
  }
  {
    const mem = await lockedRow();
    const d = deps(mem, { extend: "T1" }).d;
    const realCas = d.cas;
    d.cas = async (set, where) => { if (set.task_id) { mem.row.error_message = "__other"; } return realCas(set, where); };
    const r = await runRemixSaveFlow(d, { ...REMIX, target_duration_seconds: 200 }, ctx(), ITEMS);
    assert.deepEqual(names(r), ["promote:ok", "extend_handoff:lost"]);
    assert.equal(r.extend, "handoff_lost");
  }
});

test("insert 확정 실패(403/42501) → 실패 덮기 1, 연장 요청 0", async () => {
  const mem = await lockedRow();
  const { d, extendCalls } = deps(mem, { insert: [{ error: { code: "42501", message: "x" }, status: 403 }], extend: "T1" });
  const r = await runRemixSaveFlow(d, { ...REMIX, target_duration_seconds: 200 }, ctx(), ITEMS);
  assert.deepEqual(names(r), ["promote:ok", "finish_failed:ok"]);
  assert.deepEqual([r.insertOutcome, extendCalls.length, mem.row.status, mem.row.error_message], ["error", 0, "failed", SAVE_FAILED_MESSAGE]);
});

for (const [label, insert, outcome] of [
  ["첫 insert 503+PGRST204", [{ error: P204, status: 503 }], "uncertain"],
  ["첫 insert 400/EDGE1", [{ error: { code: "EDGE1", message: "e" }, status: 400 }], "uncertain"],
  ["첫 insert 예외", [{ throw: "timeout" }], "uncertain"],
  ["재시도 504", [{ error: P204, status: 400 }, { error: { code: "", message: "gw" }, status: 504 }], "retry_uncertain"],
  ["재시도 404/PGRST999", [{ error: P204, status: 400 }, { error: { code: "PGRST999", message: "e" }, status: 404 }], "retry_uncertain"],
]) {
  test(`insert 불확실(${label}) → 완료·실패 덮기·해제·연장 0, 영속 표시 유지`, async () => {
    const mem = await lockedRow();
    const { d, extendCalls } = deps(mem, { insert, extend: "T1" });
    const r = await runRemixSaveFlow(d, { ...REMIX, target_duration_seconds: 200 }, ctx(), ITEMS);
    assert.deepEqual(names(r), ["promote:ok"]);
    assert.deepEqual([r.insertOutcome, r.end, extendCalls.length, mem.log.length], [outcome, "marker_kept", 0, 1]);
    assert.deepEqual([mem.row.status, mem.row.error_message], ["generating", insertingValue("T0", TA)]);
  });
}

test("승격 0행·확정 거절 → 해제 시도·insert 0 / 승격 불확실 → 해제 0·insert 0", async () => {
  for (const [inject, expectSteps] of [[{ 0: "reject" }, ["promote:rejected", "release:ok"]], [{ 0: "uncertain" }, ["promote:uncertain"]], [{ 0: "applied_uncertain" }, ["promote:uncertain"]]]) {
    const mem = await lockedRow({}, shift(inject));
    const { d, ins, persisted } = deps(mem);
    const r = await runRemixSaveFlow(d, REMIX, ctx(), ITEMS);
    assert.deepEqual(names(r), expectSteps, JSON.stringify(inject));
    assert.equal(ins.calls.length, 0);
    assert.equal(persisted.length, 3, "복사는 승격 전에 이미 끝남");
  }
});

test("파일 복사 예외 → 내 잡기 잠금 해제, 승격·insert 0", async () => {
  const mem = await lockedRow();
  const { d, ins } = deps(mem, { persistThrowAt: 1 });
  const r = await runRemixSaveFlow(d, REMIX, ctx(), ITEMS);
  assert.deepEqual(names(r), ["release:ok"]);
  assert.deepEqual([r.stage, r.end, ins.calls.length, mem.row.error_message], ["persist_error", "lock_released", 0, null]);
});

test("저장할 곡 0개 → 승격 전 확정 실패(내 잡기 잠금일 때만), insert 0", async () => {
  const mem = await lockedRow();
  const { d, ins } = deps(mem);
  const r = await runRemixSaveFlow(d, REMIX, ctx(), [{ id: "A1" }]);
  assert.deepEqual(names(r), ["fail_from_lock:ok"]);
  assert.deepEqual([r.stage, mem.row.status, mem.row.error_message, ins.calls.length], ["no_audio", "failed", NO_AUDIO_MESSAGE, 0]);
});

test("W2 토큰 일치 — failFromLock은 내 잡기 잠금만, 영속 표시·남의 잠금은 0행 / extendFromInserting은 내 영속 표시만", async () => {
  const mem = await lockedRow({}, {}, TA);
  assert.equal(await failFromLock(mem.cas, ctx(TB), "x"), "lost", "남의 잠금");
  assert.equal(await extendFromInserting(mem.cas, ctx(TA), "T1"), "lost", "승격 전(잡기 잠금)에는 넘기지 못함");
  assert.equal(await promote(mem.cas, ctx(TA)), "ok");
  assert.equal(await failFromLock(mem.cas, ctx(TA), "x"), "lost", "승격 뒤에는 실패 덮기를 failFromLock으로 못 함");
  assert.equal(await release(mem.cas, ctx(TA)), "lost", "영속 표시는 해제 불가");
  assert.equal(await extendFromInserting(mem.cas, ctx(TB), "T1"), "lost", "남의 영속 표시");
  assert.equal(await extendFromInserting(mem.cas, ctx(TA), "T1"), "ok");
  assert.deepEqual(mem.log.at(-1).where.errorMessage, { eq: insertingValue("T0", TA) });
  assert.deepEqual(Object.keys(mem.log.at(-1).set).sort(), ["error_message", "extend_hop_count", "task_id", "updated_at"]);
  const m2 = await lockedRow();
  assert.equal(await failFromLock(m2.cas, ctx(TA), "x"), "ok");
  assert.deepEqual(m2.log.at(-1).where.errorMessage, { eq: lockValue(TA) });
});

test("단계별 허용 쓰기 표 — 결과 7종 공용 계약(CALLER_OUTCOMES)과 끝 상태·연장 허용이 같다", async () => {
  const cases = {
    ok: [{ error: null, status: 201 }],
    ok_without_lyrics_columns: [{ error: P204, status: 400 }, { error: null, status: 201 }],
    error: [{ error: { code: "23505", message: "d" }, status: 409 }],
    retry_failed: [{ error: P204, status: 400 }, { error: { code: "23505", message: "d" }, status: 409 }],
    uncertain: [{ error: null, status: 502 }],
    retry_uncertain: [{ error: P204, status: 400 }, { error: null }],
  };
  const endByStatus = { completed: ["completed", "extending"], failed: ["failed"], "generating+__rins__": ["marker_kept"] };
  for (const [outcome, insert] of Object.entries(cases)) {
    for (const target of [null, 200]) {
      const mem = await lockedRow();
      const { d, extendCalls } = deps(mem, { insert, extend: "T1" });
      const r = await runRemixSaveFlow(d, { ...REMIX, target_duration_seconds: target }, ctx(), ITEMS);
      const contract = CALLER_OUTCOMES[outcome];
      assert.equal(r.insertOutcome, outcome);
      assert.ok(endByStatus[contract.remixStatus].includes(r.end), `${outcome}/${target}: ${r.end}`);
      assert.equal(extendCalls.length > 0, contract.extendAllowed && target === 200, `${outcome}/${target} 연장 요청`);
      const allowed = contract.extendAllowed ? ["promote", "finish_completed", "extend_handoff"] : contract.remixStatus === "failed" ? ["promote", "finish_failed"] : ["promote"];
      for (const s of r.steps) assert.ok(allowed.includes(s.name), `${outcome}: ${s.name} 허용 안 됨`);
    }
  }
});

test("자동 연장 판단 — 횟수·비율은 remixSync.ts, 지점은 tracks.ts와 같게", () => {
  const src = readFileSync(new URL("../lib/remixSync.ts", import.meta.url), "utf8");
  assert.match(src, new RegExp(`MAX_AUTO_EXTEND_HOPS = ${MAX_AUTO_EXTEND_HOPS};`));
  assert.match(src, new RegExp(`AUTO_EXTEND_TOLERANCE = ${AUTO_EXTEND_TOLERANCE};`));
  // v1.62: 이어 붙일 지점은 실제 호출로 확인된 일반 곡 연장(lib/actions/tracks.ts)과 같게(옛 remixSync의 3초는 실패한 값)
  const trackSrc = readFileSync(new URL("../lib/actions/tracks.ts", import.meta.url), "utf8");
  assert.equal(EXTEND_TAIL_MARGIN_SECONDS, 30);
  assert.ok(trackSrc.includes(`EXTEND_TAIL_MARGIN_SECONDS = ${EXTEND_TAIL_MARGIN_SECONDS};`));
  for (const [dur, want] of [[181, 151], [61, 31], [60, 30], [45, 23], [1, 1]]) {
    assert.equal(autoExtendPlan({ target_duration_seconds: 300, extend_hop_count: 0 }, [{ suno_audio_id: "A1", duration_seconds: dur }]).continueAt, want, `${dur}초`);
  }
  const rows = [{ suno_audio_id: "A1", duration_seconds: 100 }, { suno_audio_id: "A2", duration_seconds: 90 }];
  assert.equal(autoExtendPlan({ target_duration_seconds: null, extend_hop_count: 0 }, rows), null);
  assert.equal(autoExtendPlan({ target_duration_seconds: 200, extend_hop_count: 3 }, rows), null, "상한");
  assert.equal(autoExtendPlan({ target_duration_seconds: 111, extend_hop_count: 0 }, rows), null, "90% 이상");
  assert.deepEqual(autoExtendPlan({ target_duration_seconds: 112, extend_hop_count: 0 }, rows), { audioId: "A1", continueAt: 70 });
  assert.equal(autoExtendPlan({ target_duration_seconds: 200, extend_hop_count: 0 }, [{ suno_audio_id: null, duration_seconds: 100 }]), null, "번호 없는 곡은 연장 안 함");
  assert.deepEqual(autoExtendPlan({ target_duration_seconds: 200, extend_hop_count: 0 }, [{ suno_audio_id: "A1", duration_seconds: 2 }]), { audioId: "A1", continueAt: 1 });
});

test("스냅샷 불일치(id·task_id·hop·토큰 형식) → 파일·DB·insert·유료 호출 0", async () => {
  const bad = [
    [{ ...REMIX, id: "R2" }, ctx()],
    [{ ...REMIX, task_id: "T9" }, ctx()],
    [{ ...REMIX, extend_hop_count: 1 }, ctx()],
    [REMIX, ctx("a/../b")],
    [REMIX, ctx("short")],
  ];
  for (const [remix, c] of bad) {
    const mem = await lockedRow();
    const { d, ins, persisted, extendCalls } = deps(mem, { extend: "T1" });
    const r = await runRemixSaveFlow(d, { ...remix, target_duration_seconds: 200 }, c, ITEMS);
    assert.deepEqual([r.stage, r.steps.length, mem.log.length, persisted.length, ins.calls.length, extendCalls.length], ["snapshot_mismatch", 0, 0, 0, 0, 0], JSON.stringify(c.token));
  }
});

test("격리 경로 — 경로에 처리 토큰이 들어가 같은 리믹스·hop이라도 처리마다 다른 파일", () => {
  assert.equal(remixAssetPath("U1", "R1", 0, TA, 1, "mp3"), "U1/remix/R1/h0-tokA-0001-1.mp3");
  assert.notEqual(remixAssetPath("U1", "R1", 0, TA, 0, "mp3"), remixAssetPath("U1", "R1", 0, TB, 0, "mp3"));
});

test("늦은 writer — 잠금이 만료돼 B가 넘겨받은 뒤 옛 소유자 A가 이어 달려도 B의 기존·새 파일을 덮지 않고 insert·DB 쓰기 0", async () => {
  // 덮어쓰기 금지 저장소 대역: 같은 경로를 두 번 쓰면 실패(시험이 잡음)
  const store = new Map();
  const persistInto = (owner) => async (path) => {
    assert.ok(!store.has(path), `덮어쓰기 시도: ${path}`);
    store.set(path, owner);
    return `https://store/${path}`;
  };
  // A가 잡음 → 시간이 지나 만료 → B가 잡고 저장·완료까지
  const mem = memoryRow({ error_message: lockValue(TA), updated_at: "2026-11-20T09:00:00.000Z" });
  assert.equal(await acquire(mem.cas, ctx(TB)), "ok", "만료된 A 잠금을 B가 넘겨받음");
  const insB = insertDouble();
  const rB = await runRemixSaveFlow({ cas: mem.cas, persist: persistInto("B"), insert: insB.fn }, REMIX, ctx(TB), ITEMS);
  assert.equal(rB.end, "completed");
  const bPaths = [...store.keys()];
  // 늦게 도착한 A가 같은 결과로 이어서 달림(B 완료 뒤)
  const insA = insertDouble();
  const before = mem.log.length;
  const rA = await runRemixSaveFlow({ cas: mem.cas, persist: persistInto("A"), insert: insA.fn }, REMIX, ctx(TA), ITEMS);
  assert.equal(insA.calls.length, 0, "A insert 0");
  assert.deepEqual(names(rA), ["promote:lost", "release:lost"], "A의 DB 쓰기는 모두 0행");
  assert.ok(mem.log.slice(before).every((l) => l.where.errorMessage.eq === lockValue(TA)), "A는 자기 토큰 조건으로만 시도");
  for (const p of bPaths) assert.equal(store.get(p), "B", "B 파일 그대로");
  const aPaths = [...store.keys()].filter((p) => store.get(p) === "A");
  assert.ok(aPaths.length > 0 && aPaths.every((p) => p.includes(TA) && !bPaths.includes(p)), "A 파일은 A 토큰 경로에만(나중 30일 정리 대상)");
  assert.deepEqual([mem.row.status, mem.row.error_message], ["completed", null]);
  // B가 아직 진행 중일 때 A가 끼어드는 경우(B 승격 뒤)도 같은 결과
  const mem2 = memoryRow({ error_message: lockValue(TA), updated_at: "2026-11-20T09:00:00.000Z" });
  assert.equal(await acquire(mem2.cas, ctx(TB)), "ok");
  assert.equal(await promote(mem2.cas, ctx(TB)), "ok");
  store.clear();
  const insA2 = insertDouble();
  const rA2 = await runRemixSaveFlow({ cas: mem2.cas, persist: persistInto("A"), insert: insA2.fn }, REMIX, ctx(TA), ITEMS);
  assert.equal(insA2.calls.length, 0);
  assert.equal(rA2.stage, "promote_not_applied");
  assert.equal(mem2.row.error_message, insertingValue("T0", TB), "B의 영속 표시 그대로");
  assert.ok([...store.keys()].every((p) => p.includes(TA)), "A 파일은 A 토큰 경로에만");
});

// 제공자 응답 경계(2026-11-20 Master msg_e73e9693c3fb) — 형식 모름(unknown)으로 받아 정규화
const UNCERTAIN_RAW = [
  ["null", null], ["undefined", undefined], ["빈 문자열", ""], ["문자열 accepted", "accepted"], ["숫자", 1], ["배열", [{ status: "accepted", taskId: "T1" }]],
  ["빈 객체", {}], ["status 없음", { taskId: "T1" }], ["대문자 status", { status: "ACCEPTED", taskId: "T1" }],
  ["번호 없음", { status: "accepted" }], ["번호 null", { status: "accepted", taskId: null }], ["번호 undefined", { status: "accepted", taskId: undefined }],
  ["번호 빈 문자열", { status: "accepted", taskId: "" }], ["번호 공백", { status: "accepted", taskId: "   " }], ["번호 앞 공백", { status: "accepted", taskId: " T1" }],
  ["번호 뒤 줄바꿈", { status: "accepted", taskId: "T1\n" }], ["번호 중간 공백", { status: "accepted", taskId: "T 1" }], ["번호 제어 문자", { status: "accepted", taskId: "T\u00001" }],
  ["번호 숫자", { status: "accepted", taskId: 123 }], ["번호 배열", { status: "accepted", taskId: ["T1"] }], ["번호 129자", { status: "accepted", taskId: "x".repeat(129) }],
  ["status uncertain", { status: "uncertain", taskId: "T1" }],
];

test("경계 정규화 — 성공·거절 계약 보존, 그 밖 22종은 uncertain", () => {
  assert.deepEqual(normalizeExtendResponse({ status: "accepted", taskId: "T1" }), { status: "accepted", taskId: "T1" });
  assert.deepEqual(normalizeExtendResponse({ status: "accepted", taskId: "x".repeat(128), extra: 1 }), { status: "accepted", taskId: "x".repeat(128) });
  assert.deepEqual(normalizeExtendResponse({ status: "rejected" }), { status: "rejected" });
  assert.deepEqual(normalizeExtendResponse({ status: "rejected", taskId: "T1" }), { status: "rejected" }, "거절은 번호가 있어도 거절");
  for (const [label, raw] of UNCERTAIN_RAW) assert.deepEqual(normalizeExtendResponse(raw), { status: "uncertain" }, label);
});

for (const [label, raw] of UNCERTAIN_RAW) {
  test(`흐름 — 연장 응답 ${label} → 표시 유지, 추가 DB·연장 0`, async () => {
    const mem = await lockedRow();
    const { d, extendCalls } = deps(mem, { extendRaw: raw });
    const r = await runRemixSaveFlow(d, { ...REMIX, target_duration_seconds: 200 }, ctx(), ITEMS);
    assert.deepEqual(names(r), ["promote:ok"]);
    assert.deepEqual([r.extend, r.extendRequested, extendCalls.length, r.end], ["request_uncertain", 1, 1, "marker_kept"]);
    assert.deepEqual([mem.row.status, mem.row.error_message, mem.row.task_id, mem.row.extend_hop_count, mem.log.length], ["generating", insertingValue("T0", TA), "T0", 0, 1]);
  });
}

test("흐름 — 원본 응답 accepted·rejected는 기존 계약 그대로(넘기기 1 / 완료 1)", async () => {
  const a = await lockedRow();
  const ra = await runRemixSaveFlow(deps(a, { extendRaw: { status: "accepted", taskId: "T1" } }).d, { ...REMIX, target_duration_seconds: 200 }, ctx(), ITEMS);
  assert.deepEqual([names(ra), ra.end, a.row.task_id], [["promote:ok", "extend_handoff:ok"], "extending", "T1"]);
  const b = await lockedRow();
  const rb = await runRemixSaveFlow(deps(b, { extendRaw: { status: "rejected" } }).d, { ...REMIX, target_duration_seconds: 200 }, ctx(), ITEMS);
  assert.deepEqual([names(rb), rb.end, b.row.status], [["promote:ok", "finish_completed:ok"], "completed", "completed"]);
});
