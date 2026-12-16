// 권한 판정 순서 시험 — 정지 → 관리자 → 핸드폰 → FREE → 구독 → 개별 부여 → 최소 등급 없음 → 등급+사용기간
import { test } from "node:test";
import assert from "node:assert/strict";
import { decideAccess } from "./accessRule.ts";

const now = new Date("2026-12-16T12:00:00Z");
const past = "2026-12-01T00:00:00Z";
const future = "2027-01-01T00:00:00Z";
const member = { is_suspended: false, is_admin: false, phone: "010-1234-5678", gradeOrder: 1 };
const prog = { badges: [], required_grade_id: "g", requiredGradeOrder: 1 };
const base = { profile: member, program: prog, subscriptions: [], grant: null, now };

test("정지 계정은 관리자여도 막힌다", () => {
  assert.equal(decideAccess({ ...base, profile: { ...member, is_suspended: true, is_admin: true } }), "suspended");
});
test("관리자는 핸드폰·권한 없이 통과", () => {
  assert.equal(decideAccess({ ...base, profile: { is_admin: true, phone: null } }), "ok");
});
test("핸드폰이 없으면 FREE 여도 막힌다", () => {
  assert.equal(decideAccess({ ...base, profile: { ...member, phone: null }, program: { ...prog, badges: ["free"] } }), "need_phone");
  assert.equal(decideAccess({ ...base, profile: { ...member, phone: "02-123-4567" } }), "need_phone");
});
test("FREE 배지는 등급·부여 없이 통과", () => {
  assert.equal(decideAccess({ ...base, profile: { ...member, gradeOrder: null }, program: { ...prog, badges: ["free"] } }), "ok");
});
test("활성 구독은 통과, 만료 구독은 아님", () => {
  assert.equal(decideAccess({ ...base, subscriptions: [{ status: "active", expires_at: future }] }), "ok");
  assert.equal(decideAccess({ ...base, subscriptions: [{ status: "active", expires_at: past }] }), "no_access");
});
test("개별 부여 사용기간이 남아 있으면 통과, 지났으면 아님", () => {
  assert.equal(decideAccess({ ...base, grant: { expires_at: future } }), "ok");
  assert.equal(decideAccess({ ...base, grant: { expires_at: null } }), "ok");
  assert.equal(decideAccess({ ...base, grant: { expires_at: past } }), "no_access");
});
test("최소 등급이 없는 프로그램은 로그인·핸드폰 회원 통과(현재 운영 DB 상태)", () => {
  assert.equal(decideAccess({ ...base, program: { badges: [], required_grade_id: null } }), "ok");
});
test("등급만으로는 열리지 않는다", () => {
  assert.equal(decideAccess({ ...base, profile: { ...member, gradeOrder: 5 } }), "no_access");
});
test("프로그램 행이 없거나 꺼져 있으면 관리자 외 차단", () => {
  assert.equal(decideAccess({ ...base, program: null }), "no_access");
});
