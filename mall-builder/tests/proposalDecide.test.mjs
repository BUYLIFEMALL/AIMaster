import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decideMessage, isProposalId, DECIDE_FAILED } from "../src/lib/proposalDecide.ts";

// 메이커 M3 R4-1(2026-11-22) 거절·되돌리기 단추 — 문구 매핑과 소스 계약. 실제 DB·서버 0.
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const code = (s) => s.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");

test("decideMessage 거절: 성공·DB 사유별 고정 문구, 모르는 사유·오류·모양 이상은 실패 고정 문구", () => {
  assert.deepEqual(decideMessage("reject", { data: { ok: true, state: "rejected" } }), { ok: true, message: "제안을 거절했습니다." });
  for (const reason of ["forbidden", "busy", "applied", "not_proposed"]) {
    const r = decideMessage("reject", { data: { ok: false, reason } });
    assert.equal(r.ok, false); assert.notEqual(r.message, DECIDE_FAILED, reason);
  }
  assert.match(decideMessage("reject", { data: { ok: false, reason: "busy" } }).message, /5분/);
  assert.match(decideMessage("reject", { data: { ok: false, reason: "applied" } }).message, /되돌리기/);
  for (const res of [null, undefined, {}, { error: { message: "function public.mall_builder_photo_proposal_reject does not exist" } },
    { data: null }, { data: [] }, { data: "rejected" }, { data: { ok: true, state: "reverted" } }, { data: { ok: false, reason: "toString" } },
    { data: { ok: false, reason: "conflict" } }, { data: { ok: "true", state: "rejected" } }]) {
    assert.deepEqual(decideMessage("reject", res), { ok: false, message: DECIDE_FAILED }, JSON.stringify(res));
  }
});

test("decideMessage 되돌리기: 0107 revert 응답만, 거절 응답·사유는 섞이지 않음", () => {
  assert.deepEqual(decideMessage("revert", { data: { ok: true, state: "reverted" } }), { ok: true, message: "이전 대표사진으로 되돌렸습니다." });
  for (const reason of ["forbidden", "not_applied", "conflict"]) assert.notEqual(decideMessage("revert", { data: { ok: false, reason } }).message, DECIDE_FAILED);
  for (const res of [{ data: { ok: true, state: "rejected" } }, { data: { ok: false, reason: "busy" } }, { error: { code: "P0001" } }, { data: { ok: false, reason: "__proto__" } }])
    assert.deepEqual(decideMessage("revert", res), { ok: false, message: DECIDE_FAILED }, JSON.stringify(res));
});

test("문구에 원문 오류·경로·번호가 나가지 않는다", () => {
  const all = ["reject", "revert"].flatMap((k) => ["forbidden", "busy", "applied", "not_proposed", "not_applied", "conflict", "x"].map((reason) => decideMessage(k, { data: { ok: false, reason } }).message));
  for (const m of all) assert.ok(!/[0-9a-f]{8}-|\/|function|mall_builder|error/i.test(m), m);
});

test("isProposalId: 소문자 UUID만", () => {
  assert.ok(isProposalId("abcdef12-3456-4abc-8def-0123456789ab"));
  for (const v of ["", "x", "ABCDEF12-3456-4ABC-8DEF-0123456789AB", " abcdef12-3456-4abc-8def-0123456789ab", "abcdef12-3456-4abc-8def-0123456789ab0", null, 5, undefined])
    assert.equal(isProposalId(v), false, String(v));
});

test("서버 액션 소스 계약: 회원 세션 RPC 두 개만·서버 키 0·표 쓰기 0·원문 오류 주소 미포함·몰 이름 재검사", () => {
  const s = code(src("src/app/s/[store]/admin/products/proposals/actions.ts"));
  assert.match(src("src/app/s/[store]/admin/products/proposals/actions.ts"), /^"use server";/);
  const rpcs = [...s.matchAll(/\.rpc\("([a-z_]+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(rpcs, ["mall_builder_photo_apply_revert", "mall_builder_photo_proposal_reject"]);
  assert.ok(!/createAdminClient|supabase\/admin|SERVICE_ROLE|SECRET_KEY/.test(s));
  assert.ok(!/\.from\(|\.insert\(|\.update\(|\.delete\(|\.upsert\(/.test(s), "표 직접 접근 0");
  assert.ok(!/error\.message|\.message\)/.test(s.replace(/r\.message|message: DECIDE_FAILED/g, "")), "원문 오류 문구를 주소에 싣지 않음");
  assert.ok(/slugError\(slug\)/.test(s) && /isProposalId\(proposalId\)/.test(s));
  assert.ok(!/console\./.test(s));
});

test("화면 소스 계약: 거절은 제안됨에만, 되돌리기는 적용됨에만, 적용 단추·적용 경로 호출 없음, 확인 상자 사용", () => {
  const page = code(src("src/app/s/[store]/admin/products/proposals/page.tsx"));
  assert.match(page, /r\.status === "proposed" && <DecideButton kind="reject"/);
  assert.match(page, /r\.status === "applied" && <DecideButton kind="revert"/);
  assert.ok(!/proposals\/apply|kind="apply"/.test(page), "적용 단추 0(적용 경로 승인 전)");
  const btn = code(src("src/app/s/[store]/admin/products/proposals/decide-button.tsx"));
  assert.match(btn, /useInlineConfirm\(\)/); assert.match(btn, /onSubmit=\{c\.guard\(/); assert.match(btn, /useFormStatus\(\)/);
  assert.ok(!/window\.confirm|confirm\(/.test(btn.replace(/useInlineConfirm/g, "")));
  assert.match(btn, /min-h-11/); // 누르기 크기 44px
});

test("R4-2 철회 문구: 같은 0108 응답을 공급사 문구로, 거절·되돌리기 문구와 섞이지 않음", () => {
  assert.deepEqual(decideMessage("withdraw", { data: { ok: true, state: "rejected" } }), { ok: true, message: "제안을 철회했습니다." });
  for (const reason of ["forbidden", "busy", "applied", "not_proposed"]) {
    const w = decideMessage("withdraw", { data: { ok: false, reason } }).message;
    assert.notEqual(w, DECIDE_FAILED, reason);
    if (reason !== "not_proposed") assert.notEqual(w, decideMessage("reject", { data: { ok: false, reason } }).message, reason);
  }
  for (const res of [{ data: { ok: true, state: "reverted" } }, { data: { ok: false, reason: "conflict" } }, { data: { ok: false, reason: "hasOwnProperty" } }, { error: {} }])
    assert.deepEqual(decideMessage("withdraw", res), { ok: false, message: DECIDE_FAILED }, JSON.stringify(res));
});

test("R4-2 공급사 화면·액션 소스 계약: 0108 RPC 하나·서버 키 0·표 쓰기 0, 철회는 본인이 만든 제안됨에만, supplier 제안만 읽음", () => {
  const a = code(src("src/app/s/[store]/supplier/products/proposals/actions.ts"));
  assert.deepEqual([...a.matchAll(/\.rpc\("([a-z_]+)"/g)].map((m) => m[1]), ["mall_builder_photo_proposal_reject"]);
  assert.match(a, /decideMessage\("withdraw"/);
  assert.ok(!/createAdminClient|supabase\/admin|SERVICE_ROLE|SECRET_KEY|\.from\(|\.insert\(|\.update\(|\.delete\(|console\./.test(a));
  assert.ok(/slugError\(slug\)/.test(a) && /isProposalId\(proposalId\)/.test(a));
  const p = code(src("src/app/s/[store]/supplier/products/proposals/page.tsx"));
  assert.match(p, /r\.status === "proposed" && r\.created_by === user\.id && me\.status === "active"/);
  assert.match(p, /kind="withdraw"/);
  assert.ok(!/kind="(reject|revert)"/.test(p), "공급사 화면에 거절·되돌리기 단추 0");
  assert.match(p, /\.eq\("origin", "supplier"\)/);
  assert.ok(!/\.insert\(|\.update\(|\.delete\(|createAdminClient/.test(p));
  assert.match(code(src("src/app/s/[store]/supplier/products/page.tsx")), /supplier\/products\/proposals/);
});
