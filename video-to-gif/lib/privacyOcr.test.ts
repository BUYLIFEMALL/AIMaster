import test from "node:test";
import assert from "node:assert/strict";
import { findPrivacyInLines, mergePrivacyFrame, privacyFrameTimes, type PrivacyCandidate } from "./privacyOcr.ts";

const size = { width: 320, height: 240 };

function words(...values: string[]) {
  return values.map((text, index) => ({
    text,
    bbox: { x0: index * 30 + 10, y0: 1, x1: index * 30 + 33, y1: 15 },
  }));
}

test("OCR samples are spread across even a full-length video", () => {
  assert.deepEqual(privacyFrameTimes(0.5), [0.25]);
  const frames = privacyFrameTimes(60);
  assert.equal(frames.length, 30);
  assert.equal(frames[0], 1);
  assert.equal(frames.at(-1), 59);
  assert.deepEqual(privacyFrameTimes(Infinity), []);
});

test("split Korean-phone, email, identity and card text yield geometry without returning text", () => {
  const matches = findPrivacyInLines([
    words("연락처", "０１０", "–", "1234", "-", "5678"),
    words("demo", "@", "example", ".", "invalid"),
    words("990101-0234567"),
    words("4111", "1111", "1111", "1111"),
  ], size, { width: 640, height: 480 });
  assert.deepEqual(matches.map(({ kind }) => kind), ["phone", "email", "identity", "card"]);
  assert.deepEqual(Object.keys(matches[0]).sort(), ["kind", "rect"]);
  assert.equal(matches[0].rect.x, 72);
  assert.equal(matches[0].rect.y, 0);
  assert.equal(matches[0].rect.w, 302);
});

test("dates, prices, versions and a longer identifier do not become candidates", () => {
  const matches = findPrivacyInLines([
    words("2026-11-27", "14,500원", "v1.23.456", "12345-6789-1011-1213-1415"),
    words("1111-2222-3333-4444-5555", "0010-1234-5678"),
  ], size, size);
  assert.deepEqual(matches, []);
});

test("overlapping observations merge only across adjacent samples at the same location", () => {
  const candidates: PrivacyCandidate[] = [];
  const first = { kind: "email" as const, rect: { x: 20, y: 25, w: 100, h: 24 } };
  const shifted = { ...first, rect: { ...first.rect, x: 24 } };
  const moved = { ...first, rect: { ...first.rect, x: 180 } };
  mergePrivacyFrame(candidates, [first], 1);
  mergePrivacyFrame(candidates, [shifted, moved], 3, 1);
  mergePrivacyFrame(candidates, [], 5, 3);
  mergePrivacyFrame(candidates, [first], 7, 5);
  assert.deepEqual(candidates, [
    { ...first, rect: { ...first.rect, w: 104 }, time: 1, lastTime: 3 },
    { ...moved, time: 3, lastTime: 3 },
    { ...first, time: 7, lastTime: 7 },
  ]);
});
