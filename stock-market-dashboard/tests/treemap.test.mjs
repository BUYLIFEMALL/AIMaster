import { test } from "node:test";
import assert from "node:assert/strict";
import { squarify } from "../src/lib/treemap.mjs";

const RECT = { x: 0, y: 0, w: 600, h: 400 };
const area = (t) => t.w * t.h;

test("모든 칸의 넓이 합 = 전체 넓이, 값 비율대로 나뉜다", () => {
  const items = [6, 6, 4, 3, 2, 2, 1].map((v, i) => ({ id: `s${i}`, value: v }));
  const out = squarify(items, RECT);
  assert.equal(out.length, items.length);
  const total = out.reduce((a, t) => a + area(t), 0);
  assert.ok(Math.abs(total - 600 * 400) < 1e-6);
  const s0 = out.find((t) => t.id === "s0");
  assert.ok(Math.abs(area(s0) - (600 * 400 * 6) / 24) < 1e-6);
});

test("모든 칸은 영역 안에 있고 서로 겹치지 않는다", () => {
  const items = Array.from({ length: 14 }, (_, i) => ({ id: `k${i}`, value: 1 + ((i * 7) % 11) }));
  const out = squarify(items, RECT);
  const eps = 1e-6;
  for (const t of out) {
    assert.ok(t.x >= -eps && t.y >= -eps && t.x + t.w <= 600 + eps && t.y + t.h <= 400 + eps, `${t.id} 영역 밖`);
  }
  for (let i = 0; i < out.length; i++)
    for (let j = i + 1; j < out.length; j++) {
      const a = out[i], b = out[j];
      const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      assert.ok(ox <= eps || oy <= eps, `${a.id}·${b.id} 겹침`);
    }
});

test("0·음수·숫자 아닌 값은 빼고, 다 빠지면 빈 배열", () => {
  const out = squarify([{ id: "a", value: 0 }, { id: "b", value: -3 }, { id: "c", value: NaN }, { id: "d", value: 5 }], RECT);
  assert.deepEqual(out.map((t) => t.id), ["d"]);
  assert.deepEqual(squarify([{ id: "a", value: 0 }], RECT), []);
  assert.deepEqual(squarify([], RECT), []);
  assert.deepEqual(squarify(null, RECT), []);
});

test("영역 크기가 0이면 빈 배열", () => {
  assert.deepEqual(squarify([{ id: "a", value: 1 }], { x: 0, y: 0, w: 0, h: 100 }), []);
});

test("같은 입력이면 늘 같은 배치(순서 안정)", () => {
  const items = [{ id: "b", value: 2 }, { id: "a", value: 2 }, { id: "c", value: 1 }];
  assert.deepEqual(squarify(items, RECT), squarify([...items].reverse(), RECT));
});

test("칸 모양이 지나치게 길쭉하지 않다(가로세로 비 10 이하)", () => {
  const items = [42, 14, 11, 8, 7, 6, 5, 4, 3, 2, 2, 1.5, 1.5, 1].map((v, i) => ({ id: `w${i}`, value: v }));
  for (const t of squarify(items, RECT)) {
    const ratio = Math.max(t.w / t.h, t.h / t.w);
    assert.ok(ratio <= 10, `${t.id} 비율 ${ratio.toFixed(1)}`);
  }
});
