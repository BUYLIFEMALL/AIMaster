import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  applyCategoryLoadResult,
  resolveAdminProgramReturnPath,
  sanitizeAdminProgramReturnPath,
} from "./programReturnPath.ts";

const cats = [
  { id: "cat-class", slug: "class" },
  { id: "cat-blog", slug: "blog" },
];

test("Repro 1: initial load succeeds then refresh fails -> preserves last good categories and returns /admin/class", () => {
  let state = { categories: [], loaded: false };
  state = applyCategoryLoadResult(state, {
    requestId: 1,
    latestRequestId: 1,
    data: cats,
    error: null,
  });
  assert.equal(state.loaded, true);
  assert.equal(state.categories.length, 2);

  // Refresh fails with error & data=null
  state = applyCategoryLoadResult(state, {
    requestId: 2,
    latestRequestId: 2,
    data: null,
    error: { message: "network error" },
  });
  assert.equal(state.loaded, true);
  assert.deepEqual(state.categories, cats);

  assert.equal(
    resolveAdminProgramReturnPath({
      selectedCategoryId: "cat-class",
      categories: state.categories,
      categoriesLoaded: state.loaded,
      fallbackReturnPath: "/admin/class",
    }),
    "/admin/class"
  );
});

test("Repro 2: initial load fails then refresh succeeds without deleted ID -> sets loaded=true and returns /admin/programs", () => {
  let state = { categories: [], loaded: false };
  state = applyCategoryLoadResult(state, {
    requestId: 1,
    latestRequestId: 1,
    data: null,
    error: { message: "initial timeout" },
  });
  assert.equal(state.loaded, false);

  // Refresh succeeds with only blog category (cat-class deleted)
  state = applyCategoryLoadResult(state, {
    requestId: 2,
    latestRequestId: 2,
    data: [{ id: "cat-blog", slug: "blog" }],
    error: null,
  });
  assert.equal(state.loaded, true);

  assert.equal(
    resolveAdminProgramReturnPath({
      selectedCategoryId: "cat-class",
      categories: state.categories,
      categoriesLoaded: state.loaded,
      fallbackReturnPath: "/admin/class",
    }),
    "/admin/programs"
  );
});

test("Overlapping requests: stale request #1 arriving after #2 cannot overwrite newer #2 state", () => {
  let state = { categories: [], loaded: false };
  // Request #2 completes first with updated categories (cat-class removed)
  state = applyCategoryLoadResult(state, {
    requestId: 2,
    latestRequestId: 2,
    data: [{ id: "cat-blog", slug: "blog" }],
    error: null,
  });
  assert.equal(state.loaded, true);
  assert.equal(state.categories.length, 1);

  // Stale request #1 arrives late with old cats (containing cat-class) -> must be ignored
  state = applyCategoryLoadResult(state, {
    requestId: 1,
    latestRequestId: 2,
    data: cats,
    error: null,
  });
  assert.equal(state.categories.length, 1);
  assert.equal(state.categories[0].id, "cat-blog");
});

test("Existing boundaries: explicit null, unloading fallback, kept, bidirectional, new, sanitizer", () => {
  assert.equal(
    resolveAdminProgramReturnPath({
      selectedCategoryId: null,
      categories: cats,
      categoriesLoaded: true,
      fallbackReturnPath: "/admin/class",
    }),
    "/admin/programs"
  );
  assert.equal(
    resolveAdminProgramReturnPath({
      selectedCategoryId: "cat-class",
      categories: [],
      categoriesLoaded: false,
      fallbackReturnPath: "/admin/class",
    }),
    "/admin/class"
  );
  assert.equal(
    resolveAdminProgramReturnPath({
      selectedCategoryId: "cat-blog",
      categories: cats,
      categoriesLoaded: true,
      fallbackReturnPath: "/admin/class",
    }),
    "/admin/programs"
  );
  assert.equal(
    resolveAdminProgramReturnPath({
      selectedCategoryId: "cat-class",
      categories: cats,
      categoriesLoaded: true,
      fallbackReturnPath: "/admin/programs",
    }),
    "/admin/class"
  );
  assert.equal(sanitizeAdminProgramReturnPath("https://evil.example/"), "/admin/programs");
  assert.equal(sanitizeAdminProgramReturnPath("/admin/class"), "/admin/class");
});

test("ProgramForm shares single refreshCategories with requestId guard, preserves save-failure and cancel contracts", () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const formPath = path.resolve(here, "../../components/admin/ProgramForm.tsx");
  const src = fs.readFileSync(formPath, "utf8");

  assert.ok(src.includes("applyCategoryLoadResult"), "must use shared applyCategoryLoadResult");
  assert.ok(src.includes("categoriesReqIdRef"), "must guard overlapping requests with monotonic ref");
  assert.ok(src.includes("void refreshCategories();"), "initial useEffect must use refreshCategories");
  const pushIdx = src.indexOf("router.push(nextPath)");
  const catchIdx = src.indexOf("} catch (err: unknown) {");
  assert.ok(pushIdx > 0 && catchIdx > pushIdx, "router.push must stay inside try block");
  assert.ok(
    src.includes('type="button" variant="outline" size="lg" onClick={() => router.push(cancelPath)}'),
    "cancel button must not submit"
  );
});
