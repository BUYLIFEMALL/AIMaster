// 예약 기본값·올리기 순서 시험(가짜 DB) — 2026-11-23, CC-SNS-01, 주인님 「기본값은 cron-job」·「쓰레드 / 인스타 / 쇼츠,릴스 순」.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { startWithOwnCron } from "../src/lib/instagram/defaultMode.ts";

function fake({ row = null, readError = null } = {}) {
  const writes = [];
  const q = {
    select: () => q,
    eq: () => q,
    maybeSingle: async () => ({ data: row, error: readError }),
    upsert: async (value, opts) => { writes.push({ value, opts }); return { error: null }; },
  };
  return { writes, admin: { from: () => q } };
}

test("정한 적 없고 남은 예약도 없으면 cron-job으로 시작", async () => {
  const f = fake();
  await startWithOwnCron(f.admin, "U", "t", async () => 0);
  assert.equal(f.writes.length, 1);
  assert.equal(f.writes[0].value.mode, "cronjob");
  assert.equal(f.writes[0].opts.ignoreDuplicates, true);
});

test("이미 정했거나 남은 예약이 있거나 확인하지 못하면 바꾸지 않는다", async () => {
  for (const [opts, count] of [[{ row: { user_id: "U" } }, 0], [{}, 2], [{ readError: { message: "x" } }, 0]]) {
    const f = fake(opts);
    await startWithOwnCron(f.admin, "U", "t", async () => count);
    assert.equal(f.writes.length, 0);
  }
  const f = fake();
  await startWithOwnCron(f.admin, "U", "t", async () => { throw new Error("x"); });
  assert.equal(f.writes.length, 0);
});

test("화면: 기본값 표시와 순서", () => {
  const read = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
  assert.match(read("components/ScheduleSettings.tsx"), /내 cron-job\.org \(본인 계정\) · 기본값/);
  assert.match(read("components/PlatformPublishPanel.tsx"), /\[\["threads", "쓰레드"\], \["instagram", "인스타그램"\], \["shorts", "쇼츠·릴스"\]\]/);
  assert.match(read("app/page.tsx"), /await startWithOwnCron\(/);
});
