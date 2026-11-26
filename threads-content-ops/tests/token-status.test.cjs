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
  vm.runInNewContext(compiled, { module: mod, exports: mod.exports, Date, Math, Number, String, Array, Object }, { filename: relPath });
  return mod.exports;
}

const tokenStatus = loadTsModule("threads-content-ops/lib/tokenStatus.ts");

test("getThreadsTokenStatus classifies expired, critical, warning, healthy, and unknown accurately", () => {
  const now = new Date("2026-11-27T00:00:00.000Z");

  const expired = tokenStatus.getThreadsTokenStatus("2026-11-25T00:00:00.000Z", now);
  assert.equal(expired.level, "expired");
  assert.equal(expired.actionRequired, true);
  assert.equal(expired.daysLeft, 0);

  const critical = tokenStatus.getThreadsTokenStatus("2026-11-29T12:00:00.000Z", now);
  assert.equal(critical.level, "critical");
  assert.equal(critical.actionRequired, true);
  assert.equal(critical.daysLeft, 3);

  const warning = tokenStatus.getThreadsTokenStatus("2026-12-03T00:00:00.000Z", now);
  assert.equal(warning.level, "warning");
  assert.equal(warning.actionRequired, true);
  assert.equal(warning.daysLeft, 6);

  const healthy = tokenStatus.getThreadsTokenStatus("2027-01-15T00:00:00.000Z", now);
  assert.equal(healthy.level, "healthy");
  assert.equal(healthy.actionRequired, false);
  assert.equal(healthy.daysLeft, 49);

  const unknown = tokenStatus.getThreadsTokenStatus(null, now);
  assert.equal(unknown.level, "unknown");
  assert.equal(unknown.actionRequired, false);
  assert.equal(unknown.daysLeft, null);
});

test("summarizeAccountsTokenStatus picks the most urgent account across multiple accounts", () => {
  const now = new Date("2026-11-27T00:00:00.000Z");
  const summary = tokenStatus.summarizeAccountsTokenStatus(
    [
      { id: "a1", username: "healthy_user", token_expires_at: "2027-01-10T00:00:00.000Z" },
      { id: "a2", username: "warn_user", token_expires_at: "2026-12-02T00:00:00.000Z" },
      { id: "a3", username: "crit_user", token_expires_at: "2026-11-28T06:00:00.000Z" },
    ],
    now,
  );

  assert.equal(summary.total, 3);
  assert.equal(summary.healthyCount, 1);
  assert.equal(summary.warningCount, 1);
  assert.equal(summary.criticalCount, 1);
  assert.equal(summary.expiredCount, 0);
  assert.equal(summary.needsAttentionCount, 2);
  assert.equal(summary.mostUrgent.account.id, "a3");
  assert.equal(summary.mostUrgent.status.level, "critical");
});
