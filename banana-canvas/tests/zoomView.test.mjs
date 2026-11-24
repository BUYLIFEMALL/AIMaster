// 결과 크게 보기 확대·이동 계산 시험
import test from "node:test";
import assert from "node:assert/strict";
import { ZOOM_IDENTITY, ZOOM_MAX, panBy, toggleAt, wheelFactor, zoomAt, zoomKey } from "../src/lib/zoomView.ts";

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≈ ${b}`);

test("확대해도 마우스 아래 점은 같은 자리에 머문다", () => {
  const v = zoomAt(ZOOM_IDENTITY, 100, 50, 2);
  assert.equal(v.s, 2);
  // 그림 좌표 (100,50)의 화면 위치 = x + 100*s
  close(v.x + 100 * v.s, 100);
  close(v.y + 50 * v.s, 50);
  const w = zoomAt(v, 30, 40, 1.5);
  const ix = (30 - v.x) / v.s, iy = (40 - v.y) / v.s;
  close(w.x + ix * w.s, 30);
  close(w.y + iy * w.s, 40);
});

test("배율은 1~8 사이, 1배로 돌아오면 이동도 처음으로", () => {
  assert.equal(zoomAt({ s: 6, x: -10, y: -10 }, 0, 0, 10).s, ZOOM_MAX);
  assert.deepEqual(zoomAt({ s: 2, x: -50, y: -20 }, 10, 10, 0.1), ZOOM_IDENTITY);
});

test("휠: 위로 굴리면 확대, 아래로 굴리면 축소, 큰 값은 잘라 냄", () => {
  assert.ok(wheelFactor(-100) > 1);
  assert.ok(wheelFactor(100) < 1);
  assert.equal(wheelFactor(0), 1);
  close(wheelFactor(-10000), wheelFactor(-300));
});

test("끌기: 확대돼 있을 때만 움직인다", () => {
  assert.deepEqual(panBy(ZOOM_IDENTITY, 30, 40), ZOOM_IDENTITY);
  assert.deepEqual(panBy({ s: 2, x: 1, y: 2 }, 30, 40), { s: 2, x: 31, y: 42 });
});

test("두 번 누르기: 1배 ↔ 2배", () => {
  const v = toggleAt(ZOOM_IDENTITY, 20, 20);
  assert.equal(v.s, 2);
  assert.deepEqual(toggleAt(v, 0, 0), ZOOM_IDENTITY);
});

test("키: + = 확대, - 축소, 0 원래대로, Esc 닫기, 나머지는 무시", () => {
  assert.equal(zoomKey("+"), "in");
  assert.equal(zoomKey("="), "in");
  assert.equal(zoomKey("-"), "out");
  assert.equal(zoomKey("0"), "reset");
  assert.equal(zoomKey("Escape"), "close");
  assert.equal(zoomKey("a"), null);
});
