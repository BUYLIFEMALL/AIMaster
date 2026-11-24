// 결함 C(2026-11-24): 받는 곳별 기록·다시 보내기 판정. DB·외부 호출 0.
import { test } from "node:test";
import assert from "node:assert/strict";
import { alreadySent, pendingByChannel, recordRows } from "../src/lib/trades/channelRetry.ts";

const T = (id) => ({ id });
const ALL = ["telegram", "email", "kakao"];

test("텔레그램 성공·카톡 실패 → 다음 회차는 카톡으로만 다시", () => {
  const cands = [T("a"), T("b")];
  // 1회차: 기록 없음 → 세 곳 모두 a·b
  const first = pendingByChannel(cands, [], ALL, 20);
  assert.deepEqual([...first.keys()], ALL);
  // 텔레그램·이메일 성공, 카톡 실패
  const rows = recordRows("u", [], new Map([["telegram", cands], ["email", cands]]), "2026-11-24T00:00:00Z");
  assert.deepEqual(rows.map((r) => r.notified_channels), [["email", "telegram"], ["email", "telegram"]]);
  // 2회차
  const second = pendingByChannel(cands, rows, ALL, 20);
  assert.deepEqual([...second.keys()], ["kakao"]);
  assert.deepEqual(second.get("kakao").map((t) => t.id), ["a", "b"]);
  // 카톡 성공 → 처음 시각 유지, 세 곳 합침
  const rows2 = recordRows("u", rows, new Map([["kakao", cands]]), "2026-11-25T00:00:00Z");
  assert.equal(rows2[0].notified_at, "2026-11-24T00:00:00Z");
  assert.deepEqual(rows2[0].notified_channels, ["email", "kakao", "telegram"]);
  assert.equal(pendingByChannel(cands, rows2, ALL, 20).size, 0);
});

test("옛 기록(notified_channels 비어 있음)은 다시 보내지 않음", () => {
  const old = [{ trade_id: "a", notified_at: "2026-11-01T00:00:00Z", notified_channels: null }];
  assert.equal(alreadySent(old[0], "kakao"), true);
  assert.equal(pendingByChannel([T("a")], old, ALL, 20).size, 0);
});

test("모두 실패 → 저장할 줄 없음, notified_at 없는 줄은 안 보낸 것으로 봄", () => {
  assert.deepEqual(recordRows("u", [], new Map(), "s"), []);
  assert.equal(alreadySent({ trade_id: "a", notified_at: null, notified_channels: ["kakao"] }, "kakao"), false);
});

test("받는 곳마다 상한 적용·같은 거래는 받는 곳마다 한 번씩만", () => {
  const cands = Array.from({ length: 25 }, (_, i) => T(String(i)));
  const p = pendingByChannel(cands, [], ["kakao"], 20);
  assert.equal(p.get("kakao").length, 20);
  const rows = recordRows("u", [], new Map([["kakao", p.get("kakao")]]), "s");
  const next = pendingByChannel(cands, rows, ["kakao"], 20);
  assert.deepEqual(next.get("kakao").map((t) => t.id), ["20", "21", "22", "23", "24"]);
  // 꺼 둔 받는 곳은 목록에 없음
  assert.equal(pendingByChannel(cands, [], [], 20).size, 0);
});
