import test from "node:test";
import assert from "node:assert/strict";
import {
  executeClassProgramBadgesUpdate,
  executeClassProgramGradeUpdate,
} from "./adminMutations.ts";

/**
 * PostgreSQL RPC (admin_update_class_program_badges / admin_update_class_program_grade)의
 * 단일 트랜잭션 동작(FOR UPDATE + 전체 일치 시 커밋, 불일치 시 전체 롤백)을 모의합니다.
 */
function createTransactionalRpcStore(options = {}) {
  const classCategoryId = options.classCategoryId ?? "cat-class";
  const programs = new Map(
    (options.programs ?? [
      { id: "cls-1", categoryId: "cat-class", isActive: true, badges: [], gradeId: null },
      { id: "cls-2", categoryId: "cat-class", isActive: true, badges: ["new"], gradeId: "grade-basic" },
      { id: "cls-inactive", categoryId: "cat-class", isActive: false, badges: [], gradeId: null },
      { id: "main-1", categoryId: "cat-marketing", isActive: true, badges: ["best"], gradeId: "grade-pro" },
    ]).map((p) => [p.id, { ...p }])
  );
  const grades = new Set(options.grades ?? ["grade-basic", "grade-pro"]);
  const rpcCalls = [];
  const committedWrites = [];

  const store = {
    async atomicUpdateBadges(ids, badges) {
      rpcCalls.push({ rpc: "admin_update_class_program_badges", ids: [...ids], badges: [...badges] });
      if (options.onBeforeLock) options.onBeforeLock(programs);
      if (!classCategoryId) return { ok: false, code: "CLASS_CATEGORY_NOT_FOUND" };

      // 단일 트랜잭션 내 전체 일치 검증 — 불일치 시 롤백(0행 반영)
      const eligible = ids.filter((id) => {
        const p = programs.get(id);
        return Boolean(p && p.categoryId === classCategoryId && p.isActive);
      });
      if (eligible.length !== ids.length) {
        return { ok: false, code: "OUT_OF_SCOPE_OR_INACTIVE" };
      }

      for (const id of eligible) {
        programs.get(id).badges = [...badges];
      }
      committedWrites.push({ type: "badges", ids: [...eligible], badges: [...badges] });
      return { ok: true, updatedIds: eligible };
    },

    async atomicUpdateGrade(ids, gradeId) {
      rpcCalls.push({ rpc: "admin_update_class_program_grade", ids: [...ids], gradeId });
      if (options.onBeforeLock) options.onBeforeLock(programs);
      if (gradeId !== null && !grades.has(gradeId)) {
        return { ok: false, code: "GRADE_NOT_FOUND" };
      }
      if (!classCategoryId) return { ok: false, code: "CLASS_CATEGORY_NOT_FOUND" };

      const eligible = ids.filter((id) => {
        const p = programs.get(id);
        return Boolean(p && p.categoryId === classCategoryId && p.isActive);
      });
      if (eligible.length !== ids.length) {
        return { ok: false, code: "OUT_OF_SCOPE_OR_INACTIVE" };
      }

      for (const id of eligible) {
        programs.get(id).gradeId = gradeId;
      }
      committedWrites.push({ type: "grade", ids: [...eligible], gradeId });
      return { ok: true, updatedIds: eligible };
    },
  };

  return { store, programs, rpcCalls, committedWrites };
}

test("rejects invalid input types before calling RPC", async () => {
  const { store, rpcCalls, committedWrites } = createTransactionalRpcStore();

  assert.equal((await executeClassProgramBadgesUpdate(store, "cls-1", ["new"])).ok, false);
  assert.equal((await executeClassProgramBadgesUpdate(store, [], ["new"])).ok, false);
  assert.equal((await executeClassProgramBadgesUpdate(store, ["cls-1", 123], ["new"])).ok, false);
  assert.equal((await executeClassProgramBadgesUpdate(store, ["cls-1"], "new")).ok, false);
  assert.equal((await executeClassProgramBadgesUpdate(store, ["cls-1"], ["wip"])).ok, false);
  assert.equal((await executeClassProgramGradeUpdate(store, ["cls-1"], 999)).ok, false);
  assert.equal((await executeClassProgramGradeUpdate(store, ["cls-1"], { id: "grade-pro" })).ok, false);

  assert.equal(rpcCalls.length, 0);
  assert.equal(committedWrites.length, 0);
});

test("rejects mixed IDs and nonexistent grade with zero committed writes", async () => {
  const { store, programs, committedWrites } = createTransactionalRpcStore();

  assert.equal((await executeClassProgramBadgesUpdate(store, ["cls-1", "main-1"], ["premium"])).ok, false);
  assert.equal((await executeClassProgramGradeUpdate(store, ["cls-1", "cls-inactive"], "grade-pro")).ok, false);
  assert.equal((await executeClassProgramGradeUpdate(store, ["cls-1"], "grade-missing")).ok, false);

  assert.equal(committedWrites.length, 0);
  assert.deepEqual(programs.get("cls-1").badges, []);
  assert.equal(programs.get("cls-1").gradeId, null);
});

test("concurrent category move (TOCTOU race) rolls back completely with zero partial writes", async () => {
  // 배지 변경 요청 직전 cls-2가 타 카테고리로 동시 이동된 경합 시나리오
  const badgeEnv = createTransactionalRpcStore({
    onBeforeLock(programs) {
      programs.get("cls-2").categoryId = "cat-marketing";
    },
  });
  const badgeRes = await executeClassProgramBadgesUpdate(badgeEnv.store, ["cls-1", "cls-2"], ["premium"]);
  assert.equal(badgeRes.ok, false);
  assert.equal(badgeEnv.committedWrites.length, 0);
  assert.deepEqual(badgeEnv.programs.get("cls-1").badges, []);
  assert.deepEqual(badgeEnv.programs.get("cls-2").badges, ["new"]);

  // 등급 변경 요청 직전 cls-2가 타 카테고리로 동시 이동된 경합 시나리오
  const gradeEnv = createTransactionalRpcStore({
    onBeforeLock(programs) {
      programs.get("cls-2").categoryId = "cat-marketing";
    },
  });
  const gradeRes = await executeClassProgramGradeUpdate(gradeEnv.store, ["cls-1", "cls-2"], "grade-pro");
  assert.equal(gradeRes.ok, false);
  assert.equal(gradeEnv.committedWrites.length, 0);
  assert.equal(gradeEnv.programs.get("cls-1").gradeId, null);
  assert.equal(gradeEnv.programs.get("cls-2").gradeId, "grade-basic");
});

test("commits all active class programs atomically in one RPC call with canonical badge order", async () => {
  const { store, programs, committedWrites } = createTransactionalRpcStore();

  const badgeRes = await executeClassProgramBadgesUpdate(
    store,
    ["cls-1", "cls-2", "cls-1"],
    ["coming", "premium", "free", "premium"]
  );
  assert.equal(badgeRes.ok, true);
  assert.equal(committedWrites.length, 1);
  assert.deepEqual(programs.get("cls-1").badges, ["free", "premium", "coming"]);
  assert.deepEqual(programs.get("cls-2").badges, ["free", "premium", "coming"]);
  assert.deepEqual(programs.get("main-1").badges, ["best"]);

  const gradeRes = await executeClassProgramGradeUpdate(store, ["cls-1", "cls-2"], "grade-pro");
  assert.equal(gradeRes.ok, true);
  assert.equal(committedWrites.length, 2);
  assert.equal(programs.get("cls-1").gradeId, "grade-pro");
  assert.equal(programs.get("cls-2").gradeId, "grade-pro");
});
