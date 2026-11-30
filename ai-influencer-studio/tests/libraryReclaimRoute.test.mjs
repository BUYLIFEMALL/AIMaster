// 캐릭터 저장 R2 — 회수 예약 라우트·스위치 시험 (2026-11-30, CC-SNS-01, 주인님 「4번 진행」, Master 보고 msg_4796c2992b40).
// 대상: src/lib/library/reclaim.ts의 reclaimEnabled·handleReclaimRequest, src/app/api/library/reclaim/route.ts(소스 대조).
// 실제 DB·저장소 호출 0. 실제 Supabase remove·list 응답 모양은 Lab 확인 전이라 이 시험의 범위 밖(켜기 전 관문).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".")) return n(s + ".ts", c); throw e; }
}`));
const { reclaimEnabled, handleReclaimRequest } = await import("../src/lib/library/reclaim.ts");

const U = "aaaaaaaa-0000-4000-8000-000000000001";
const R = "cccccccc-0000-4000-8000-000000000002";
const I = "dddddddd-0000-4000-8000-000000000003";
const PATH = `${U}/library/persona/${I}/r-${R}.json`;

function deps() {
  const calls = { rpc: [], remove: [], list: [] };
  const present = new Set([PATH]);
  return {
    calls,
    d: {
      rpc: async (name, a) => {
        calls.rpc.push(name);
        if (name === "aif_library_abort_stale") return [];
        if (name === "aif_library_reclaim_candidates") return [{ user_id: U, request_id: R, which: "json", path: PATH, ready: true }];
        if (name === "aif_library_reclaim_done") return true;
        throw new Error(name);
      },
      bucket: {
        remove: async (p) => { calls.remove.push(...p); p.forEach((x) => present.delete(x)); return { data: p.map((x) => ({ name: x })), error: null }; },
        list: async (dir, o) => { calls.list.push(dir); return { data: [...present].filter((x) => x.startsWith(dir + "/") && x.includes(o.search)).map((x) => ({ name: x.slice(dir.length + 1) })), error: null }; },
      },
    },
  };
}

test("스위치: 정확히 on일 때만 켜짐, 그 밖(없음·대소문자·공백·true)은 꺼짐", () => {
  assert.equal(reclaimEnabled({ AIF_LIBRARY_RECLAIM: "on" }), true);
  for (const v of [undefined, "", "ON", " on", "true", "1", "off", "v2"]) assert.equal(reclaimEnabled({ AIF_LIBRARY_RECLAIM: v }), false, String(v));
  assert.equal(reclaimEnabled({}), false);
});

test("인증 실패면 401, 켜져 있어도 의존성을 만들지 않음", async () => {
  let made = 0;
  const r = await handleReclaimRequest({ enabled: true, authorized: false, getDeps: () => { made++; return deps().d; } });
  assert.equal(r.status, 401);
  assert.equal(made, 0);
});

test("꺼짐이면 인증 뒤 skipped만, 의존성·DB·저장소 호출 0", async () => {
  let made = 0;
  const r = await handleReclaimRequest({ enabled: false, authorized: true, getDeps: () => { made++; return deps().d; } });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { ok: true, skipped: true });
  assert.equal(made, 0);
});

test("켜짐+인증이면 회수 1회 실행, 응답은 개수만(경로·회원 번호 0)", async () => {
  const { d, calls } = deps();
  const r = await handleReclaimRequest({ enabled: true, authorized: true, getDeps: () => d });
  assert.equal(r.status, 200);
  assert.equal(r.body.ok, true);
  assert.equal(r.body.report.done, 1);
  assert.equal(r.body.report.removed, 1);
  assert.deepEqual(calls.remove, [PATH]);
  const text = JSON.stringify(r.body);
  assert.ok(!text.includes(U) && !text.includes(R) && !text.includes("library/"), "응답에 경로·번호가 없어야 함");
});

test("회수 실행 중 예외가 나도 500 + 고정 문구(내부 메시지 노출 0)", async () => {
  const r = await handleReclaimRequest({ enabled: true, authorized: true, getDeps: () => { throw new Error(`secret ${PATH}`); } });
  assert.equal(r.status, 500);
  assert.deepEqual(r.body, { ok: false, error: "reclaim_failed" });
});

test("라우트: CRON_SECRET Bearer 인증·스위치·캐시 금지·예약 등록 없음", () => {
  const src = readFileSync(new URL("../src/app/api/library/reclaim/route.ts", import.meta.url), "utf8");
  assert.match(src, /export const dynamic = "force-dynamic"/);
  assert.match(src, /export const fetchCache = "force-no-store"/);
  assert.match(src, /bearerOk\(process\.env\.CRON_SECRET, req\.headers\.get\("authorization"\)\)/);
  assert.match(src, /reclaimEnabled\(process\.env\)/);
  assert.match(src, /handleReclaimRequest\(/);
  assert.doesNotMatch(src, /searchParams|\?secret=/);
  const vercel = readFileSync(new URL("../vercel.json", import.meta.url), "utf8");
  assert.doesNotMatch(vercel, /library\/reclaim/, "예약 등록은 운영 켜기 승인 때");
});
