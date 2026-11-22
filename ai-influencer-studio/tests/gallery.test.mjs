// 갤러리·캡션 보존 시험(모의) — 2026-11-23, CC-SNS-01, 주인님 「갤러리 좌측메뉴」·「생성했었던 캡션도 저장」.
// 운영 DB·유료 호출 0. ★ 이 시험으로 알 수 없는 것: 실제 배치·클릭(브라우저에서 따로 확인).
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { captionSets, gallerySummary, keepCaptions, mergeHistoryList } from "../src/lib/gallery.ts";

const set = (p) => [`${p}1`, `${p}2`, `${p}3`];
const read = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

test("다시 만든 캡션은 맨 앞, 예전 것은 남는다", () => {
  assert.deepEqual(keepCaptions(set("b"), set("a")), [...set("b"), ...set("a")]);
  assert.deepEqual(keepCaptions(set("a"), []), set("a"));
  assert.deepEqual(keepCaptions([], set("a")), set("a"));
});

test("여러 번 만들어도 처음 캡션과 최근 두 번은 남고 서버 상한(10개) 안", () => {
  let all = set("a");
  for (const p of ["b", "c", "d", "e"]) all = keepCaptions(set(p), all);
  assert.deepEqual(all, [...set("e"), ...set("d"), ...set("a")]);
});

test("같은 묶음을 두 번 저장하지 않는다", () => {
  assert.deepEqual(keepCaptions(set("a"), set("a")), set("a"));
});

test("묶음 이름", () => {
  assert.deepEqual(captionSets(set("a")), [{ title: "캡션", items: set("a") }]);
  assert.deepEqual(captionSets([...set("c"), ...set("b"), ...set("a")]).map((s) => s.title), ["최근 캡션", "이전 캡션", "처음 만든 캡션"]);
  assert.deepEqual(captionSets([]), []);
});

test("예전에 비어서 저장된 요약을 바르게 보여 준다", () => {
  assert.equal(gallerySummary("세 모델 · "), "모델");
  assert.equal(gallerySummary("24세 한국인 · 카페"), "24세 한국인 · 카페");
  assert.equal(gallerySummary(""), "AI 인플루언서 화보");
});

test("새로 받은 목록: 저장 중인 항목과 막 저장 중인 캡션을 잃지 않는다", () => {
  const local = [{ id: "hist_1", captions: ["x"], imageUrl: "t" }, { id: "a", captions: set("a"), imageUrl: "old" }, { id: "gone", captions: [], imageUrl: "g" }];
  const out = mergeHistoryList([{ id: "a", captions: [], imageUrl: "new" }], local);
  assert.deepEqual(out, [local[0], { id: "a", captions: set("a"), imageUrl: "new" }]);
});

test("갤러리는 팝업이 아닌 본문 페이지, 사진 밑에 캡션", () => {
  const v = read("components/GalleryView.tsx");
  assert.equal(/fixed inset-0|\balert\(|\bconfirm\(/.test(v), false);
  assert.match(v, /src=\{item\.thumbUrl \?\? item\.imageUrl\}/);
  assert.ok(v.indexOf("data-gallery-photo") > 0 && v.indexOf("data-gallery-photo") < v.indexOf("data-gallery-captions"));
});

test("히스토리 서랍의 기능은 갤러리로 합쳤다", () => {
  assert.equal(existsSync(new URL("../src/components/HistoryDrawer.tsx", import.meta.url)), false);
  const v = read("components/GalleryView.tsx");
  for (const prop of ["onContinue", "onDelete", "onClearAll"]) assert.match(v, new RegExp(prop));
  const s = read("components/InfluencerStudio.tsx");
  assert.equal(/isHistoryOpen|\bconfirm\(/.test(s), false);
});

test("연결: 좌측 메뉴·전용 화면·다시 만든 캡션 저장", () => {
  const side = read("components/Sidebar.tsx");
  assert.match(side, /🖼️ 작업 갤러리/);
  assert.equal(side.includes("작업 히스토리"), false);
  // 1~5단계 아래, API키등록보다 위
  assert.ok(side.indexOf("FLOW_STEPS.map") < side.indexOf("🖼️ 작업 갤러리"));
  assert.ok(side.indexOf("🖼️ 작업 갤러리") < side.indexOf("<span className=\"font-bold\">🔑"));
  const s = read("components/InfluencerStudio.tsx");
  assert.match(s, /<GalleryView/);
  const regen = s.slice(s.indexOf("const handleRegenerateCaption"), s.indexOf("return (", s.indexOf("const handleRegenerateCaption")));
  assert.match(regen, /keepCaptions\(/);
  assert.match(regen, /saveCaptions\(/);
});

test("올리기 칸: 지금 사진이 목록에 한 번 더 나오지 않는다(주소가 바뀌어도 번호로 뺀다)", () => {
  assert.match(read("components/ImageDisplay.tsx"), /history=\{history\.filter\(\(h\) => h\.id !== result\.historyId\)\}/);
});
