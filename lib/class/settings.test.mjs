import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_CLASS_LAYOUT, parseClassLayout } from "./catalog.ts";
import {
  CLASS_SETTINGS_KEY,
  CONCURRENT_EDIT_ERROR,
  computeNextRevision,
  readClassSettingsWithClient,
  writeClassSettingsWithClient,
} from "./settingsCore.ts";

function createInMemorySiteSettingsClient() {
  const store = new Map();
  return {
    store,
    from(table) {
      assert.equal(table, "site_settings");
      return {
        select() {
          return {
            eq(col, val) {
              assert.equal(col, "key");
              return {
                async maybeSingle() {
                  const row = store.get(val) ?? null;
                  return { data: row ? { value: row.value, updated_at: row.updated_at } : null, error: null };
                },
              };
            },
          };
        },
        insert(row) {
          return {
            select() {
              return {
                async single() {
                  if (store.has(row.key)) {
                    return { data: null, error: { code: "23505", message: "duplicate key" } };
                  }
                  store.set(row.key, { value: row.value, updated_at: row.updated_at });
                  return { data: { updated_at: row.updated_at }, error: null };
                },
              };
            },
          };
        },
        update(patch) {
          return {
            eq(col1, val1) {
              assert.equal(col1, "key");
              return {
                eq(col2, val2) {
                  assert.equal(col2, "updated_at");
                  return {
                    select() {
                      return {
                        async maybeSingle() {
                          const existing = store.get(val1);
                          if (!existing || existing.updated_at !== val2) {
                            return { data: null, error: null };
                          }
                          const next = { value: patch.value, updated_at: patch.updated_at };
                          store.set(val1, next);
                          return { data: { updated_at: next.updated_at }, error: null };
                        },
                      };
                    },
                  };
                },
              };
            },
          };
        },
      };
    },
  };
}

test("computeNextRevision always advances strictly even within the same millisecond or clock skew", () => {
  const fixedMs = Date.parse("2026-12-16T05:00:00.123Z");
  const rev1 = computeNextRevision(null, fixedMs);
  assert.equal(rev1, "2026-12-16T05:00:00.123Z");

  // Same millisecond write must still advance by +1ms
  const rev2 = computeNextRevision(rev1, fixedMs);
  assert.notEqual(rev2, rev1);
  assert.equal(rev2, "2026-12-16T05:00:00.124Z");

  // Clock skew (nowMs < expectedRevision) must still advance strictly beyond rev2
  const rev3 = computeNextRevision(rev2, fixedMs - 5000);
  assert.notEqual(rev3, rev2);
  assert.equal(rev3, "2026-12-16T05:00:00.125Z");
});

test("concurrent initial inserts reject the second writer with CONCURRENT_EDIT_ERROR", async () => {
  const client = createInMemorySiteSettingsClient();
  const fixedMs = Date.parse("2026-12-16T05:10:00.000Z");

  const layoutA = { ...DEFAULT_CLASS_LAYOUT, heroTitle: "관리자 A" };
  const layoutB = { ...DEFAULT_CLASS_LAYOUT, heroTitle: "관리자 B" };

  const resA = await writeClassSettingsWithClient(client, layoutA, null, fixedMs);
  assert.equal(resA.revision, "2026-12-16T05:10:00.000Z");

  await assert.rejects(
    () => writeClassSettingsWithClient(client, layoutB, null, fixedMs),
    (err) => err instanceof Error && err.message === CONCURRENT_EDIT_ERROR
  );

  const saved = await readClassSettingsWithClient(client, parseClassLayout);
  assert.equal(saved.layout.heroTitle, "관리자 A");
  assert.equal(saved.revision, resA.revision);
});

test("same-millisecond concurrent edit: writer A advances revision and stale writer B is rejected without overwriting A", async () => {
  const client = createInMemorySiteSettingsClient();
  const fixedMs = Date.parse("2026-12-16T05:20:00.500Z");

  // Initial state saved
  const init = await writeClassSettingsWithClient(client, DEFAULT_CLASS_LAYOUT, null, fixedMs);
  const sharedRev = init.revision;

  // Both Admin A and Admin B loaded sharedRev. Admin A saves within the exact same millisecond.
  const layoutA = { ...DEFAULT_CLASS_LAYOUT, heroTitle: "A가 먼저 저장" };
  const layoutB = { ...DEFAULT_CLASS_LAYOUT, heroTitle: "B의 구버전 덮어쓰기 시도" };

  const resA = await writeClassSettingsWithClient(client, layoutA, sharedRev, fixedMs);
  assert.notEqual(resA.revision, sharedRev, "successful write must always change revision");

  // Admin B tries to save using stale sharedRev in the same millisecond -> must fail with conflict error
  await assert.rejects(
    () => writeClassSettingsWithClient(client, layoutB, sharedRev, fixedMs),
    (err) => err instanceof Error && err.message === CONCURRENT_EDIT_ERROR
  );

  // Admin A's data must be preserved intact
  const current = await readClassSettingsWithClient(client, parseClassLayout);
  assert.equal(current.layout.heroTitle, "A가 먼저 저장");
  assert.equal(current.revision, resA.revision);
  assert.equal(client.store.get(CLASS_SETTINGS_KEY).updated_at, resA.revision);

  // Subsequent save using the latest revision succeeds and advances revision again
  const layoutA2 = { ...DEFAULT_CLASS_LAYOUT, heroTitle: "A 후속 저장" };
  const resA2 = await writeClassSettingsWithClient(client, layoutA2, resA.revision, fixedMs);
  assert.notEqual(resA2.revision, resA.revision);
});
