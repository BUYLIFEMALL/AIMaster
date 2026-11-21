// 공용 잠금 claimSyncLock 호환 릴리스 조건 — 실제 PostgREST(로컬 Docker, Lab과 같은 v14.5)로 옛 조건과 나란히 실측(2026-11-21).
// 실행: node scripts/remix-postgrest-local.mjs --postgrest v14.5 --tests tests/integration/syncLockClaim.integration.mjs
// 기본 npm test에 포함하지 않는다. server-only를 불러오므로 실행기가 react-server 조건으로 돌린다. 운영·Lab 접근 없음.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createHmac } from "node:crypto";
import { PostgrestClient } from "@supabase/postgrest-js";
import { claimSyncLock, syncLockClaimFilter, SYNC_LOCK } from "../../lib/syncLock.ts";

const secrets = JSON.parse(readFileSync(process.env.PGIT_SECRETS, "utf8"));
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const h = b64({ alg: "HS256", typ: "JWT" }), p = b64({ role: "service_role", exp: Math.floor(Date.now() / 1000) + 3600 });
const svc = new PostgrestClient("http://127.0.0.1:54399", { headers: { Authorization: `Bearer ${h}.${p}.${createHmac("sha256", secrets.jwt).update(`${h}.${p}`).digest("base64url")}` } });
const sql = (q) => execFileSync("docker", ["exec", "ccmusic-remix-pg", "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-q", "-t", "-A", "-c", q], { encoding: "utf8" }).trim();
const R = "11111111-1111-1111-1111-111111111111", U = "22222222-2222-2222-2222-222222222222";
const evidence = [];
test.after(() => { if (process.env.PGIT_EVIDENCE) writeFileSync(process.env.PGIT_EVIDENCE, JSON.stringify(evidence, null, 1)); });

const reset = (msg, agoMs, status = "generating") => {
  const m = msg === null ? "null" : `'${msg.replace(/'/g, "''")}'`;
  sql(`delete from public.music_track_remixes; insert into public.music_track_remixes(id,user_id,task_id,status,error_message,updated_at) values ('${R}','${U}','T0','${status}',${m}, now() - interval '${Math.round(agoMs / 1000)} seconds');`);
};
const OLD_FILTER = (stale) => `error_message.is.null,error_message.neq.${SYNC_LOCK},updated_at.lt.${stale}`;
async function claimOld() {
  const stale = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  const r = await svc.from("music_track_remixes").update({ error_message: SYNC_LOCK }).eq("id", R).eq("status", "generating").or(OLD_FILTER(stale)).select("id");
  if (r.error) throw new Error(`${r.status}/${r.error.code}`);
  return r.data.length > 0;
}
const STALE = 6 * 60 * 1000, FRESH = 60 * 1000;

test("버전 — 갱신+or를 받아들이는 PostgREST에서 실행 중", async () => {
  reset(null, 0);
  assert.equal(await claimOld(), true, "이 버전에서는 옛 조건이 동작해야 함(14.5)");
});

const CASES = [
  // [문구, 경과, 옛 조건 결과, 새 조건 결과]
  [null, FRESH, true, true],
  ["이전 실패 문구", FRESH, true, true],
  ["__foo", FRESH, true, true],
  ["_rsync__:x", FRESH, true, true],
  ["x__rins__:T0:x", FRESH, true, true],
  [SYNC_LOCK, FRESH, false, false],
  [SYNC_LOCK, STALE, true, true],
  ["__rsync__:tokA-0001", FRESH, true, false],
  ["__rsync__:tokA-0001", STALE, true, false],
  ["__rins__:T0:tokA-0001", FRESH, true, false],
  ["__rins__:T0:tokA-0001", STALE, true, false],
];

for (const [msg, ago, oldWant, newWant] of CASES) {
  test(`잡기 조건 — ${JSON.stringify(msg)} ${ago === STALE ? "6분 지남" : "1분"}: 옛 ${oldWant} / 새 ${newWant}`, async () => {
    reset(msg, ago);
    const oldGot = await claimOld();
    reset(msg, ago);
    const newGot = await claimSyncLock({ from: (t) => svc.from(t) }, "music_track_remixes", R);
    const after = sql("select coalesce(error_message, '<null>') from public.music_track_remixes");
    evidence.push({ msg, ago, oldGot, newGot, after });
    assert.deepEqual([oldGot, newGot], [oldWant, newWant]);
    assert.equal(after, newGot ? SYNC_LOCK : msg ?? "<null>", "안 잡으면 표시 그대로");
  });
}

test("다른 상태 — completed·failed 행은 옛·새 모두 잡지 않음", async () => {
  for (const status of ["completed", "failed"]) {
    reset(null, STALE, status);
    assert.equal(await claimSyncLock({ from: (t) => svc.from(t) }, "music_track_remixes", R), false, status);
  }
});

test("필터 문자열 고정", () => {
  assert.equal(
    syncLockClaimFilter("2026-11-21T00:00:00.000Z"),
    "error_message.is.null,and(error_message.not.like.\\_\\_rsync\\_\\_:*,error_message.not.like.\\_\\_rins\\_\\_:*,or(error_message.neq.__syncing__,updated_at.lt.2026-11-21T00:00:00.000Z))",
  );
});
