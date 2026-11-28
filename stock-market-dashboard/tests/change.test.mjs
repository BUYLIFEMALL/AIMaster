import { test } from "node:test";
import assert from "node:assert/strict";
import { direction, formatPct, changeLabel, changeSpeech, tileColor, contrastRatio } from "../src/lib/change.mjs";

test("방향: 상승·하락·보합·자료 없음", () => {
  assert.equal(direction(1.2), "up");
  assert.equal(direction(-0.3), "down");
  assert.equal(direction(0), "flat");
  assert.equal(direction(0.004), "flat"); // 0.00%로 보이는 값은 보합
  assert.equal(direction(NaN), "none");
  assert.equal(direction(undefined), "none");
});

test("표기: 부호·기호를 함께 써서 색 없이도 구분", () => {
  assert.equal(formatPct(1.234), "+1.23%");
  assert.equal(formatPct(-0.5), "−0.50%");
  assert.equal(formatPct(0), "0.00%");
  assert.equal(changeLabel(2), "▲ +2.00%");
  assert.equal(changeLabel(-2), "▼ −2.00%");
  assert.equal(changeLabel(0), "— 0.00%");
  assert.equal(changeLabel(NaN), "자료 없음");
  assert.equal(changeSpeech(1.5), "1.50% 상승");
  assert.equal(changeSpeech(-1.5), "1.50% 하락");
  assert.equal(changeSpeech(0), "보합");
});

test("색: 상승은 빨강 계열, 하락은 파랑 계열, 보합은 회색", () => {
  const up = tileColor(3).rgb;
  const down = tileColor(-3).rgb;
  const flat = tileColor(0).rgb;
  assert.ok(up[0] > up[2], "상승은 빨강이 파랑보다 커야");
  assert.ok(down[2] > down[0], "하락은 파랑이 빨강보다 커야");
  assert.deepEqual(flat, [92, 99, 112]);
  assert.deepEqual(tileColor(10).rgb, tileColor(3).rgb, "±3% 넘으면 같은 최대 색");
});

test("칸 글자 대비가 WCAG AA 큰 글자 기준(3:1) 이상", () => {
  for (const pct of [-5, -3, -1.5, -0.3, 0, 0.3, 1.5, 3, 5]) {
    const c = tileColor(pct);
    const textRgb = c.text === "#ffffff" ? [255, 255, 255] : [17, 17, 17];
    assert.ok(contrastRatio(c.rgb, textRgb) >= 3, `${pct}% 대비 ${contrastRatio(c.rgb, textRgb).toFixed(2)}`);
  }
});
