// 리믹스 저장 잠금·저장 — 로컬 Docker PostgREST v12.2.3 실측(2026-11-20 Master msg_358de7c6a66b). 기본 npm test에 포함하지 않는다.
// 한 명령 재현: music 폴더에서 `node scripts/remix-postgrest-local.mjs`(띄우기·구성·이 시험·정리까지).
// 실행 전제: 컨테이너 ccmusic-remix-pg·ccmusic-remix-rest(127.0.0.1:54399), 구성 tests/integration/remix-postgrest-setup.sql,
// 환경변수 PGIT_SECRETS = 로컬 비밀값 JSON 경로(저장소 밖). 운영·Lab 접속 없음. 결과 원본(status·code)은 PGIT_EVIDENCE 경로에 JSON으로 남긴다.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createHmac } from "node:crypto";
import { PostgrestClient } from "@supabase/postgrest-js";
import { makeRemixCas, classifyCasResponse } from "../../lib/remixSaveLockDb.ts";
import { acquire, promote, release, runRemixSave, isAcquirable, lockValue, insertingValue, LEGACY_LOCK, STALE_MS } from "../../lib/remixSaveLock.ts";
import { insertRemixVariantsWithFallback, isMissingLyricsColumnError } from "../../lib/remixVariantInsert.ts";

const URL_ = "http://127.0.0.1:54399";
const secrets = JSON.parse(readFileSync(process.env.PGIT_SECRETS, "utf8"));
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = (role) => { const h = b64({ alg: "HS256", typ: "JWT" }), p = b64({ role, exp: Math.floor(Date.now() / 1000) + 3600 }); return `${h}.${p}.${createHmac("sha256", secrets.jwt).update(`${h}.${p}`).digest("base64url")}`; };
const client = (role, schema = "public") => new PostgrestClient(URL_, { headers: role ? { Authorization: `Bearer ${jwt(role)}` } : {}, schema });
const svc = client("service_role");
const evidence = [];
const note = (probe, res) => evidence.push({ probe, status: res?.status ?? null, code: res?.error?.code ?? null, message: res?.error?.message ?? null, dataLen: Array.isArray(res?.data) ? res.data.length : res?.data === null ? "null" : typeof res?.data });

const sql = (q) => execFileSync("docker", ["exec", "ccmusic-remix-pg", "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-q", "-t", "-A", "-c", q], { encoding: "utf8" }).trim();
const R = "11111111-1111-1111-1111-111111111111", U = "22222222-2222-2222-2222-222222222222";
const reset = (msg, agoMs, extra = {}) => {
  const m = msg === null ? "null" : `'${msg.replace(/'/g, "''")}'`;
  sql(`delete from public.music_track_remixes; delete from legacy.music_track_remixes;
       insert into public.music_track_remixes(id,user_id,task_id,status,error_message,extend_hop_count,updated_at)
       values ('${R}','${U}','${extra.task ?? "T0"}','${extra.status ?? "generating"}',${m},${extra.hop ?? 0}, now() - interval '${Math.round(agoMs / 1000)} seconds');`);
};
const ctx = (token, over = {}) => ({ id: R, taskId: "T0", hop: 0, token, now: () => new Date(), ...over });
// 실제 클라이언트를 그대로 넘기되 select 응답만 증거로 기록(필터 메서드는 모두 통과)
const wrapBuilder = (x, probe) => new Proxy(x, { get(target, prop) {
  if (prop === "select") return (s) => target.select(s).then((res) => { note(probe, res); return res; });
  const v = target[prop];
  return typeof v === "function" ? (...args) => { const r = v.apply(target, args); return r && typeof r === "object" && typeof r.select === "function" ? wrapBuilder(r, probe) : r; } : v;
} });
const recordingCas = (c, probe) => makeRemixCas({ from: (t) => { const u = c.from(t); return { update: (v) => wrapBuilder(u.update(v), probe) }; } });

test.after(() => { if (process.env.PGIT_EVIDENCE) writeFileSync(process.env.PGIT_EVIDENCE, JSON.stringify(evidence, null, 1)); });

test("1. 잡기 필터 — 실제 PostgREST 해석이 메모리 판정(isAcquirable)과 같다(메시지 12종 × 만료/신규)", async () => {
  const msgs = [null, "", "이전 실패 문구", "x__y", lockValue("A"), insertingValue("T0", "A"), LEGACY_LOCK, "__foo", "__rsyncX", "_rsync__:A", "__RSYNC__:A", "ab_rsync__:A"];
  for (const m of msgs) for (const ago of [STALE_MS + 60_000, 60_000]) {
    reset(m, ago);
    const updatedAt = sql(`select to_char(updated_at at time zone 'utc','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') from public.music_track_remixes`);
    const now = new Date();
    const expect = isAcquirable(m, updatedAt, new Date(now.getTime() - STALE_MS).toISOString()) ? "ok" : "lost";
    const got = await acquire(recordingCas(svc, `acquire ${JSON.stringify(m)} ${ago > STALE_MS ? "만료" : "신규"}`), ctx("Z", { now: () => now }));
    assert.equal(got, expect, `${JSON.stringify(m)} ${ago > STALE_MS ? "만료" : "신규"}`);
  }
});

test("2. CAS 0행·1행과 상태 — 성공 200+배열, 0행 200+빈 배열", async () => {
  reset(null, 0);
  assert.equal(await acquire(recordingCas(svc, "acquire 빈 행"), ctx("A")), "ok");
  assert.equal(await promote(recordingCas(svc, "promote 남의 토큰"), ctx("B")), "lost");
  assert.equal(await promote(recordingCas(svc, "promote 내 토큰"), ctx("A")), "ok");
  const ok = evidence.find((e) => e.probe === "promote 내 토큰"), zero = evidence.find((e) => e.probe === "promote 남의 토큰");
  assert.deepEqual([ok.status, ok.dataLen], [200, 1]);
  assert.deepEqual([zero.status, zero.dataLen], [200, 0]);
  assert.equal(sql("select error_message from public.music_track_remixes"), insertingValue("T0", "A"));
});

test("3. 명시 오류 조합 — 실제 status·code가 허용 목록 판정과 맞는다", async () => {
  reset(null, 0);
  const cases = [
    ["갱신 권한 없는 역할(인증)", () => client("readonly_role").from("music_track_remixes").update({ error_message: "x" }).eq("id", R).select("id"), [403, "42501"]],
    ["익명(비인증)", () => client(null).from("music_track_remixes").update({ error_message: "x" }).eq("id", R).select("id"), [401, "42501"]],
    ["없는 칸으로 거르기", () => svc.from("music_track_remixes").update({ error_message: "x" }).eq("nope", "1").select("id"), [400, "42703"]],
    ["없는 칸에 쓰기", () => svc.from("music_track_remixes").update({ nope: "x" }).eq("id", R).select("id"), [400, "PGRST204"]],
  ];
  for (const [probe, run, [st, code]] of cases) {
    const res = await run();
    note(probe, res);
    assert.deepEqual([res.status, res.error?.code], [st, code], probe);
    assert.throws(() => classifyCasResponse(res), (e) => e.name === "CasRejectedError", `${probe} → 확정 거절`);
  }
  // 23505(중복) — insert로 확인
  await svc.from("music_track_remix_variants").insert({ remix_id: R, user_id: U, suno_audio_id: "A1", audio_url: "u" });
  const dup = await svc.from("music_track_remix_variants").insert({ remix_id: R, user_id: U, suno_audio_id: "A1", audio_url: "u" }).select("id");
  note("같은 리믹스·오디오 중복 insert", dup);
  assert.deepEqual([dup.status, dup.error?.code], [409, "23505"]);
  assert.throws(() => classifyCasResponse(dup), (e) => e.name === "CasRejectedError");
});

test("4. 중복 방지 — 같은 행을 두 토큰이 동시에 잡으면 하나만, 동시 저장 흐름도 insert 1회", async () => {
  for (let round = 0; round < 5; round++) {
    reset(null, 0);
    const [a, b] = await Promise.all([acquire(recordingCas(svc, "동시 잡기 A"), ctx("A")), acquire(recordingCas(svc, "동시 잡기 B"), ctx("B"))]);
    assert.deepEqual([a, b].sort(), ["lost", "ok"], `회차 ${round}`);
  }
  for (let round = 0; round < 5; round++) {
    reset(null, 0);
    sql("delete from public.music_track_remix_variants");
    let inserts = 0;
    const ins = async () => { inserts++; const r = await svc.from("music_track_remix_variants").insert({ remix_id: R, user_id: U, suno_audio_id: "A1", audio_url: "u" }).select("id"); return r.error ? "error" : "ok"; };
    await Promise.all([runRemixSave(makeRemixCas(svc), ctx("A"), ins), runRemixSave(makeRemixCas(svc), ctx("B"), ins)]);
    assert.equal(inserts, 1, `회차 ${round}`);
    assert.equal(sql("select count(*) from public.music_track_remix_variants"), "1");
  }
});

test("5. 옛/새 소유자 — 만료 뒤 B가 잡으면 A의 승격·해제는 0행", async () => {
  reset(lockValue("A"), STALE_MS + 60_000);
  assert.equal(await acquire(makeRemixCas(svc), ctx("B")), "ok");
  assert.equal(await promote(makeRemixCas(svc), ctx("A")), "lost");
  assert.equal(await release(makeRemixCas(svc), ctx("A")), "lost");
  assert.equal(sql("select error_message from public.music_track_remixes"), lockValue("B"));
});

test("6. 구형 DB(legacy 스키마) — 새 칸 insert 오류 형식과 3칸 뺀 재시도 1회", async () => {
  sql(`delete from legacy.music_track_remix_variants; delete from legacy.music_track_remixes; insert into legacy.music_track_remixes(id,user_id) values ('${R}','${U}');`);
  const leg = client("service_role", "legacy");
  const insert = async (rows) => { const r = await leg.from("music_track_remix_variants").insert(rows).select("id"); note(`legacy insert ${Object.keys(rows[0]).includes("lyrics") ? "새 칸 포함" : "3칸 뺌"}`, r); return r; };
  const out = await insertRemixVariantsWithFallback(insert, [{ remix_id: R, user_id: U, suno_audio_id: "A1", audio_url: "u", suno_task_id: "T0", lyrics: "표본 가사 가", lyrics_status: "provided_unverified" }]);
  assert.equal(out.outcome, "ok_without_lyrics_columns");
  assert.equal(out.calls, 2);
  assert.equal(sql("select count(*) from legacy.music_track_remix_variants"), "1");
});

test("7. 구형 DB 조회 — 가사 영상 select 대체 경로의 오류가 판정에 걸린다", async () => {
  const leg = client("service_role", "legacy");
  const r = await leg.from("music_track_remix_variants").select("id, remix_id, suno_audio_id, audio_url, image_url, suno_task_id, lyrics, lyrics_status").eq("id", "33333333-3333-3333-3333-333333333333").eq("user_id", U).maybeSingle();
  note("legacy select 새 칸", r);
  assert.equal(isMissingLyricsColumnError(r.error), true, `${r.status}/${r.error?.code}`);
  const other = await leg.from("music_track_remix_variants").select("id, nope").eq("user_id", U);
  note("legacy select 다른 없는 칸", other);
  assert.equal(isMissingLyricsColumnError(other.error), false);
});
