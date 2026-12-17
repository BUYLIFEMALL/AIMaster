import test from "node:test";
import assert from "node:assert/strict";
import { defaultReferenceLayout } from "./catalog.ts";
import { validateReferenceLayoutGrades } from "./adminValidation.ts";

test("skips grade lookup when no card sets requiredGradeId", async () => {
  let queried = 0;
  const res = await validateReferenceLayoutGrades(defaultReferenceLayout, async () => {
    queried += 1;
    return [];
  });
  assert.equal(res.ok, true);
  assert.equal(queried, 0);
});

test("rejects layout containing nonexistent member_grades ID", async () => {
  const layout = {
    ...defaultReferenceLayout,
    cards: defaultReferenceLayout.cards.map((c, i) =>
      i === 0 ? { ...c, requiredGradeId: "not-in-member-grades" } : c
    ),
  };
  const res = await validateReferenceLayoutGrades(layout, async (ids) =>
    ids.filter((id) => id === "grade-basic" || id === "grade-pro")
  );
  assert.equal(res.ok, false);
});

test("accepts layout when all distinct requiredGradeIds exist in member_grades", async () => {
  const layout = {
    ...defaultReferenceLayout,
    cards: defaultReferenceLayout.cards.map((c, i) =>
      i === 0 ? { ...c, requiredGradeId: "grade-pro" } : { ...c, requiredGradeId: "grade-basic" }
    ),
  };
  const res = await validateReferenceLayoutGrades(layout, async (ids) =>
    ids.filter((id) => id === "grade-basic" || id === "grade-pro")
  );
  assert.equal(res.ok, true);
});
