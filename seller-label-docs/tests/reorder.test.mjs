// 끌어서 순서 바꾸기 시험(2026-11-20, ECOM-LABEL-FILE-REORDER). 브라우저 끌기 자체가 아니라, 놓을 때 쓰는 순서 함수와
// 「화면 순서 = 출력 순서(ZIP 번호·PDF 페이지)」 대응, 화면 연결 구조를 확인한다.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { moveById } from "../src/lib/reorder.ts";
import { DEFAULT_RENAME, buildNames, moveItem } from "../src/lib/rename.ts";
import { buildFromPages } from "../src/lib/pdf/ops.ts";

const L = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
const ids = (l) => l.map((x) => x.id).join("");

test("앞·뒤로 옮기기 — 놓은 칸 자리로(기존 화살표 moveItem 과 같은 결과)", () => {
  assert.equal(ids(moveById(L, "a", "c")), "bcad");
  assert.equal(ids(moveById(L, "d", "a")), "dabc");
  assert.equal(ids(moveById(L, "b", "c")), "acbd");
  assert.equal(ids(moveById(L, "a", "c")), ids(moveItem(L, 0, 2)));
  assert.equal(ids(moveById(L, "d", "b")), ids(moveItem(L, 3, 1)));
  assert.equal(ids(L), "abcd"); // 원본 배열은 그대로
});

test("취소·잘못된 드롭은 무변경(같은 배열 그대로)", () => {
  for (const [f, t] of [["a", "a"], ["x", "b"], ["a", "x"], [null, "b"], ["a", null], [undefined, undefined], ["", "b"]]) assert.equal(moveById(L, f, t), L);
  assert.equal(moveById([], "a", "b").length, 0);
});

test("안정 식별자 — 끄는 도중 다른 칸이 빠져도 끈 칸이 옮겨짐(위치 번호가 아니라 id)", () => {
  const afterRemove = L.filter((x) => x.id !== "a"); // b c d — 끌기 시작 때 c 는 2번째였음
  assert.equal(ids(moveById(afterRemove, "c", "d")), "bdc");
  assert.equal(moveById(afterRemove, "a", "d"), afterRemove); // 끈 칸이 빠졌으면 무변경
});

test("이름 바꾸기 — 옮긴 표시 순서가 그대로 ZIP 안 파일 번호", () => {
  const items = ["사과.jpg", "배.jpg", "감.jpg"].map((n, i) => ({ id: `f${i}`, file: { name: n } }));
  const moved = moveById(items, "f2", "f0"); // 감 을 맨 앞으로
  const names = buildNames(moved.map((x) => x.file.name), DEFAULT_RENAME);
  // RenameTool: 화면 줄 i 의 이름 = names[i], ZIP 도 items.forEach((it, i) => zip.file(names[i], it.file))
  assert.deepEqual(moved.map((x) => x.file.name), ["감.jpg", "사과.jpg", "배.jpg"]);
  assert.deepEqual(names, ["상품_01.jpg", "상품_02.jpg", "상품_03.jpg"]);
});

test("PDF 페이지 정리 — 옮긴 칸 순서 그대로 출력 PDF 페이지 순서", async () => {
  const src = await PDFDocument.create();
  for (const w of [100, 200, 300]) src.addPage([w, 400]); // 폭으로 페이지 구분
  const bytes = await src.save();
  const tiles = [0, 1, 2].map((p) => ({ id: `t${p}`, src: 0, page: p }));
  const moved = moveById(tiles, "t0", "t2"); // 첫 쪽을 맨 뒤로
  const out = await PDFDocument.load(await buildFromPages([bytes], moved));
  assert.deepEqual(out.getPages().map((p) => p.getWidth()), [200, 300, 100]);
  const same = await PDFDocument.load(await buildFromPages([bytes], moveById(tiles, "t1", "t1")));
  assert.deepEqual(same.getPages().map((p) => p.getWidth()), [100, 200, 300]); // 취소 = 원래 순서
});

test("화면 연결 — 세 목록이 같은 함수로 놓고, 화살표 버튼 유지, 다른 목록·바깥 파일은 받지 않음(소스 구조)", () => {
  const r = readFileSync(new URL("../src/components/rename/RenameTool.tsx", import.meta.url), "utf8");
  const p = readFileSync(new URL("../src/components/pdf/PdfTool.tsx", import.meta.url), "utf8");
  assert.match(r, /setItems\(\(p\) => moveById\(p, from, it\.id\)\)/);
  assert.match(p, /setFiles\(\(p\) => moveById\(p, from, f\.id\)\)/);
  assert.match(p, /setTiles\(\(p\) => moveById\(p, from, t\.id\)\)/);
  for (const [src, n] of [[r, 2], [p, 4]]) assert.equal((src.match(/moveItem\(p, i, i [+-] 1\)/g) || []).length, n); // 화살표 그대로(이름 2개, PDF 두 목록 4개)
  // 놓기 허용(preventDefault)은 이 목록에서 끈 칸이 있을 때만
  assert.match(r, /onDragOver=\{\(e\) => \{ if \(dragId\) \{ e\.preventDefault\(\)/);
  assert.match(p, /onDragOver=\{\(e\) => \{ if \(dragTileId\) \{ e\.preventDefault\(\)/);
  assert.match(p, /onDrop=\{\(e\) => \{ if \(!dragId\) return;/);
  // 끌기 끝(취소 포함)엔 상태만 비움
  assert.match(r, /onDragEnd=\{\(\) => setDragId\(null\)\}/);
  assert.match(p, /onDragEnd=\{\(\) => setDragTileId\(null\)\}/);
});

// ── A2(맥미니 msg_c64acd9686d4) — 같은 ms·같은 이름·연속 추가 배치에서도 유일 id ──
import { newIds } from "../src/lib/reorder.ts";

test("A2 — 예전 id 방식은 같은 ms 연속 배치에서 겹쳐 앞쪽 칸이 옮겨졌다(결함 재현)", () => {
  const ms = 1763600000000;
  const oldPdf = (batch) => batch.map((name, i) => ({ id: `${ms}-${i}`, name })); // PdfTool 예전 `${Date.now()}-${i}`
  const list = [...oldPdf(["a.jpg", "b.jpg"]), ...oldPdf(["c.jpg", "d.jpg"])];
  assert.equal(new Set(list.map((x) => x.id)).size, 2); // 4칸인데 id 2개뿐
  const later = list[2]; // 사용자가 고른 것은 뒤쪽 c.jpg
  const moved = moveById(list, later.id, list[3].id);
  // 고른 c 대신 앞쪽 a 가 옮겨지고, 놓을 자리도 d 가 아닌 앞쪽 b 로 잡힘 → c·d 는 제자리
  assert.deepEqual(moved.map((x) => x.name), ["b.jpg", "a.jpg", "c.jpg", "d.jpg"]);
  const oldRename = (batch) => batch.map((n, i) => ({ id: `${ms}-${i}-${n}`, name: n })); // RenameTool 예전, 같은 이름 다시 넣기
  const r = [...oldRename(["x.png"]), ...oldRename(["x.png"])];
  assert.equal(r[0].id, r[1].id);
});

test("A2 — newIds: 연속 배치·같은 이름에도 모두 다름, 개수 이상값은 0개", () => {
  const a = newIds(3, "p"), b = newIds(3, "p"), c = newIds(1, "f");
  const all = [...a, ...b, ...c];
  assert.equal(new Set(all).size, all.length);
  assert.ok(a.every((x) => x.startsWith("p")) && c[0].startsWith("f"));
  for (const bad of [0, -2, NaN, Infinity]) assert.deepEqual(newIds(bad), []);
  assert.equal(newIds(2.7).length, 2);
});

test("A2 — 배치 충돌 없이 실제로 고른 뒤쪽 칸만 옮김, 기존 칸 id 불변, 갱신 두 번 돌아도 같은 결과", () => {
  const add = (prev, names) => { const ids = newIds(names.length, "p"); const added = names.map((name, i) => ({ id: ids[i], name })); return (p) => [...p, ...added]; };
  let list = add([], ["a.jpg", "b.jpg"])([]);
  const firstIds = list.map((x) => x.id);
  const upd = add(list, ["a.jpg", "b.jpg"]); // 같은 이름을 같은 ms 에 다시 넣음
  const once = upd(list), twice = upd(list); // 상태 갱신 함수가 두 번 불려도
  assert.deepEqual(once.map((x) => x.id), twice.map((x) => x.id));
  list = once;
  assert.deepEqual(list.slice(0, 2).map((x) => x.id), firstIds); // 기존 칸 id 그대로
  assert.equal(new Set(list.map((x) => x.id)).size, 4);
  const later = list[2]; // 뒤쪽 a.jpg
  const moved = moveById(list, later.id, list[0].id);
  assert.equal(moved[0], later); // 그 객체가 맨 앞으로
  assert.equal(moved[1], list[0]); // 앞쪽 a.jpg 는 한 칸 밀릴 뿐 옮겨지지 않음
  assert.deepEqual(moved.map((x) => x.name), ["a.jpg", "a.jpg", "b.jpg", "b.jpg"]);
});

test("A2 구조 — 두 화면이 갱신 함수 밖에서 newIds 로 id 를 만들고 Date.now id 가 없음, 페이지 정리 id 는 그대로", () => {
  const r = readFileSync(new URL("../src/components/rename/RenameTool.tsx", import.meta.url), "utf8");
  const p = readFileSync(new URL("../src/components/pdf/PdfTool.tsx", import.meta.url), "utf8");
  assert.match(r, /const ids = newIds\(take\.length, "f"\);[\s\S]*?setItems\(\(prev\) => \[\.\.\.prev, \.\.\.added\]\)/);
  assert.match(p, /const ids = newIds\(imgs\.length, "p"\);[\s\S]*?setFiles\(\(p\) => \[\.\.\.p, \.\.\.added\]\)/);
  assert.doesNotMatch(r, /id: `\$\{Date\.now\(\)\}/);
  assert.doesNotMatch(p, /id: `\$\{Date\.now\(\)\}-\$\{i\}`/);
  assert.match(p, /id: `\$\{srcIndex\}-\$\{page\}-\$\{Date\.now\(\)\}`/); // 페이지 정리: 재현 없어 변경 안 함
});
