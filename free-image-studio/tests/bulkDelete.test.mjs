import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { STATUS_PICKS, bulkDeleteMessage, deleteKind, deletableIds, idsByStatus, keepDeletable, toggleMany } from "../src/lib/studio/bulkDelete.ts";

// 카드에 보이는 버튼과 같은 모양의 줄(jobsView buildRows가 만드는 actions)
const row = (id, phase, actions) => ({ requestId: id, phase, actions });
const ROWS = [
  row("a", "done", ["save", "again", "dismiss"]),
  row("b", "failed", ["restart", "dismiss"]),
  row("c", "cancelled", ["restart", "dismiss"]),
  row("d", "interrupted", ["restart", "dismiss"]),
  row("e", "unknown", ["confirm", "replace", "discard"]),
  row("f", "rejected", ["discard"]),
  row("g", "gone", ["discard"]),
  row("h", "queued", ["cancel"]),
  row("i", "running", ["cancel"]),
  row("j", "sending", []),
  row("k", "waiting", ["confirm"]),
];

test("지울 수 있는 줄은 카드에 「지우기」·「기록에서 지우기」가 있는 줄뿐 — 대기·그리는 중·보내는 중·접수됨은 제외", () => {
  assert.equal(deleteKind(ROWS[0]), "dismiss");
  assert.equal(deleteKind(ROWS[4]), "discard");
  assert.equal(deleteKind(ROWS[7]), null);
  assert.equal(deleteKind(ROWS[9]), null);
  assert.deepEqual(deletableIds(ROWS), ["a", "b", "c", "d", "e", "f", "g"]);
});

test("상태별 선택 — 완료만 / 실패·취소(중단 포함)만 / 확인 필요(받았는지 모름·접수 안 됨·목록에 없음)만", () => {
  assert.deepEqual(STATUS_PICKS.map((p) => p.label), ["완료만", "실패·취소만", "확인 필요만"]);
  assert.deepEqual(idsByStatus(ROWS, "done"), ["a"]);
  assert.deepEqual(idsByStatus(ROWS, "failed"), ["b", "c", "d"]);
  assert.deepEqual(idsByStatus(ROWS, "check"), ["e", "f", "g"]);
});

test("전체·묶음 선택 단추는 모두 골라져 있으면 그 대상만 해제, 아니면 모두 더함(다른 묶음 선택은 그대로)", () => {
  const s1 = toggleMany(new Set(["z"]), ["a", "b"]);
  assert.deepEqual([...s1].sort(), ["a", "b", "z"]);
  const s2 = toggleMany(s1, ["a", "b"]);
  assert.deepEqual([...s2], ["z"]);
  const s3 = toggleMany(new Set(["a"]), ["a", "b"]);
  assert.deepEqual([...s3].sort(), ["a", "b"], "일부만 골라져 있으면 나머지를 더한다");
  assert.deepEqual([...toggleMany(new Set(["a"]), [])], ["a"], "대상이 없으면 그대로");
});

test("목록이 바뀌면 고른 것 가운데 지금도 화면에 있고 지울 수 있는 것만 남김", () => {
  const kept = keepDeletable(new Set(["a", "h", "x"]), ROWS);
  assert.deepEqual([...kept], ["a"], "그리는 중(h)·사라진 줄(x)은 빠짐");
});

test("결과 알림 — 지운 수·건너뜀·실패와 저장 파일은 남는다는 안내", () => {
  assert.equal(bulkDeleteMessage({ deleted: 3, skipped: 0, failed: 0 }), "3개를 지웠습니다. 저장해 둔 그림 파일은 PC 폴더에 그대로 있습니다.");
  const m = bulkDeleteMessage({ deleted: 2, skipped: 1, failed: 1 });
  assert.match(m, /2개를 지웠습니다/);
  assert.match(m, /1개는 건너뜀/);
  assert.match(m, /1개는 지우지 못했습니다/);
});

test("화면 연결 — 카드·일괄 삭제가 같은 한 장 지우기(deleteOne)를 쓰고, 확인 창을 거쳐 차례로 지운다", () => {
  const s = readFileSync(new URL("../src/components/studio/JobsScreen.tsx", import.meta.url), "utf8");
  assert.match(s, /if \(action === "dismiss" \|\| action === "discard"\) return void \(await deleteOne\(id, action\)\);/, "카드 「지우기」도 같은 함수");
  assert.equal((s.match(/await dismissRow\(engine, id\)/g) ?? []).length, 1, "엔진 지우기 호출은 한 곳뿐");
  const bulk = s.slice(s.indexOf("const doBulkDelete"), s.indexOf("const saveGroup"));
  assert.match(bulk, /for \(const t of targets\)/, "한 장씩 차례로");
  assert.match(bulk, /isKind\(e, "invalid"\) \|\| isKind\(e, "stale"\)\) skipped\+\+/, "그사이 진행 중이 되거나 연결이 바뀐 것은 건너뜀");
  assert.match(bulk, /setSelected\(new Set\(\)\)/, "끝나면 선택을 비움");
  assert.match(s, /role="alertdialog"[^>]*aria-labelledby="bulk-title"/, "삭제 전 확인 창");
  assert.match(s, /useDismiss<HTMLButtonElement>\(confirmBulk, \(\) => setConfirmBulk\(false\)\)/, "Esc로 닫고 연 버튼으로 초점 복귀");
  assert.match(s, /ref=\{bulkOpener\} onClick=\{\(\) => setConfirmBulk\(true\)\}/, "여는 버튼에 ref");
  assert.match(s, /전체 선택\(\$\{allIds\.length\}\)/);
  assert.match(s, /이 묶음 전체 선택\(\$\{ids\.length\}\)/);
  assert.match(s, /\{deleteKind\(r\) && \(\s*<label/, "지울 수 있는 카드에만 체크 칸");
});

test("기록만 지우기도 실행 직전 재확인(Mac QA 반례) — 보내는 중·지금 엔진 목록에 있는 받은 작업은 지우지 않고 건너뜀", () => {
  const s = readFileSync(new URL("../src/components/studio/JobsScreen.tsx", import.meta.url), "utf8");
  const one = s.slice(s.indexOf("const deleteOne = async"), s.indexOf("// 확인 창이 열리면"));
  const discard = one.slice(one.indexOf("} else {"), one.indexOf("if (await engine.forget("));
  assert.match(discard, /engine\.submissions\(\)\.find\(\(s\) => s\.requestId === id\)/, "지금 기록 상태를 다시 읽음");
  assert.match(discard, /if \(!sub\) throw new EngineError\("invalid"/, "기록을 못 찾으면(읽기 실패로 빈 목록) 지우지 않음");
  assert.ok(discard.indexOf("if (!sub)") < discard.indexOf('sub.state === "pending"'), "찾았는지부터 확인");
  assert.match(discard, /sub\.state === "pending"\) throw new EngineError\("invalid"/, "보내는 중이면 지우지 않음");
  assert.match(discard, /sub\.state === "accepted" && sub\.jobId && engine\.inCurrentScope\(id\) && \(await engine\.listJobs\(\)\)\.some\(\(j\) => j\.id === sub\.jobId\)/, "받았고 지금 목록에 있으면");
  assert.match(discard, /throw new EngineError\("invalid"/, "invalid로 던져 일괄 삭제에서는 건너뜀으로 셈");
  assert.ok(one.indexOf("} else {") < one.indexOf("if (await engine.forget("), "재확인이 forget보다 먼저");
});
