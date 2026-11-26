const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

const root = path.resolve(__dirname, "../..");

function loadTsModule(relPath) {
  const source = fs.readFileSync(path.join(root, relPath), "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = { exports: {} };
  vm.runInNewContext(compiled, { module: mod, exports: mod.exports, Date, Math, Number, String, Array, Object, RegExp }, { filename: relPath });
  return mod.exports;
}

const cal = loadTsModule("threads-content-ops/lib/scheduleCalendar.ts");

test("toKstDateParts converts UTC timestamp across KST midnight boundary accurately", () => {
  // 2026-11-26 16:30 UTC === 2026-11-27 01:30 KST
  const parts = cal.toKstDateParts("2026-11-26T16:30:00.000Z");
  assert.ok(parts);
  assert.equal(parts.dateKey, "2026-11-27");
  assert.equal(parts.timeLabel, "01:30");
  assert.equal(parts.dayOfWeek, 5); // Friday
});

test("toKstDateParts returns null for invalid timestamp", () => {
  assert.equal(cal.toKstDateParts("not-a-date"), null);
  assert.equal(cal.parseDateKey("2026-02-30"), null);
  assert.deepEqual(structuredClone(cal.parseDateKey("2026-11-27")), { year: 2026, month: 11, day: 27 });
});

test("buildMonthGrid builds 35 or 42 cells starting on Sunday with accurate currentMonth flags", () => {
  // 2026-11 starts on Sunday (30 days) -> 35 cells
  const nov2026 = cal.buildMonthGrid(2026, 11);
  assert.equal(nov2026.length, 35);
  assert.equal(nov2026[0].dateKey, "2026-11-01");
  assert.equal(nov2026[0].dayOfWeek, 0);
  assert.equal(nov2026[0].inCurrentMonth, true);
  assert.equal(nov2026[29].dateKey, "2026-11-30");
  assert.equal(nov2026[30].dateKey, "2026-12-01");
  assert.equal(nov2026[30].inCurrentMonth, false);

  // 2026-08 starts on Saturday (31 days) -> 6 + 31 = 37 -> 42 cells
  const aug2026 = cal.buildMonthGrid(2026, 8);
  assert.equal(aug2026.length, 42);
  assert.equal(aug2026[0].dayOfWeek, 0);
  assert.equal(aug2026[6].dateKey, "2026-08-01");
});

test("buildWeekGrid returns 7 consecutive days from Sunday to Saturday", () => {
  const week = cal.buildWeekGrid("2026-11-27"); // Friday
  assert.equal(week.length, 7);
  assert.equal(week[0].dateKey, "2026-11-22");
  assert.equal(week[0].dayOfWeek, 0);
  assert.equal(week[6].dateKey, "2026-11-28");
  assert.equal(week[6].dayOfWeek, 6);
});

test("groupCalendarPosts groups by KST date, sorts chronologically, and respects includePublished", () => {
  const posts = [
    { id: "p-late", body: "저녁 글", status: "scheduled", account_id: "a1", scheduled_at: "2026-11-27T11:00:00.000Z", error_message: null, media: [{}, {}] }, // 20:00 KST
    { id: "p-early", body: "아침 글", status: "scheduled", account_id: "a1", scheduled_at: "2026-11-27T00:15:00.000Z", error_message: null, media: [] }, // 09:15 KST
    { id: "p-pub", body: "발행 완료", status: "published", account_id: "a1", scheduled_at: null, published_at: "2026-11-27T03:00:00.000Z", error_message: null }, // 12:00 KST
    { id: "p-draft", body: "일반 초안", status: "draft", account_id: "a1", scheduled_at: null, error_message: null },
    { id: "p-bad", body: "잘못된 날짜", status: "scheduled", account_id: "a1", scheduled_at: "invalid", error_message: null },
  ];

  const withPub = cal.groupCalendarPosts(posts, { includePublished: true });
  assert.deepEqual(
    structuredClone(withPub["2026-11-27"]).map((item) => [item.id, item.timeLabel, item.mediaCount]),
    [
      ["p-early", "09:15", 0],
      ["p-pub", "12:00", 0],
      ["p-late", "20:00", 2],
    ],
  );

  const scheduledOnly = cal.groupCalendarPosts(posts, { includePublished: false });
  assert.deepEqual(
    structuredClone(scheduledOnly["2026-11-27"]).map((item) => item.id),
    ["p-early", "p-late"],
  );
});
