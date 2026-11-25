import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ACTIVE_PHASES, DONE_LIMIT, elapsedLabel, splitQueue, thumbTargets } from "../src/lib/studio/queueView.ts";

const row = (id, phase, at, seconds) => ({ requestId: id, title: id, prompt: "", at, phase, inScope: true, actions: [], result: seconds == null ? undefined : { seconds } });

test("대기열 나누기 — 대기·진행은 먼저 넣은 순, 끝난 작업은 최근 순·최대 100개", () => {
  const rows = [row("a", "queued", 30), row("b", "done", 10, 90), row("c", "running", 20), row("d", "failed", 40), row("e", "unknown", 5), row("f", "cancelled", 50)];
  const q = splitQueue(rows);
  assert.deepEqual(q.active.map((r) => r.requestId), ["e", "c", "a"]);
  assert.deepEqual(q.done.map((r) => r.requestId), ["f", "d", "b"]);
  assert.equal(q.doneTotal, 3);
  for (const p of ["sending", "unknown", "waiting", "queued", "running"]) assert.ok(ACTIVE_PHASES.includes(p), p);
  for (const p of ["done", "failed", "cancelled", "interrupted", "gone", "rejected"]) assert.ok(!ACTIVE_PHASES.includes(p), p);
  const many = Array.from({ length: 130 }, (_, i) => row(`x${i}`, "done", i));
  const m = splitQueue(many);
  assert.equal(m.done.length, DONE_LIMIT);
  assert.equal(m.doneTotal, 130);
  assert.equal(m.done[0].requestId, "x129");
});

test("걸린 시간 표시", () => {
  assert.equal(elapsedLabel(90), "걸린 시간 1분 30초");
  assert.equal(elapsedLabel(8.4), "걸린 시간 8초");
  assert.equal(elapsedLabel(undefined), "");
  assert.equal(elapsedLabel(-1), "");
});

test("화면 — 좌측 메뉴 「작업 대기열」, /queue는 갤러리와 같은 화면을 대기열 보기로, 버튼·기록은 공용", () => {
  const sb = readFileSync(new URL("../src/components/Sidebar.tsx", import.meta.url), "utf8");
  assert.match(sb, /href: "\/create"[^\n]*\n\s*\{ href: "\/queue", icon: "📋", label: "작업 대기열"/, "이미지 생성 바로 아래");
  const page = readFileSync(new URL("../src/app/(dashboard)/queue/page.tsx", import.meta.url), "utf8");
  assert.match(page, /await requireProgramAccess\(\)/, "권한 판정");
  assert.match(page, /<JobsScreen memberId=\{user\.id\} mode="queue" \/>/);
  const s = readFileSync(new URL("../src/components/studio/JobsScreen.tsx", import.meta.url), "utf8");
  assert.match(s, /mode = "gallery"/, "갤러리는 기본 그대로");
  assert.equal((s.match(/\{renderInfo\(r\)\}/g) || []).length, 2, "카드·줄이 같은 설명·버튼");
  assert.match(s, /queue\.active\.map\(renderRow\)/);
  assert.match(s, /queue\.done\.map\(renderRow\)/);
  assert.match(s, /\{mode === "gallery" && \(\s*<span role="group" aria-label="보기"/, "묶음/전체 보기는 갤러리에서만");
});

test("대기열 미리보기 — 끝난 106·성공 103·표시 완료 97이면 요청 97, 화면 밖·다른 엔진·이미 받은 것 0 (Master msg_77e0a4c56284·msg_69afa988f511)", () => {
  // 오래된 6개(화면 밖)는 모두 성공, 최근 100개 안에 실패 3개 → 성공 103, 표시 완료 97
  const rows = Array.from({ length: 106 }, (_, i) => ({ ...row(`r${i}`, [10, 50, 90].includes(i) ? "failed" : "done", i), jobId: `j${i}` }));
  assert.equal(rows.filter((r) => r.phase === "done").length, 103);
  const q = splitQueue(rows);
  assert.equal(q.doneTotal, 106);
  assert.equal(q.done.length, 100);
  const targets = thumbTargets(q.done, {});
  assert.equal(targets.length, 97, "표시 완료만");
  const hidden = new Set(rows.slice(0, 6).map((r) => r.requestId));
  assert.equal(targets.filter((r) => hidden.has(r.requestId)).length, 0, "화면 밖 0");
  // 다른 엔진 소속·jobId 없음·이미 받은 미리보기는 요청하지 않음(캐시 재사용)
  const other = q.done.map((r, i) => (i === 0 ? { ...r, inScope: false } : i === 1 ? { ...r, jobId: undefined } : r));
  const have = { [q.done[2].requestId]: "blob:x" };
  const skipped = [q.done[0], q.done[1], q.done[2]].filter((r) => r.phase === "done").length;
  assert.equal(thumbTargets(other, have).length, 97 - skipped);
  assert.equal(rows.length, 106, "기록은 그대로");
});

test("화면 — 대기열 모드만 미리보기 대상을 표시 범위로, 갤러리는 그대로", () => {
  const s = readFileSync(new URL("../src/components/studio/JobsScreen.tsx", import.meta.url), "utf8");
  assert.match(s, /const targets = mode === "queue" \? thumbTargets\(queue\.done, shownThumbs\) : rows;\s*for \(const r of targets\) \{\s*const key = thumbKey\(memberId, scope, r\);\s*if \(!key \|\| shownThumbs\[r\.requestId\] \|\| thumbLoading\.current\.has\(key\)\) continue;/);
});

// 화면 소스의 thumbKey·createHolder를 떼어 실제로 돌린다(React 없이)
function loadThumbParts() {
  const src = readFileSync(new URL("../src/components/studio/JobsScreen.tsx", import.meta.url), "utf8");
  const a = src.indexOf("export const thumbKey = ");
  const b = src.indexOf(";\n", a);
  const key = src.slice(a, b + 1).replace("export ", "").replace(/\(member: string, scope: string \| null, r: Pick<Row, "phase" \| "jobId" \| "inScope">\)/, "(member, scope, r)");
  const c = src.indexOf("function createHolder<T>(init: T) {");
  const d = src.indexOf("\n}\n", c);
  const holder = src.slice(c, d + 2).replace("function createHolder<T>(init: T)", "function createHolder(init)").replace("(x: T)", "(x)");
  return new Function(`${key}\n${holder}\nreturn { thumbKey, createHolder };`)();
}

// 화면과 같은 규칙의 작은 모형: 캐시 {url,key}, 표시표 = 지금 열쇠와 같은 것만,
// 늦은 응답은 접수 번호별 현재 전체 열쇠와 다르면 버림, 편집창은 연 순간의 열쇠와 최신 열쇠가 같을 때만
function model() {
  const { thumbKey, createHolder } = loadThumbParts();
  const now = createHolder(new Map());
  let cache = {};
  let overlay = null;
  const revoked = [];
  let n = 0;
  let cur = { member: "", scope: null, rows: [] };
  const render = (member, scope, rows) => {
    cur = { member, scope, rows };
    now.set(new Map(rows.map((r) => [r.requestId, thumbKey(member, scope, r)])));
    const shown = {};
    for (const r of rows) {
      const k = thumbKey(member, scope, r);
      const e = cache[r.requestId];
      if (k && e && e.key === k) shown[r.requestId] = e.url;
    }
    // 편집창: 최신 같은 접수의 열쇠가 연 순간과 같을 때만, 아니면 닫고 비움
    let overlayRow = null;
    if (overlay) {
      const c = rows.find((x) => x.requestId === overlay.requestId);
      overlayRow = c && thumbKey(member, scope, c) === overlay.key ? c : null;
      if (!overlayRow) overlay = null;
    }
    return { shown, overlayRow };
  };
  const start = (r) => {
    const key = thumbKey(cur.member, cur.scope, r);
    const id = r.requestId;
    return () => {
      if (!key || now.get().get(id) !== key) return false;
      const url = `blob:${++n}`;
      const old = cache[id];
      if (old && old.url !== url) revoked.push(old.url);
      cache = { ...cache, [id]: { url, key } };
      return true;
    };
  };
  const openOverlay = (r) => (overlay = { requestId: r.requestId, key: thumbKey(cur.member, cur.scope, r) });
  return { thumbKey, render, start, openOverlay, revoked, cache: () => cache, overlay: () => overlay };
}
const R = (id, extra = {}) => ({ requestId: id, phase: "done", jobId: `j-${id}`, inScope: true, title: "", prompt: "", at: 0, actions: [], ...extra });

test("열쇠 경계(Master msg_647602b44feb) — 회원|연결|작업, 지금 범위 완료에만", () => {
  const { thumbKey } = loadThumbParts();
  const r = { phase: "done", jobId: "j1", inScope: true };
  assert.equal(thumbKey("m1", "s1", r), "m1|s1|j1");
  assert.equal(thumbKey("m1", null, r), null);
  assert.equal(thumbKey("m1", "s1", { ...r, inScope: false }), null);
  assert.equal(thumbKey("m1", "s1", { ...r, phase: "running" }), null);
  assert.equal(thumbKey("m1", "s1", { ...r, jobId: undefined }), null);
  assert.notEqual(thumbKey("m1", "s1", r), thumbKey("m1", "s2", r));
  assert.notEqual(thumbKey("m1", "s1", r), thumbKey("m2", "s1", r));
  assert.notEqual(thumbKey("m1", "s1", r), thumbKey("m1", "s1", { ...r, jobId: "j2" }), "같은 접수의 새 작업 번호");
});

test("미리보기 재현 — 연결·회원 교체, 같은 접수의 새 작업 번호에서 늦은 옛 응답이 캐시 덮기 0, 옛 주소 정리, 같은 범위 97·숨은 0", () => {
  // 연결 교체: 옛 그림 표시 0, 늦은 옛 응답 버림
  let x = model();
  const rows = [R("a"), R("b")];
  x.render("m1", "s1", rows);
  const lateLink = x.start(rows[0]);
  x.render("m1", "s2", rows);
  assert.equal(x.start(rows[0])(), true);
  const kept = x.cache().a;
  assert.equal(lateLink(), false, "연결 교체 전 응답 버림");
  assert.deepEqual(x.cache().a, kept);
  // 회원 교체
  x = model();
  x.render("m1", "s1", rows);
  const lateMember = x.start(rows[1]);
  x.render("m2", "s1", rows);
  assert.equal(lateMember(), false);
  assert.deepEqual(x.render("m2", "s1", rows).shown, {});
  // 같은 회원·연결, 같은 접수에 새 작업 번호(다시 시작) → 이전 작업의 늦은 응답이 새 캐시를 덮지 못함
  x = model();
  x.render("m1", "s1", [R("a", { jobId: "old" })]);
  const lateJob = x.start(R("a", { jobId: "old" }));
  const fresh = [R("a", { jobId: "new" })];
  x.render("m1", "s1", fresh);
  assert.equal(x.start(fresh[0])(), true);
  const newEntry = x.cache().a;
  assert.equal(lateJob(), false, "이전 작업 응답 버림");
  assert.deepEqual(x.cache().a, newEntry, "새 작업 캐시 유지");
  assert.equal(x.render("m1", "s1", fresh).shown.a, newEntry.url);
  // 같은 접수를 새 연결에서 다시 받으면 옛 주소 정리
  x = model();
  x.render("m1", "s1", rows);
  x.start(rows[0])();
  const first = x.cache().a.url;
  x.render("m1", "s2", rows);
  x.start(rows[0])();
  assert.deepEqual(x.revoked, [first]);
  // 같은 범위 회귀: 끝난 106·표시 완료 97 → 요청 97·숨은 0·표시 97·재요청 0
  x = model();
  const many = Array.from({ length: 106 }, (_, i) => R(`r${i}`, { phase: [10, 50, 90].includes(i) ? "failed" : "done", at: i }));
  const q = splitQueue(many);
  let view = x.render("m1", "s1", many);
  const targets = thumbTargets(q.done, view.shown).filter((r) => x.thumbKey("m1", "s1", r));
  assert.equal(targets.length, 97);
  const hidden = new Set(many.slice(0, 6).map((r) => r.requestId));
  assert.equal(targets.filter((r) => hidden.has(r.requestId)).length, 0);
  for (const r of targets) x.start(r)();
  view = x.render("m1", "s1", many);
  assert.equal(Object.keys(view.shown).length, 97);
  assert.equal(thumbTargets(q.done, view.shown).length, 0);
});

test("열린 문구 편집창 재현(Master msg_2b19f8e2edba) — 회원·연결·작업이 바뀌면 닫히고 비워지며, 같으면 유지", () => {
  const rows = [R("a"), R("b")];
  // 같으면 유지(3초 갱신으로 목록이 새로 와도)
  let x = model();
  x.render("m1", "s1", rows);
  x.openOverlay(rows[0]);
  assert.equal(x.render("m1", "s1", rows.map((r) => ({ ...r }))).overlayRow?.requestId, "a");
  // 연결 교체 → 닫힘, 다시 원래 연결로 돌아와도 저절로 다시 열리지 않음
  x.render("m1", "s2", rows);
  assert.equal(x.overlay(), null);
  assert.equal(x.render("m1", "s1", rows).overlayRow, null);
  // 회원 교체 → 닫힘
  x = model();
  x.render("m1", "s1", rows);
  x.openOverlay(rows[0]);
  assert.equal(x.render("m2", "s1", rows).overlayRow, null);
  // 같은 접수에 새 작업 번호 → 닫힘(이전 그림으로 저장 0)
  x = model();
  x.render("m1", "s1", rows);
  x.openOverlay(rows[0]);
  assert.equal(x.render("m1", "s1", [R("a", { jobId: "new" }), rows[1]]).overlayRow, null);
  // 작업이 목록에서 사라지거나 완료가 아니게 되면 닫힘
  x = model();
  x.render("m1", "s1", rows);
  x.openOverlay(rows[0]);
  assert.equal(x.render("m1", "s1", [rows[1]]).overlayRow, null);
  x = model();
  x.render("m1", "s1", rows);
  x.openOverlay(rows[0]);
  assert.equal(x.render("m1", "s1", [R("a", { inScope: false }), rows[1]]).overlayRow, null, "이전 연결 접수가 됨");
});

test("화면 소스 계약 — 표시표·전체 열쇠 대조·편집창 최신 대조·열쇠별 새 창", () => {
  const s = readFileSync(new URL("../src/components/studio/JobsScreen.tsx", import.meta.url), "utf8");
  assert.match(s, /const e = thumbs\[r\.requestId\];\s*if \(k && e && e\.key === k\) o\[r\.requestId\] = e\.url;/);
  assert.equal((s.match(/[^w]thumbs\[r\.requestId\]/g) || []).length, 1, "원래 캐시는 표시표 만들 때만");
  assert.ok((s.match(/shownThumbs\[r\.requestId\]/g) || []).length >= 5);
  assert.match(s, /useEffect\(\(\) => now\.set\(new Map\(rows\.map\(\(r\) => \[r\.requestId, thumbKey\(memberId, scope, r\)\]\)\)\)\);/);
  assert.match(s, /if \(now\.get\(\)\.get\(id\) !== key\) return;/, "늦은 응답은 접수별 현재 전체 열쇠로 대조");
  assert.match(s, /if \(old && old\.url !== url\) URL\.revokeObjectURL\(old\.url\);/);
  assert.equal((s.match(/\{!!thumbKey\(memberId, scope, r\) && \(/g) || []).length, 2, "바나나·문구 넣기");
  // 편집창
  assert.match(s, /const cur = rows\.find\(\(x\) => x\.requestId === overlayOpen\.requestId\);\s*return cur && thumbKey\(memberId, scope, cur\) === overlayOpen\.key \? cur : null;/);
  assert.match(s, /if \(overlayOpen && !overlayRow\) setOverlayOpen\(null\);/);
  assert.match(s, /setOverlayOpen\(\{ requestId: r\.requestId, key: thumbKey\(memberId, scope, r\)! \}\);/);
  assert.match(s, /key=\{overlayOpen\?\.key \?\? overlayRow\.requestId\}/, "열쇠별로 새 창 — 이전 창의 늦은 그림 응답이 새 창에 안 들어감");
  assert.ok(!/setOverlayRow/.test(s));
});
