// 리믹스 콜백 핵심 W5(lib/remixCallbackCore.ts) 모의 시험 — 2026-11-20 Master msg_f156f6c4ecf5. 네트워크·DB·키 없음.
// 저장 흐름 내부(insert 판정·연장)는 remixSaveFlow.test.mjs가 이미 다루므로 여기서는 W5 순서·스냅샷·토큰·조회 결과별 허용 쓰기·표시 보존만 본다.
import test from "node:test";
import assert from "node:assert/strict";
import { handleRemixCallback, normalizePoll, validateTrack, isHttpsUrl, PROVIDER_FAILED_FALLBACK, PROVIDER_MESSAGE_MAX } from "../lib/remixCallbackCore.ts";
import { isAcquirable, CasRejectedError, lockValue, insertingValue, LEGACY_LOCK } from "../lib/remixSaveLock.ts";
import { memoryRemixRow } from "./helpers/remixDoubles.mjs";

const NOW = new Date("2026-11-20T10:00:00.000Z");
const TA = "tokA-0001", TB = "tokB-0002";
const REMIX = { id: "R1", user_id: "U1", task_id: "T0", extend_hop_count: 0, status: "generating", mode: "cover", instrumental: false, lyrics: null, lang: "한국어", vocal_gender: null, target_duration_seconds: null };
const READY = { state: "ready", tracks: [{ id: "A1", audio_url: "https://cdn1.suno.test/a1.mp3", duration: 120 }] };
const row = (init, inject) => memoryRemixRow({ isAcquirable, CasRejectedError }, init, inject);

function deps(mem, opts = {}) {
  const polls = [];
  const inserts = [];
  const persisted = [];
  const extendCalls = [];
  const tokens = opts.tokens ?? [TA];
  let ti = 0;
  return {
    polls,
    inserts,
    persisted,
    extendCalls,
    d: {
      cas: mem.cas,
      now: () => NOW,
      newToken: () => tokens[Math.min(ti++, tokens.length - 1)],
      poll: async (taskId) => {
        polls.push(taskId);
        if (opts.pollThrow) throw new Error("조회 실패");
        return "poll" in opts ? opts.poll : READY;
      },
      persist: async (path) => { persisted.push(path); return `https://store/${path}`; },
      requestExtend: async (plan) => { extendCalls.push(plan); return { status: "accepted", taskId: "T1" }; },
      insert: async (rows) => { inserts.push(rows.length); return { error: null, status: 201 }; },
      ...(opts.failMessage ? { failMessage: opts.failMessage } : {}),
    },
  };
}
const names = (r) => r.steps.map((s) => `${s.name}:${s.result}`);

for (const [label, cbTask] of [["웹훅", "T0"], ["수동", null]]) {
  test(`${label} — 완료: 잡기 → 조회 1 → 저장 흐름 완료, 웹훅·수동 같은 순서`, async () => {
    const mem = row();
    const { d, polls, inserts } = deps(mem);
    const r = await handleRemixCallback(d, REMIX, cbTask);
    assert.deepEqual([r.stage, names(r), r.pollCalls, polls, inserts], ["saved_flow", ["acquire:ok"], 1, ["T0"], [1]]);
    assert.equal(r.flow.end, "completed");
    assert.deepEqual([mem.row.status, mem.row.error_message], ["completed", null]);
  });
  test(`${label} — 진행 중: 내 잡기 잠금 해제 1, insert 0`, async () => {
    const mem = row();
    const { d, inserts } = deps(mem, { poll: { state: "processing" } });
    const r = await handleRemixCallback(d, REMIX, cbTask);
    assert.deepEqual([r.stage, names(r), inserts.length, mem.row.error_message, mem.row.status], ["processing", ["acquire:ok", "release:ok"], 0, null, "generating"]);
    assert.deepEqual(mem.log.at(-1).where.errorMessage, { eq: lockValue(TA) });
  });
  test(`${label} — 제공자 실패: 승격 전 실패 표시 1(내 잡기 잠금 조건), insert 0`, async () => {
    const mem = row();
    const { d, inserts } = deps(mem, { poll: { state: "failed", error: "SENSITIVE_WORD_ERROR" }, failMessage: (m) => `안내: ${m}` });
    const r = await handleRemixCallback(d, REMIX, cbTask);
    assert.deepEqual([r.stage, names(r), inserts.length], ["provider_failed", ["acquire:ok", "fail_from_lock:ok"], 0]);
    assert.deepEqual([mem.row.status, mem.row.error_message], ["failed", "안내: SENSITIVE_WORD_ERROR"]);
    assert.deepEqual(mem.log.at(-1).where.errorMessage, { eq: lockValue(TA) });
  });
}

test("조회 불확실(예외) → 해제 1, insert 0, 실패 표시 0", async () => {
  const mem = row();
  const { d, inserts } = deps(mem, { pollThrow: true });
  const r = await handleRemixCallback(d, REMIX, "T0");
  assert.deepEqual([r.stage, names(r), r.pollCalls, inserts.length, mem.row.status, mem.row.error_message], ["poll_uncertain", ["acquire:ok", "release:ok"], 1, 0, "generating", null]);
});

for (const [label, raw] of [["null", null], ["undefined", undefined], ["문자열", "ready"], ["배열", [READY]], ["빈 객체", {}], ["모르는 state", { state: "weird" }], ["ready 곡 0개", { state: "ready", tracks: [] }], ["ready 곡 없음", { state: "ready" }], ["ready 곡이 문자열", { state: "ready", tracks: ["a"] }], ["ready 곡 null", { state: "ready", tracks: [null] }]]) {
  test(`조회 형식 이상(${label}) → 해제 1, insert 0`, async () => {
    const mem = row();
    const { d, inserts } = deps(mem, { poll: raw });
    const r = await handleRemixCallback(d, REMIX, "T0");
    assert.deepEqual([r.stage, names(r), inserts.length, mem.row.error_message], ["poll_uncertain", ["acquire:ok", "release:ok"], 0, null]);
  });
}

test("스냅샷 — 콜백 작업 번호 불일치·토큰 형식 이상·행 task_id 없음 → 잡기·조회·쓰기 0", async () => {
  for (const [remix, cb, tokens] of [[REMIX, "T9", [TA]], [REMIX, "T0", ["bad/../x"]], [REMIX, null, ["short"]], [{ ...REMIX, task_id: "" }, null, [TA]]]) {
    const mem = row();
    const { d, polls, inserts } = deps(mem, { tokens });
    const r = await handleRemixCallback(d, remix, cb);
    assert.deepEqual([r.stage, r.steps.length, mem.log.length, polls.length, inserts.length], ["snapshot_mismatch", 0, 0, 0, 0], JSON.stringify([cb, tokens]));
  }
});

test("스냅샷 — 행이 이미 completed·failed면 아무것도 안 함(늦은 콜백)", async () => {
  for (const status of ["completed", "failed"]) {
    const mem = row({ status });
    const { d, polls } = deps(mem);
    const r = await handleRemixCallback(d, { ...REMIX, status }, "T0");
    assert.deepEqual([r.stage, mem.log.length, polls.length], ["not_generating", 0, 0]);
  }
});

test("스냅샷 vs 실제 행 — 스냅샷은 generating인데 행 task_id가 이미 바뀌었으면(연장 넘김) 잡기 0행 → 조회·쓰기 0", async () => {
  const mem = row({ task_id: "T1", extend_hop_count: 1 });
  const { d, polls } = deps(mem);
  const r = await handleRemixCallback(d, REMIX, "T0");
  assert.deepEqual([r.stage, names(r), polls.length, mem.row.task_id], ["acquire_lost", ["acquire:lost"], 0, "T1"]);
});

test("알려진 표시 보존 — 남의 영속 표시·남의 신규 잡기 잠금·신규 기존 잠금·모르는 내부 표시는 그대로, 조회 0", async () => {
  for (const marker of [insertingValue("T0", TB), lockValue(TB), LEGACY_LOCK, "__foo"]) {
    const mem = row({ error_message: marker, updated_at: "2026-11-20T09:59:00.000Z" });
    const { d, polls, inserts } = deps(mem);
    const r = await handleRemixCallback(d, REMIX, "T0");
    assert.deepEqual([r.stage, names(r), polls.length, inserts.length, mem.row.error_message], ["acquire_lost", ["acquire:lost"], 0, 0, marker], marker);
  }
  // 영속 표시는 오래돼도 잡지 않음 / 만료된 잡기 잠금·기존 잠금은 넘겨받음
  const old = "2026-11-20T09:00:00.000Z";
  const keep = row({ error_message: insertingValue("T0", TB), updated_at: old });
  assert.equal((await handleRemixCallback(deps(keep).d, REMIX, "T0")).stage, "acquire_lost");
  for (const marker of [lockValue(TB), LEGACY_LOCK]) {
    const mem = row({ error_message: marker, updated_at: old });
    const r = await handleRemixCallback(deps(mem).d, REMIX, "T0");
    assert.equal(r.stage, "saved_flow", `만료 ${marker}`);
  }
});

test("잡기 확정 거절·불확실(적용 뒤 유실 포함) → 조회 0, 해제 0", async () => {
  for (const [inject, stage] of [[{ 0: "reject" }, "acquire_not_applied"], [{ 0: "uncertain" }, "acquire_uncertain"], [{ 0: "applied_uncertain" }, "acquire_uncertain"]]) {
    const mem = row({}, inject);
    const { d, polls } = deps(mem);
    const r = await handleRemixCallback(d, REMIX, "T0");
    assert.deepEqual([r.stage, r.steps.length, polls.length, mem.log.length], [stage, 1, 0, 1], JSON.stringify(inject));
  }
});

test("진행 중 해제 응답 유실 → 더 쓰지 않음(해제 1번 시도뿐)", async () => {
  const mem = row({}, { 1: "uncertain" });
  const r = await handleRemixCallback(deps(mem, { poll: { state: "processing" } }).d, REMIX, "T0");
  assert.deepEqual([names(r), mem.log.length], [["acquire:ok", "release:uncertain"], 2]);
});

test("중복 — 같은 알림 두 개가 동시에 와도 잡기 하나만, 조회 1·insert 1", async () => {
  const mem = row();
  const a = deps(mem, { tokens: [TA] });
  const b = deps(mem, { tokens: [TB] });
  const [ra, rb] = await Promise.all([handleRemixCallback(a.d, REMIX, "T0"), handleRemixCallback(b.d, REMIX, "T0")]);
  assert.deepEqual([ra.stage, rb.stage].sort(), ["acquire_lost", "saved_flow"]);
  assert.equal(a.polls.length + b.polls.length, 1);
  assert.equal(a.inserts.length + b.inserts.length, 1);
  // 끝난 뒤 같은 알림이 또 오면(스냅샷이 아직 generating이라도) 잡기 0행
  const c = deps(mem, { tokens: ["tokC-0003"] });
  const rc = await handleRemixCallback(c.d, REMIX, "T0");
  assert.deepEqual([rc.stage, c.polls.length], ["acquire_lost", 0]);
});

test("normalizePoll — 실패 문구 정리(공백·문자열 아님 → 기본 문구, 길이 상한), processing·ready 그대로", () => {
  assert.deepEqual(normalizePoll({ state: "processing" }), { state: "processing" });
  assert.deepEqual(normalizePoll({ state: "failed" }), { state: "failed", error: PROVIDER_FAILED_FALLBACK });
  assert.deepEqual(normalizePoll({ state: "failed", error: "   " }), { state: "failed", error: PROVIDER_FAILED_FALLBACK });
  assert.deepEqual(normalizePoll({ state: "failed", error: 42 }), { state: "failed", error: PROVIDER_FAILED_FALLBACK });
  assert.equal([...normalizePoll({ state: "failed", error: "가".repeat(PROVIDER_MESSAGE_MAX + 10) }).error].length, PROVIDER_MESSAGE_MAX);
  assert.deepEqual(normalizePoll(READY), READY);
});

// 제공자 결과 곡 계약(2026-11-20 Master msg_7e6fba899bc3, Mac msg_d28c597a9e87)
const OK = "https://cdn1.suno.test/a1.mp3";
const OUT_OF_CONTRACT = [
  ["빈 객체", [{}]],
  ["숫자 audio_url", [{ id: "A1", audio_url: 123 }]],
  ["빈 audio_url", [{ id: "A1", audio_url: "" }]],
  ["http 주소", [{ id: "A1", audio_url: "http://suno/a1.mp3" }]],
  ["공백 든 주소", [{ id: "A1", audio_url: "https://cdn1.suno.test/a 1.mp3" }]],
  ["음원 둘 다 null", [{ id: "A1", audio_url: null, stream_audio_url: null }]],
  ["숫자 stream_audio_url", [{ id: "A1", stream_audio_url: 1 }]],
  ["숫자 image_url", [{ id: "A1", audio_url: OK, image_url: 5 }]],
  ["문자열 duration", [{ id: "A1", audio_url: OK, duration: "120" }]],
  ["음수 duration", [{ id: "A1", audio_url: OK, duration: -1 }]],
  ["NaN duration", [{ id: "A1", audio_url: OK, duration: NaN }]],
  ["무한 duration", [{ id: "A1", audio_url: OK, duration: Infinity }]],
  ["빈 id", [{ id: "", audio_url: OK }]],
  ["공백 든 id", [{ id: "A 1", audio_url: OK }]],
  ["숫자 id", [{ id: 7, audio_url: OK }]],
  ["숫자 title", [{ id: "A1", audio_url: OK, title: 5 }]],
  ["객체 prompt", [{ id: "A1", audio_url: OK, prompt: {} }]],
  ["정상 + 계약 밖 섞임", [{ id: "A1", audio_url: OK, duration: 120 }, {}]],
];

for (const [label, tracks] of OUT_OF_CONTRACT) {
  test(`곡 계약 밖(${label}) → 조회 불확실: 실패 확정·파일·insert·연장 0, 자기 잡기 잠금만 조건부 해제`, async () => {
    const mem = row();
    const { d, inserts, persisted, extendCalls } = deps(mem, { poll: { state: "ready", tracks } });
    const r = await handleRemixCallback(d, { ...REMIX, target_duration_seconds: 300 }, "T0");
    assert.deepEqual([r.stage, names(r), persisted.length, inserts.length, extendCalls.length], ["poll_uncertain", ["acquire:ok", "release:ok"], 0, 0, 0]);
    assert.deepEqual(mem.log.at(-1).where.errorMessage, { eq: lockValue(TA) }, "해제는 내 잡기 잠금 조건");
    assert.deepEqual([mem.row.status, mem.row.error_message], ["generating", null]);
    assert.equal(normalizePoll({ state: "ready", tracks }).state, "uncertain");
  });
}

test("곡 계약 — 정상 필수만·stream만·선택 필드 전부·선택 null은 ready, 모르는 칸은 넘기지 않음", () => {
  assert.deepEqual(validateTrack({ audio_url: OK }), { audio_url: OK });
  assert.deepEqual(validateTrack({ stream_audio_url: OK }), { stream_audio_url: OK });
  assert.deepEqual(
    validateTrack({ id: "A1", audio_url: OK, stream_audio_url: OK, image_url: "https://cdn1.suno.test/a1.jpg", duration: 0, title: "제목", prompt: "가사", extra: { x: 1 } }),
    { id: "A1", audio_url: OK, stream_audio_url: OK, image_url: "https://cdn1.suno.test/a1.jpg", duration: 0, prompt: "가사" },
  );
  assert.deepEqual(validateTrack({ id: null, audio_url: OK, image_url: null, duration: null, title: null, prompt: undefined }), { audio_url: OK });
  assert.equal(normalizePoll({ state: "ready", tracks: [{ audio_url: OK, secret: "x" }] }).tracks[0].secret, undefined);
});

test("분리 회귀 — 정상 곡 / 선택 필드 null / 빈 배열 / 정상 제공자 실패가 각각 다른 길로", async () => {
  const run = async (poll) => {
    const mem = row();
    const x = deps(mem, { poll });
    const r = await handleRemixCallback(x.d, REMIX, "T0");
    return { stage: r.stage, steps: names(r), persisted: x.persisted.length, inserts: x.inserts.length, end: mem.row.status };
  };
  assert.deepEqual(await run({ state: "ready", tracks: [{ id: "A1", audio_url: OK, image_url: "https://cdn1.suno.test/a1.jpg", duration: 120 }] }), { stage: "saved_flow", steps: ["acquire:ok"], persisted: 2, inserts: 1, end: "completed" });
  assert.deepEqual(await run({ state: "ready", tracks: [{ id: "A1", audio_url: OK, image_url: null, duration: null }] }), { stage: "saved_flow", steps: ["acquire:ok"], persisted: 1, inserts: 1, end: "completed" });
  assert.deepEqual(await run({ state: "ready", tracks: [] }), { stage: "poll_uncertain", steps: ["acquire:ok", "release:ok"], persisted: 0, inserts: 0, end: "generating" });
  assert.deepEqual(await run({ state: "failed", error: "GENERATE_AUDIO_FAILED" }), { stage: "provider_failed", steps: ["acquire:ok", "fail_from_lock:ok"], persisted: 0, inserts: 0, end: "failed" });
});

// URL 해석 경계(2026-11-20 Master msg_07f2e054ed98, Mac msg_48fdafa538bd) — 형식 판정만, 실제 Suno 호스트 목록은 미검증이라 도메인을 제한하지 않음
const URL_OK = [
  "https://cdn1.suno.test/a.mp3",
  "https://cdn1.suno.ai/a.mp3?x=1#f",
  "https://a.b.c.example.com/path/a%20b.mp3",
  "https://xn--bj0b.com/a",
  "https://cdn1.suno.ai:443/a", // 기본 포트는 해석기가 지워 포트 지정 없음과 같음
];
const URL_BAD = [
  ["https:/ 한 슬래시", "https:/cdn1.suno.ai/a.mp3"],
  ["https: 슬래시 없음", "https:cdn1.suno.ai/a"],
  ["대문자 스킴", "HTTPS://cdn1.suno.ai/a"],
  ["http", "http://cdn1.suno.ai/a"],
  ["ftp", "ftp://cdn1.suno.ai/a"],
  ["javascript", "javascript:alert(1)"],
  ["data", "data:audio/mp3;base64,AAAA"],
  ["상대 경로", "/a.mp3"],
  ["호스트 없음", "https://"],
  ["점 없는 호스트", "https://suno/a.mp3"],
  ["계정 정보", "https://user:pw@cdn1.suno.ai/a"],
  ["사용자만", "https://user@cdn1.suno.ai/a"],
  ["다른 포트", "https://cdn1.suno.ai:8443/a"],
  ["숫자 IP", "https://127.0.0.1/a"],
  ["IPv6", "https://[::1]/a"],
  ["끝 점", "https://cdn1.suno.ai./a"],
  ["빈 조각", "https://cdn1..suno.ai/a"],
  ["앞 점", "https://.suno.ai/a"],
  ["하이픈 시작 조각", "https://-bad.suno.ai/a"],
  ["숫자 최상위", "https://cdn1.suno.123/a"],
  ["밑줄 호스트", "https://cdn_1.suno.ai/a"],
  ["공백", "https://cdn1.suno.ai/a b"],
  ["탭", "https://cdn1.suno.ai/a\tb"],
  ["줄바꿈", "https://cdn1.suno.ai/a\nb"],
  ["너무 김", "https://cdn1.suno.ai/" + "a".repeat(2048)],
  ["문자열 아님", 42],
];

test("isHttpsUrl — 실제 해석되는 https 주소만 허용, 거절 26종", () => {
  for (const u of URL_OK) assert.equal(isHttpsUrl(u), true, u);
  for (const [label, u] of URL_BAD) assert.equal(isHttpsUrl(u), false, label);
});

const FLOW_BAD = ["https:/ 한 슬래시", "점 없는 호스트", "계정 정보", "다른 포트", "숫자 IP", "끝 점", "javascript"];
for (const [label, u] of URL_BAD.filter(([l]) => FLOW_BAD.includes(l))) {
  test(`잘못된 URL(${label}) → 조회 불확실: 파일·insert·연장·실패 표시 0, 자기 잡기 잠금만 해제`, async () => {
    for (const field of ["audio_url", "image_url"]) {
      const mem = row();
      const track = field === "audio_url" ? { id: "A1", audio_url: u } : { id: "A1", audio_url: OK, image_url: u };
      const { d, inserts, persisted, extendCalls } = deps(mem, { poll: { state: "ready", tracks: [track] } });
      const r = await handleRemixCallback(d, { ...REMIX, target_duration_seconds: 300 }, "T0");
      assert.deepEqual([r.stage, names(r), persisted.length, inserts.length, extendCalls.length, mem.row.status, mem.row.error_message], ["poll_uncertain", ["acquire:ok", "release:ok"], 0, 0, 0, "generating", null], field);
    }
  });
}

test("희소 배열 → 조회 불확실(빈칸은 map·every가 건너뛰어 통과하던 구멍)", async () => {
  const holeFirst = [, { id: "A1", audio_url: OK }]; // eslint-disable-line no-sparse-arrays
  const holeLast = [{ id: "A1", audio_url: OK }, ,]; // eslint-disable-line no-sparse-arrays
  const lengthOnly = new Array(2);
  const deleted = [{ id: "A1", audio_url: OK }, { id: "A2", audio_url: OK }];
  delete deleted[1];
  for (const tracks of [holeFirst, holeLast, lengthOnly, deleted]) {
    assert.equal(normalizePoll({ state: "ready", tracks }).state, "uncertain");
    const mem = row();
    const { d, inserts, persisted } = deps(mem, { poll: { state: "ready", tracks } });
    const r = await handleRemixCallback(d, REMIX, "T0");
    assert.deepEqual([r.stage, names(r), persisted.length, inserts.length], ["poll_uncertain", ["acquire:ok", "release:ok"], 0, 0]);
  }
  // 빈칸 없는 정상 배열은 그대로 ready
  assert.equal(normalizePoll({ state: "ready", tracks: [{ id: "A1", audio_url: OK }, { id: "A2", audio_url: OK }] }).state, "ready");
});

// v1.62 — 연장(hop 1 이상)만 실패하면 앞 단계에서 저장된 곡으로 완료
for (const [hop, status, stage, step] of [[0, "failed", "provider_failed", "fail_from_lock"], [1, "completed", "extend_failed_kept", "complete_from_lock"], [3, "completed", "extend_failed_kept", "complete_from_lock"]]) {
  test(`제공자 실패 hop ${hop} → ${status}`, async () => {
    const { EXTEND_FAILED_KEPT_MESSAGE } = await import("../lib/remixSaveLock.ts");
    const mem = row({ extend_hop_count: hop });
    const { d, inserts, extendCalls } = deps(mem, { poll: { state: "failed", error: "Task failed" } });
    const r = await handleRemixCallback(d, { ...REMIX, extend_hop_count: hop }, "T0");
    assert.deepEqual([r.stage, names(r), mem.row.status], [stage, ["acquire:ok", step + ":ok"], status]);
    assert.equal(mem.row.error_message, hop ? EXTEND_FAILED_KEPT_MESSAGE : "Task failed");
    assert.deepEqual([inserts.length, extendCalls.length], [0, 0], "추가 저장·유료 요청 0");
  });
}

test("연장 실패 완료 갱신이 불확실하면 실패로 덮지 않고 완료로도 단정하지 않음", async () => {
  const mem = row({ extend_hop_count: 1 }, [undefined, "uncertain"]);
  const { d } = deps(mem, { poll: { state: "failed", error: "Task failed" } });
  const r = await handleRemixCallback(d, { ...REMIX, extend_hop_count: 1 }, "T0");
  assert.deepEqual([names(r), mem.row.status], [["acquire:ok", "complete_from_lock:uncertain"], "generating"]);
});
