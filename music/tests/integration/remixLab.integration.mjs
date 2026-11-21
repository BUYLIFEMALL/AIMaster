// 리믹스 저장 — Lab(AIMaster_dev, Supabase 실제 PostgREST) 실측(2026-11-21, 주인님 승인 「진행해」, Master msg_bbaf1da9b149 보고). 기본 npm test에 포함하지 않는다.
// 실행: LAB_URL=<Lab 주소> LAB_KEY_FILE=<공개 키 파일> LAB_PHASE=legacy|new LAB_EVIDENCE=<결과 JSON> node --import tsx --test tests/integration/remixLab.integration.mjs
// Lab 규칙상 표는 등록 이름표로 시작해야 해서(lab_admin.register_program('ccmusic-remix-lab')) 모듈이 쓰는 표 이름을 연결할 때만 바꾸고,
// 오류 문구 속 표 이름은 실제 표 이름으로 되돌려 판정한다(되돌림 사실을 증거에 기록). 서버 키 없이 공개 키(anon) + 임시 표 권한만. 운영 접근 없음.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { PostgrestClient } from "@supabase/postgrest-js";
import { makeRemixCas, classifyCasResponse } from "../../lib/remixSaveLockDb.ts";
import { acquire, promote, release, runRemixSave, isAcquirable, lockValue, insertingValue, LEGACY_LOCK, STALE_MS } from "../../lib/remixSaveLock.ts";
import { insertRemixVariantsWithFallback, isMissingLyricsColumnError, classifyInsertResponse } from "../../lib/remixVariantInsert.ts";

const PHASE = process.env.LAB_PHASE;
const KEY = readFileSync(process.env.LAB_KEY_FILE, "utf8").trim();
const rest = new PostgrestClient(`${process.env.LAB_URL}/rest/v1`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
const MAP = { music_track_remixes: "ccmusic_remix_lab_remixes", music_track_remix_variants: "ccmusic_remix_lab_variants" };
const mapped = { from: (t) => rest.from(MAP[t] ?? t) };
/** 오류 문구 속 Lab 이름표 표 이름 → 실제 표 이름 */
const unmap = (err) => {
  if (!err) return err;
  const fix = (s) => (typeof s === "string" ? s.split(MAP.music_track_remix_variants).join("music_track_remix_variants").split(MAP.music_track_remixes).join("music_track_remixes") : s);
  return { ...err, message: fix(err.message), details: fix(err.details) };
};
const evidence = [];
const note = (probe, res) => evidence.push({ phase: PHASE, probe, status: res?.status ?? null, code: res?.error?.code ?? null, message: res?.error?.message ?? null, dataLen: Array.isArray(res?.data) ? res.data.length : res?.data === null ? "null" : typeof res?.data });
test.after(() => { if (process.env.LAB_EVIDENCE) writeFileSync(process.env.LAB_EVIDENCE, JSON.stringify(evidence, null, 1)); });

const R = "11111111-1111-1111-1111-111111111111", U = "22222222-2222-2222-2222-222222222222";
async function reset(msg, agoMs, extra = {}) {
  await rest.from(MAP.music_track_remixes).delete().eq("id", R);
  const r = await rest.from(MAP.music_track_remixes).insert({ id: R, user_id: U, task_id: extra.task ?? "T0", status: extra.status ?? "generating", error_message: msg, extend_hop_count: extra.hop ?? 0, updated_at: new Date(Date.now() - agoMs).toISOString() });
  assert.equal(r.error, null, "초기화 insert");
}
const ctx = (token, over = {}) => ({ id: R, taskId: "T0", hop: 0, token, now: () => new Date(), ...over });
const TA = "tokA-0001", TB = "tokB-0002";

if (PHASE === "legacy") {
  test("구형 표 — 새 칸 insert 오류 실제 형식과 3칸 뺀 재시도 1회", async () => {
    await reset(null, 0);
    const insert = async (rows) => {
      const r = await mapped.from("music_track_remix_variants").insert(rows).select("id");
      note(`legacy insert ${Object.keys(rows[0]).includes("lyrics") ? "새 칸 포함" : "3칸 뺌"}`, r);
      return { ...r, error: unmap(r.error) };
    };
    const out = await insertRemixVariantsWithFallback(insert, [{ remix_id: R, user_id: U, suno_audio_id: "A1", audio_url: "https://x.test/a", suno_task_id: "T0", lyrics: "표본", lyrics_status: "provided_unverified" }]);
    assert.equal(out.outcome, "ok_without_lyrics_columns");
    assert.equal(out.calls, 2);
  });
  test("구형 표 — 가사 영상 select 대체 경로 오류 형식", async () => {
    const r = await mapped.from("music_track_remix_variants").select("id, remix_id, suno_audio_id, audio_url, image_url, suno_task_id, lyrics, lyrics_status").eq("user_id", U);
    note("legacy select 새 칸", r);
    assert.equal(isMissingLyricsColumnError(unmap(r.error)), true, `${r.status}/${r.error?.code}`);
    const other = await mapped.from("music_track_remix_variants").select("id, nope").eq("user_id", U);
    note("legacy select 다른 없는 칸", other);
    assert.equal(isMissingLyricsColumnError(unmap(other.error)), false);
  });
}

if (PHASE === "new") {
  test("잡기 시도 — 실제 해석이 메모리 판정과 같다(메시지 12종 × 만료/신규)", async () => {
    const msgs = [null, "", "이전 실패 문구", "x__y", lockValue("A"), insertingValue("T0", "A"), LEGACY_LOCK, "__foo", "__rsyncX", "_rsync__:A", "__RSYNC__:A", "ab_rsync__:A"];
    for (const m of msgs) for (const ago of [STALE_MS + 60_000, 60_000]) {
      await reset(m, ago);
      const got = await rest.from(MAP.music_track_remixes).select("updated_at").eq("id", R).single();
      const now = new Date();
      const expect = isAcquirable(m, new Date(got.data.updated_at).toISOString(), new Date(now.getTime() - STALE_MS).toISOString()) ? "ok" : "lost";
      const r = await acquire(makeRemixCas(mapped), ctx("Z", { now: () => now }));
      assert.equal(r, expect, `${JSON.stringify(m)} ${ago > STALE_MS ? "만료" : "신규"}`);
    }
  });

  test("CAS 1행·0행 실제 status·data", async () => {
    await reset(null, 0);
    const one = await rest.from(MAP.music_track_remixes).update({ error_message: lockValue("A") }).eq("id", R).is("error_message", null).select("id");
    note("CAS 1행", one);
    const zero = await rest.from(MAP.music_track_remixes).update({ error_message: lockValue("B") }).eq("id", R).is("error_message", null).select("id");
    note("CAS 0행", zero);
    assert.deepEqual([one.status, one.data.length, zero.status, zero.data.length], [200, 1, 200, 0]);
    assert.equal(classifyCasResponse(one), 1);
    assert.equal(classifyCasResponse(zero), 0);
  });

  test("명시 오류 조합 — 실제 status·code(익명 권한 없음·없는 칸 거르기·없는 칸 쓰기·중복)", async () => {
    await reset(null, 0);
    const cases = [
      ["익명 갱신 권한 없음", () => rest.from("ccmusic_remix_lab_readonly").update({ error_message: "x" }).eq("id", R).select("id")],
      ["없는 칸으로 거르기", () => rest.from(MAP.music_track_remixes).update({ error_message: "x" }).eq("nope", "1").select("id")],
      ["없는 칸에 쓰기", () => rest.from(MAP.music_track_remixes).update({ nope: "x" }).eq("id", R).select("id")],
    ];
    for (const [probe, run] of cases) {
      const res = await run();
      note(probe, res);
      let cls;
      try { cls = classifyCasResponse(res); } catch (e) { cls = e.name; }
      evidence.push({ phase: PHASE, probe: `${probe} 판정`, classified: cls });
    }
    await rest.from(MAP.music_track_remix_variants).insert({ remix_id: R, user_id: U, suno_audio_id: "A1", audio_url: "u" });
    const dup = await rest.from(MAP.music_track_remix_variants).insert({ remix_id: R, user_id: U, suno_audio_id: "A1", audio_url: "u" }).select("id");
    note("중복 insert", dup);
    evidence.push({ phase: PHASE, probe: "중복 insert insert판정", classified: classifyInsertResponse({ error: dup.error, status: dup.status }) });
  });

  test("갱신 + or 필터 — Lab PostgREST가 받아들이는지(로컬 12.2.3은 400/42703)", async () => {
    await reset(null, 0);
    const r = await rest.from(MAP.music_track_remixes).update({ updated_at: new Date().toISOString() }).eq("id", R).or("error_message.is.null,error_message.neq.__syncing__").select("id");
    note("갱신+or", r);
    assert.ok(true);
  });

  test("중복 방지 — 동시 잡기 5회 모두 하나만, 동시 저장 흐름 5회 모두 insert 1", async () => {
    for (let i = 0; i < 5; i++) {
      await reset(null, 0);
      const [a, b] = await Promise.all([acquire(makeRemixCas(mapped), ctx(TA)), acquire(makeRemixCas(mapped), ctx(TB))]);
      assert.deepEqual([a, b].sort(), ["lost", "ok"], `잡기 ${i}`);
    }
    for (let i = 0; i < 5; i++) {
      await reset(null, 0);
      await rest.from(MAP.music_track_remix_variants).delete().eq("remix_id", R);
      let inserts = 0;
      const ins = async () => { inserts++; const r = await rest.from(MAP.music_track_remix_variants).insert({ remix_id: R, user_id: U, suno_audio_id: "A1", audio_url: "u" }).select("id"); return r.error ? "error" : "ok"; };
      await Promise.all([runRemixSave(makeRemixCas(mapped), ctx(TA), ins), runRemixSave(makeRemixCas(mapped), ctx(TB), ins)]);
      assert.equal(inserts, 1, `저장 ${i}`);
    }
  });

  test("옛/새 소유자 — 만료 뒤 B가 잡으면 A의 승격·해제는 0행", async () => {
    await reset(lockValue(TA), STALE_MS + 60_000);
    assert.equal(await acquire(makeRemixCas(mapped), ctx(TB)), "ok");
    assert.equal(await promote(makeRemixCas(mapped), ctx(TA)), "lost");
    assert.equal(await release(makeRemixCas(mapped), ctx(TA)), "lost");
    const row = await rest.from(MAP.music_track_remixes).select("error_message").eq("id", R).single();
    assert.equal(row.data.error_message, lockValue(TB));
  });

  test("새 칸 표 — 3칸 포함 insert 정상 status", async () => {
    await reset(null, 0);
    const insert = async (rows) => { const r = await mapped.from("music_track_remix_variants").insert(rows).select("id"); note("new insert 새 칸 포함", r); return { ...r, error: unmap(r.error) }; };
    const out = await insertRemixVariantsWithFallback(insert, [{ remix_id: R, user_id: U, suno_audio_id: "A2", audio_url: "https://x.test/a", suno_task_id: "T0", lyrics: "표본", lyrics_status: "provided_unverified" }]);
    assert.deepEqual([out.outcome, out.calls], ["ok", 1]);
  });
}
