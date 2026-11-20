// 리믹스 저장 — insert 결과가 불확실할 때 흐름 전체가 더 쓰지 않는지(2026-11-20 Master msg_07df134a4319 P2). 대역만, 네트워크·DB 없음.
// 잠금 대역(fakePgClient + 실제 makeRemixCas)과 insert 대역을 runRemixSave에 연결해, 승격 뒤 DB 쓰기(완료·실패 덮기·잠금 해제)와 추가 insert 수를 센다.
// 로컬 PostgREST 실측 실행기(scripts/remix-postgrest-local.mjs)와 분리 — 이 파일은 기본 npm test에 포함.
import test from "node:test";
import assert from "node:assert/strict";
import { runRemixSave, insertingValue } from "../lib/remixSaveLock.ts";
import { makeRemixCas, CONFIRMED_REJECTIONS } from "../lib/remixSaveLockDb.ts";
import { insertRemixVariantsWithFallback, INSERT_CONFIRMED_REJECTIONS, classifyInsertResponse } from "../lib/remixVariantInsert.ts";
import { fakePgClient } from "./helpers/remixDoubles.mjs";

const ONE = { data: [{ id: "R1" }], error: null, status: 200 };
const NOW = new Date("2026-11-20T10:00:00.000Z");
const ctx = { id: "R1", taskId: "T0", hop: 0, token: "A", now: () => NOW };
const ROWS = [{ remix_id: "R1", user_id: "U1", suno_audio_id: "A1", audio_url: "u", image_url: null, duration_seconds: 10, suno_task_id: "T0", lyrics: "표본", lyrics_status: "provided_unverified" }];
const P204 = { code: "PGRST204", message: "Could not find the 'lyrics' column of 'music_track_remix_variants' in the schema cache" };

function insertDouble(responses) {
  const calls = [];
  let i = 0;
  const fn = async (rows) => {
    calls.push(rows.map((r) => Object.keys(r).sort()));
    const r = responses[i++];
    if (!r) throw new Error("대역: 준비되지 않은 추가 insert");
    if (r.throw) throw new Error(r.throw);
    return r;
  };
  return { fn, calls };
}

async function run(insertResponses, extraCas = []) {
  // 잠금 대역에는 잡기 1·승격 1만 준비(+ 사례별 추가) — 그 밖 갱신이 오면 대역이 거절하고 calls에 남는다
  const pg = fakePgClient([ONE, ONE, ...extraCas]);
  const ins = insertDouble(insertResponses);
  const result = await runRemixSave(makeRemixCas(pg.client), ctx, async () => (await insertRemixVariantsWithFallback(ins.fn, ROWS)).outcome);
  const afterPromote = pg.calls.slice(2);
  return { result, pg, ins, afterPromote };
}

const UNCERTAIN_CASES = [
  ["첫 insert 예외(시간 초과)", [{ throw: "timeout" }], "uncertain", 1],
  ["첫 insert status 0", [{ error: { code: "", message: "fetch failed" }, status: 0 }], "uncertain", 1],
  ["첫 insert 503+PGRST204", [{ error: P204, status: 503 }], "uncertain", 1],
  ["첫 insert 상태 불명", [{ error: null }], "uncertain", 1],
  ["첫 insert 2xx인데 오류", [{ error: P204, status: 201 }], "uncertain", 1],
  ["재시도 예외", [{ error: P204, status: 400 }, { throw: "reset" }], "retry_uncertain", 2],
  ["재시도 504", [{ error: P204, status: 400 }, { error: { code: "", message: "Gateway Timeout" }, status: 504 }], "retry_uncertain", 2],
  ["재시도 status 0", [{ error: P204, status: 400 }, { error: { code: "", message: "fetch failed" }, status: 0 }], "retry_uncertain", 2],
  ["재시도 상태 불명", [{ error: P204, status: 400 }, { error: null }], "retry_uncertain", 2],
  // 출처 불명 조합(Master msg_76c84f1c293d, Mac msg_3c4b59a30bad)
  ["첫 insert 400/EDGE1", [{ error: { code: "EDGE1", message: "edge" }, status: 400 }], "uncertain", 1],
  ["첫 insert 404/PGRST999", [{ error: { code: "PGRST999", message: "edge" }, status: 404 }], "uncertain", 1],
  ["재시도 400/EDGE1", [{ error: P204, status: 400 }, { error: { code: "EDGE1", message: "edge" }, status: 400 }], "retry_uncertain", 2],
  ["재시도 404/PGRST999", [{ error: P204, status: 400 }, { error: { code: "PGRST999", message: "edge" }, status: 404 }], "retry_uncertain", 2],
];

for (const [name, responses, outcome, inserts] of UNCERTAIN_CASES) {
  test(`불확실 — ${name}: 추가 insert·완료/실패 덮기·잠금 해제 0, 표시는 영속 표시로 남김`, async () => {
    const { result, pg, ins, afterPromote } = await run(responses);
    assert.equal(result.insertOutcome, outcome);
    assert.equal(ins.calls.length, inserts, "insert 수(세 번째 없음)");
    assert.equal(result.extendAllowed, false, "연장 0");
    assert.equal(result.finished, undefined, "완료/실패 갱신 시도 0");
    assert.equal(result.released, undefined, "잠금 해제 시도 0");
    assert.equal(pg.calls.length, 2, "DB 갱신은 잡기·승격 2번뿐");
    assert.deepEqual(afterPromote, [], "승격 뒤 DB 쓰기 0");
    assert.equal(pg.calls[1].update.error_message, insertingValue("T0", "A"), "승격 표시(재처리 차단)는 그대로");
  });
}

test("대조 — 확정 거절(403/42501)은 실패로 덮음(완료 갱신 1번, insert 1번)", async () => {
  const { result, pg, ins } = await run([{ error: { code: "42501", message: "permission denied" }, status: 403 }], [ONE]);
  assert.equal(result.insertOutcome, "error");
  assert.equal(ins.calls.length, 1);
  assert.equal(pg.calls.length, 3);
  assert.equal(pg.calls[2].update.status, "failed");
  assert.deepEqual(pg.calls[2].eq.at(-1), ["error_message", insertingValue("T0", "A")], "내 영속 표시일 때만");
});

test("대조 — 400/PGRST204 + 구형 계약이면 3칸 뺀 재시도 1번, 성공하면 완료 1번", async () => {
  const { result, pg, ins } = await run([{ error: P204, status: 400 }, { error: null, status: 201 }], [ONE]);
  assert.equal(result.insertOutcome, "ok_without_lyrics_columns");
  assert.equal(ins.calls.length, 2);
  assert.ok(!ins.calls[1][0].includes("lyrics"), "두 번째에 새 칸 없음");
  assert.equal(pg.calls.length, 3);
  assert.equal(pg.calls[2].update.status, "completed");
  assert.equal(result.extendAllowed, true);
});

test("대조 — 재시도도 확정 거절이면 retry_failed로 실패 덮기 1번(세 번째 insert 없음)", async () => {
  const { result, pg, ins } = await run([{ error: P204, status: 400 }, { error: { code: "23505", message: "dup" }, status: 409 }], [ONE]);
  assert.equal(result.insertOutcome, "retry_failed");
  assert.equal(ins.calls.length, 2);
  assert.equal(pg.calls[2].update.status, "failed");
});

test("계약 — insert 확정 거절 목록은 공용 CONFIRMED_REJECTIONS에서 404/42883만 뺀 것", () => {
  const key = ([s, c]) => `${s}/${c}`;
  assert.deepEqual(INSERT_CONFIRMED_REJECTIONS.map(key).sort(), CONFIRMED_REJECTIONS.map(key).filter((k) => k !== "404/42883").sort());
  for (const [s, c] of INSERT_CONFIRMED_REJECTIONS) assert.equal(classifyInsertResponse({ error: { code: c, message: "x" }, status: s }), "rejected", `${s}/${c}`);
  for (const [s, c] of [[400, "EDGE1"], [404, "PGRST999"], [404, "42883"], [404, "PGRST204"], [400, "42501"], [500, "23505"], [429, "PGRST204"]]) {
    assert.equal(classifyInsertResponse({ error: { code: c, message: "x" }, status: s }), "uncertain", `${s}/${c}`);
  }
});
