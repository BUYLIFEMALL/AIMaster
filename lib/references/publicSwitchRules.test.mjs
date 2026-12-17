// 외부 접속 허용 스위치 순수 규칙 시험 (Claude-dev CC-REF-01, 2026-12-13)
// 실행: node --test lib/references/publicSwitchRules.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PUBLIC_SWITCH_DEFAULT_HOURS, PUBLIC_SWITCH_HOURS, PUBLIC_SWITCH_SITES, isPublicSwitchOpen, isPublicSwitchSlug,
  parsePublicSwitchHours, publicSwitchHoursLabel,
} from "./publicSwitchRules.ts";

test("대상은 체험 세 곳뿐", () => {
  assert.deepEqual(PUBLIC_SWITCH_SITES.map((s) => s.slug), ["shinhwa-ai-demo", "dream-ai-demo", "edward-parts-demo"]);
  assert.equal(isPublicSwitchSlug("dream-ai-demo"), true);
  assert.equal(isPublicSwitchSlug("some-blog"), false);
  assert.equal(isPublicSwitchSlug(undefined), false);
});

test("시간은 목록 값만, 최대 7일, 기본 2시간", () => {
  assert.equal(PUBLIC_SWITCH_DEFAULT_HOURS, 2);
  assert.ok(PUBLIC_SWITCH_HOURS.includes(PUBLIC_SWITCH_DEFAULT_HOURS));
  assert.equal(Math.max(...PUBLIC_SWITCH_HOURS), 168);
  assert.equal(parsePublicSwitchHours(2), 2);
  assert.equal(parsePublicSwitchHours(null), null);
  for (const bad of [0, 3, 169, -1, "2", undefined, 2.5]) assert.equal(parsePublicSwitchHours(bad), undefined, String(bad));
});

test("열림 판정: 켜짐 + 만료 전만", () => {
  const now = Date.parse("2026-12-13T10:00:00Z");
  assert.equal(isPublicSwitchOpen({ enabled: true, expires_at: "2026-12-13T11:00:00Z" }, now), true);
  assert.equal(isPublicSwitchOpen({ enabled: true, expires_at: "2026-12-13T10:00:00Z" }, now), false);
  assert.equal(isPublicSwitchOpen({ enabled: false, expires_at: "2026-12-13T11:00:00Z" }, now), false);
  assert.equal(isPublicSwitchOpen({ enabled: true, expires_at: null }, now), false);
  assert.equal(isPublicSwitchOpen({ enabled: true, expires_at: "not-a-date" }, now), false);
  assert.equal(isPublicSwitchOpen(null, now), false);
});

test("시간 표시", () => {
  assert.equal(publicSwitchHoursLabel(2), "2시간");
  assert.equal(publicSwitchHoursLabel(24), "1일");
  assert.equal(publicSwitchHoursLabel(168), "7일");
});
