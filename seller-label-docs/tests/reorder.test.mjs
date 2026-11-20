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
