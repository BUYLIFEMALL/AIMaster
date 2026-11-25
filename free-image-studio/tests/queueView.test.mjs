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
  const c = src.indexOf("function createHolder() {");
  const d = src.indexOf("\n}\n", c);
  const holder = src.slice(c, d + 2).replace(/: string/g, "");
  return new Function(`${key}\n${holder}\nreturn { thumbKey, createHolder };`)();
}

test("이전 연결 미리보기 차단(Master msg_647602b44feb) — 열쇠 = 회원|연결|작업, 지금 범위 완료에만", () => {
  const { thumbKey } = loadThumbParts();
  const r = { phase: "done", jobId: "j1", inScope: true };
  assert.equal(thumbKey("m1", "s1", r), "m1|s1|j1");
  assert.equal(thumbKey("m1", null, r), null, "연결 없음");
  assert.equal(thumbKey("m1", "s1", { ...r, inScope: false }), null, "이전 연결 접수");
  assert.equal(thumbKey("m1", "s1", { ...r, phase: "running" }), null, "완료 아님");
  assert.equal(thumbKey("m1", "s1", { ...r, jobId: undefined }), null);
  assert.notEqual(thumbKey("m1", "s1", r), thumbKey("m1", "s2", r), "연결이 바뀌면 다른 열쇠");
  assert.notEqual(thumbKey("m1", "s1", r), thumbKey("m2", "s1", r), "회원이 바뀌면 다른 열쇠");
});

test("재현(모형) — 연결 교체 뒤 옛 그림 표시 0·늦은 응답이 캐시 덮기 0·옛 주소 정리, 같은 범위 97·숨은 0 유지", () => {
  const { thumbKey, createHolder } = loadThumbParts();
  // 화면과 같은 규칙: 캐시 {url,key}, 표시표 = 지금 열쇠와 같은 것만, 늦은 응답은 now 접두가 다르면 버림
  const run = () => {
    const now = createHolder();
    let cache = {};
    const revoked = [];
    let n = 0;
    const view = (member, scope, rows) => {
      now.set(`${member}|${scope ?? ""}`);
      const o = {};
      for (const r of rows) {
        const k = thumbKey(member, scope, r);
        const e = cache[r.requestId];
        if (k && e && e.key === k) o[r.requestId] = e.url;
      }
      return o;
    };
    const start = (member, scope, r) => {
      const key = thumbKey(member, scope, r);
      return () => {
        if (!key || !key.startsWith(`${now.get()}|`)) return false; // 늦은 응답 버림
        const url = `blob:${++n}`;
        const old = cache[r.requestId];
        if (old && old.url !== url) revoked.push(old.url);
        cache = { ...cache, [r.requestId]: { url, key } };
        return true;
      };
    };
    return { view, start, revoked, cache: () => cache };
  };
  const row = (id, extra = {}) => ({ requestId: id, phase: "done", jobId: `j-${id}`, inScope: true, ...extra });

  // 1. 같은 범위 정상: 받기 → 표시
  let x = run();
  const rows1 = [row("a"), row("b")];
  x.view("m1", "s1", rows1);
  x.start("m1", "s1", rows1[0])();
  x.start("m1", "s1", rows1[1])();
  assert.deepEqual(Object.keys(x.view("m1", "s1", rows1)), ["a", "b"]);

  // 2. 연결 교체(s1 → s2): 같은 접수 번호라도 옛 그림 표시 0(지금 범위 접수로 확인돼도 열쇠가 다름)
  assert.deepEqual(x.view("m1", "s2", rows1), {}, "이전 연결 그림 0");
  // 3. 교체 전에 시작한 늦은 응답이 교체 뒤 도착 → 캐시 덮기 0
  x = run();
  x.view("m1", "s1", rows1);
  const late = x.start("m1", "s1", rows1[0]);
  x.view("m1", "s2", rows1); // 연결 교체
  const fresh = x.start("m1", "s2", rows1[0]);
  assert.equal(fresh(), true);
  const kept = x.cache().a;
  assert.equal(late(), false, "늦은 옛 응답 버림");
  assert.deepEqual(x.cache().a, kept, "현재 캐시 그대로");
  assert.equal(x.view("m1", "s2", rows1).a, kept.url);
  // 4. 같은 접수 번호를 새 연결에서 다시 받으면 옛 주소 정리
  x = run();
  x.view("m1", "s1", rows1);
  x.start("m1", "s1", rows1[0])();
  const firstUrl = x.cache().a.url;
  x.view("m1", "s2", rows1);
  x.start("m1", "s2", rows1[0])();
  assert.deepEqual(x.revoked, [firstUrl], "옛 그림 주소 정리");
  // 5. 회원 교체: 옛 회원 늦은 응답 버림, 새 회원 화면 표시 0
  x = run();
  x.view("m1", "s1", rows1);
  const lateMember = x.start("m1", "s1", rows1[1]);
  x.view("m2", "s1", rows1);
  assert.equal(lateMember(), false);
  assert.deepEqual(x.view("m2", "s1", rows1), {});

  // 6. 같은 범위 회귀: 끝난 106·표시 완료 97 → 요청 97·숨은 0, 받은 뒤 97장 표시
  x = run();
  const rows = Array.from({ length: 106 }, (_, i) => ({ ...row(`r${i}`, { phase: [10, 50, 90].includes(i) ? "failed" : "done" }), at: i, title: "", prompt: "", actions: [] }));
  const q = splitQueue(rows);
  let shown = x.view("m1", "s1", rows);
  const targets = thumbTargets(q.done, shown).filter((r) => thumbKey("m1", "s1", r));
  assert.equal(targets.length, 97);
  const hidden = new Set(rows.slice(0, 6).map((r) => r.requestId));
  assert.equal(targets.filter((r) => hidden.has(r.requestId)).length, 0);
  for (const r of targets) x.start("m1", "s1", r)();
  shown = x.view("m1", "s1", rows);
  assert.equal(Object.keys(shown).length, 97);
  assert.equal(thumbTargets(q.done, shown).length, 0, "다시 받지 않음(캐시 재사용)");
});

test("화면 소스 계약 — 그리기는 표시표만, 늦은 응답 버림·옛 주소 정리, 크게 보기·편집은 지금 범위 완료에만", () => {
  const s = readFileSync(new URL("../src/components/studio/JobsScreen.tsx", import.meta.url), "utf8");
  assert.match(s, /const e = thumbs\[r\.requestId\];\s*if \(k && e && e\.key === k\) o\[r\.requestId\] = e\.url;/);
  assert.equal((s.match(/[^w]thumbs\[r\.requestId\]/g) || []).length, 1, "원래 캐시는 표시표 만들 때만 읽음");
  assert.ok((s.match(/shownThumbs\[r\.requestId\]/g) || []).length >= 5, "미리보기·크게 보기 링크는 표시표");
  assert.match(s, /if \(!key\.startsWith\(`\$\{now\.get\(\)\}\|`\)\) return;/);
  assert.match(s, /if \(old && old\.url !== url\) URL\.revokeObjectURL\(old\.url\);/);
  assert.equal((s.match(/\{!!thumbKey\(memberId, scope, r\) && \(/g) || []).length, 2, "바나나·문구 넣기");
  assert.match(s, /useEffect\(\(\) => now\.set\(`\$\{memberId\}\|\$\{scope \?\? ""\}`\)\);/);
});
