import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  sectionLabel, unsavedOthersMessage, emptyGuard, guardReduce, isDirty, anyDirty, shouldAsk, isNewResult, okByMessage,
} from "../src/lib/unsavedForms.ts";

// 「쇼핑몰 정보」 저장 안 한 변경 감시 — Master msg_68a753eed355 v3 계약(U1~U12·상태 동일 throw·제출 뒤 입력·bubbles:true).
// 순수 상태기계·결과 판정 + 소스 계약. 실제 브라우저 동작은 Mac 실화면 검수.
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const code = (s) => s.replace(/\/\/.*$/gm, "");
const run = (...evs) => evs.reduce((s, ev) => guardReduce(s, ev), emptyGuard());
const inA = { t: "input", id: "A", label: "몰 기본 정보" };
const inB = { t: "input", id: "B", label: "입금 기한 자동 취소" };

test("문구: sectionLabel·unsavedOthersMessage", () => {
  assert.equal(sectionLabel("  입금 기한\n  자동 취소 "), "입금 기한 자동 취소");
  assert.equal(sectionLabel(""), "이름 없는 묶음");
  assert.equal(sectionLabel("가".repeat(41)), `${"가".repeat(40)}…`);
  assert.equal(unsavedOthersMessage([]), null);
  const one = unsavedOthersMessage(["몰 기본 정보", "몰 기본 정보"]);
  assert.equal(one.match(/「/g).length, 1); assert.match(one, /그래도 이 묶음만 저장할까요\?$/);
  const many = unsavedOthersMessage(["a", "b", "c", "d", "e", "f", "g"]);
  assert.equal(many.match(/「/g).length, 5); assert.match(many, /외 2개/);
});

test("U1 한 폼 입력 → 그 폼만 변경, 자기 제출은 묻지 않음", () => {
  const s = run(inA);
  assert.ok(isDirty(s, "A")); assert.ok(!isDirty(s, "B"));
  assert.equal(shouldAsk(s, "A"), null);
});

test("U2 두 폼 변경 → 한쪽 제출 시 다른 묶음 이름으로 물음, 「그래도 저장」은 1회만 통과", () => {
  let s = run(inA, inB);
  assert.match(shouldAsk(s, "A"), /「입금 기한 자동 취소」/);
  s = guardReduce(s, { t: "allow", id: "A" });
  assert.equal(shouldAsk(s, "A"), null);
  s = guardReduce(s, { t: "submit", id: "A" });
  assert.equal(s.bypass, null);
  assert.ok(shouldAsk(s, "A"), "같은 폼 두 번째 제출은 다시 물음");
  assert.ok(isDirty(s, "A"), "통과만 했지 표시는 지우지 않음");
});

test("U3 성공 결과 → 그 폼만 깨끗, 다른 폼 유지", () => {
  const s = run(inA, inB, { t: "submit", id: "A" }, { t: "result", id: "A", ok: true, keepsInput: true });
  assert.ok(!isDirty(s, "A")); assert.ok(isDirty(s, "B")); assert.ok(anyDirty(s));
});

test("U4 실패 결과: 입력 유지 폼은 변경 유지, 기본값으로 되돌리는 폼은 깨끗", () => {
  const keep = run(inA, { t: "submit", id: "A" }, { t: "result", id: "A", ok: false, keepsInput: true });
  assert.ok(isDirty(keep, "A"));
  const reset = run(inA, { t: "submit", id: "A" }, { t: "result", id: "A", ok: false, keepsInput: false });
  assert.ok(!isDirty(reset, "A"));
});

test("U5 실패 뒤 재입력·재제출 → 다른 폼이 변경 중이면 다시 물음", () => {
  let s = run(inA, inB, { t: "allow", id: "A" }, { t: "submit", id: "A" }, { t: "result", id: "A", ok: false, keepsInput: true }, inA);
  assert.ok(shouldAsk(s, "A"));
  s = guardReduce(s, { t: "submit", id: "B" });
  assert.ok(isDirty(s, "A"));
});

test("U6 모든 폼 성공 → 떠날 때 경고 없음", () => {
  const s = run(inA, inB, { t: "submit", id: "A" }, { t: "result", id: "A", ok: true, keepsInput: true },
    { t: "submit", id: "B" }, { t: "result", id: "B", ok: true, keepsInput: true });
  assert.equal(anyDirty(s), false);
});

test("U7 결과 없음(첫 렌더·throw로 상태 그대로) → 상태 불변 / 모르는 폼 결과 무시", () => {
  const s = run(inA, { t: "submit", id: "A" });
  assert.equal(isNewResult(false, false, null, {}), false, "첫 렌더");
  const st = { error: null, message: null };
  assert.equal(isNewResult(true, false, { state: st }, st), false, "throw — 같은 상태 참조");
  assert.equal(isNewResult(true, true, { state: st }, { ...st }), false, "아직 대기 중");
  assert.equal(isNewResult(true, false, null, { ...st }), false, "기록된 제출 없음");
  assert.equal(isNewResult(true, false, { state: st }, { ...st }), true, "새 상태 = 결과");
  assert.deepEqual(guardReduce(s, { t: "result", id: "Z", ok: true, keepsInput: true }), s);
  assert.ok(isDirty(s, "A"), "결과 이벤트가 없으면 변경 유지");
});

test("U8 폼 안 자체 확인 상자의 「확인」(confirmYes) 제출은 묻지 않음", () => {
  const s = run(inA, inB);
  assert.equal(shouldAsk(s, "A", { confirmYes: true }), null);
});

test("U9 제출 뒤 새 입력 → 성공 결과여도 변경 유지(세대번호)", () => {
  const s = run(inA, { t: "submit", id: "A" }, inA, { t: "result", id: "A", ok: true, keepsInput: true });
  assert.ok(isDirty(s, "A"));
});

test("U10 같은 폼 두 번 제출(사이 입력 없음) → 마지막 결과 성공 1회로 깨끗", () => {
  const s = run(inA, { t: "submit", id: "A" }, { t: "submit", id: "A" }, { t: "result", id: "A", ok: true, keepsInput: true });
  assert.ok(!isDirty(s, "A"));
});

test("U11 기본값으로 되돌리는 폼(keepsInput=false): 제출 뒤 입력이 있어도 결과 뒤 깨끗", () => {
  for (const ok of [true, false]) {
    const s = run(inA, { t: "submit", id: "A" }, inA, { t: "result", id: "A", ok, keepsInput: false });
    assert.ok(!isDirty(s, "A"), String(ok));
  }
});

test("U12 떨어져 나간 폼(alive=false)은 묻기·경고에서 빠짐 / 컨테이너 밖 폼은 감시 코드가 거름", () => {
  const s = run(inA, inB);
  const alive = (id) => id !== "B";
  assert.equal(shouldAsk(s, "A", { alive }), null);
  assert.equal(anyDirty(s, (id) => id === "Z"), false);
  const g = code(src("src/app/s/[store]/admin/settings/unsaved-guard.tsx"));
  assert.match(g, /!root\.contains\(form\)/);
  assert.match(g, /data-unsaved-skip/);
});

test("okByMessage: 오류 없음 + 안내 문구 있음만 성공", () => {
  assert.equal(okByMessage({ error: null, message: "저장했습니다." }), true);
  for (const s of [{ error: "x", message: null }, { error: null, message: null }, { error: null, message: "" }, { error: "x", message: "y" }])
    assert.equal(okByMessage(s), false, JSON.stringify(s));
});

test("소스 계약: 결과 훅 — 제출 때 상태 기록·대기 종료 렌더에서 새 상태일 때만·bubbles:true", () => {
  const h = code(src("src/lib/use-save-result.ts"));
  assert.match(h, /addEventListener\("submit", onSubmit\)/);
  assert.match(h, /submitted\.current = \{ state: current\.current \}/);
  assert.match(h, /if \(was && !pending\)/);
  assert.match(h, /isNewResult\(was, pending, snap, state\)/);
  assert.match(h, /new CustomEvent<SaveResultDetail>\(SAVE_RESULT_EVENT, \{ bubbles: true, detail \}\)/);
});

test("소스 계약: 감시 — 끄기는 결과 이벤트로만(주소 변경·값 비교·goOn 해제 0), 캡처 가로채기, 떠날 때 경고", () => {
  const g = code(src("src/app/s/[store]/admin/settings/unsaved-guard.tsx"));
  assert.match(g, /addEventListener\("submit", guard, true\)/);
  assert.match(g, /addEventListener\("input", mark, true\)/);
  assert.match(g, /addEventListener\(SAVE_RESULT_EVENT, result\)/);
  assert.match(g, /e\.preventDefault\(\);\s*e\.stopPropagation\(\)/);
  assert.match(g, /"beforeunload"/);
  assert.ok(!/usePathname|useSearchParams|defaultValue|defaultChecked/.test(g));
  const goOn = g.slice(g.indexOf("function goOn"), g.indexOf("return (", g.indexOf("function goOn")));
  assert.ok(!/removeAttribute|t: "result"|delete\(/.test(goOn), "goOn은 표시를 지우지 않음");
  assert.ok(!/window\.confirm|\bconfirm\(/.test(g));
  assert.match(g, /role="alertdialog"/); assert.match(g, /min-h-11/);
});

test("소스 계약: 적용 폼 14개 훅 1회·keepsInput 표, 제외 폼 0회, 세금 키 시험 폼 skip, 화면이 전부 감쌈", () => {
  const dir = "src/app/s/[store]/admin/settings/";
  const keep = { "settings-form": true, "ai-form": true, "auto-progress-form": true, "closed-form": true, "deposit-form": true, "email-form": true, "notify-form": true,
    "payment-form": true, "tax-form": true, "policy-form": true, "cash-receipt-form": false, "guest-form": false, "restock-form": false, "return-fee-form": false };
  for (const [f, k] of Object.entries(keep)) {
    const s = code(src(`${dir}${f}.tsx`));
    const calls = [...s.matchAll(/useSaveResult\(state, pending, (\w+), (true|false)\)/g)];
    assert.equal(calls.length, 1, f); assert.equal(calls[0][2], String(k), f);
    assert.equal((s.match(/ref=\{formRef\}/g) ?? []).length, 1, f);
  }
  for (const f of ["domain-form", "logo-form"]) assert.ok(!/useSaveResult/.test(src(`${dir}${f}.tsx`)), f);
  assert.match(src(`${dir}tax-form.tsx`), /<form action=\{testAction\} data-unsaved-skip/);
  const page = src(`${dir}page.tsx`);
  assert.ok(page.indexOf("<UnsavedGuard>") < page.indexOf("<SettingsForm") && page.indexOf("<RestockForm") < page.indexOf("</UnsavedGuard>"));
});

test("U13 「그래도 저장」 뒤 제출이 일어나지 않고(입력 검사 실패 등) 칸을 고치면 1회용 통과가 사라져 다시 물음", () => {
  let s = run(inA, inB, { t: "allow", id: "A" });
  assert.equal(s.bypass, "A");
  s = guardReduce(s, inA); // 필수 칸을 고침 — submit 이벤트는 없었음
  assert.equal(s.bypass, null);
  assert.match(shouldAsk(s, "A"), /「입금 기한 자동 취소」/);
  const other = guardReduce(run(inA, inB, { t: "allow", id: "A" }), inB); // 다른 폼 입력도 통과를 버림
  assert.equal(other.bypass, null);
});

test("U14 소스 계약: goOn은 입력 검사 실패 시 통과(allow)·재제출 없이 끝남, 검사는 allow보다 먼저", () => {
  const g = code(src("src/app/s/[store]/admin/settings/unsaved-guard.tsx"));
  const goOn = g.slice(g.indexOf("function goOn"), g.indexOf("return (", g.indexOf("function goOn")));
  const v = goOn.indexOf("reportValidity()"), allow = goOn.indexOf('t: "allow"'), req = goOn.indexOf("requestSubmit(");
  assert.ok(v > 0 && v < allow && allow < req, "검사 → 통과 → 재제출 순서");
  assert.match(goOn, /if \(!skipValidation && !form\.reportValidity\(\)\) \{ setAsk\(null\); return; \}/);
  assert.match(goOn, /form\.noValidate/); assert.match(goOn, /formNoValidate/);
});

test("U15 소스 계약: 저장 취소 뒤 원래 단추나 폼 안 입력으로 초점을 되돌리고 제출하지 않음", () => {
  const guard = code(src("src/app/s/[store]/admin/settings/unsaved-guard.tsx"));
  assert.match(guard, /const active = document\.activeElement;\s*const returnFocus = submitter \?\? \(active instanceof HTMLElement && form\.contains\(active\) \? active : null\);\s*setAsk\(\{ id, form, submitter, returnFocus, message \}\)/);
  const cancel = guard.match(/function cancelAsk\(\) \{([\s\S]*?)\n  \}/)?.[1] ?? "";
  assert.match(cancel, /if \(ask\?\.returnFocus\?\.isConnected\) ask\.returnFocus\.focus\(\);\s*setAsk\(null\)/);
  assert.doesNotMatch(cancel, /requestSubmit|\bsubmit\(|\bapply\(/);
  assert.match(guard, /onClick=\{cancelAsk\}[^\n]*data-unsaved-no/);
});
