import assert from "node:assert/strict";
import test from "node:test";
import {
  assertAcyclicPrerequisites,
  applyConceptOutcome,
  buildTodayPlan,
  conceptDocumentId,
  effectiveMastery,
  getWeakConcepts,
} from "../src/learningProgress.js";

test("creates stable, scoped concept IDs from names and subjects", () => {
  assert.equal(conceptDocumentId("Định luật Newton", "Vật lý"), "vat-ly--dinh-luat-newton");
  assert.notEqual(conceptDocumentId("Năng lượng", "Sinh học"), conceptDocumentId("Năng lượng", "Vật lý"));
});

test("validates the knowledge prerequisite graph and rejects cycles", () => {
  assert.doesNotThrow(() => assertAcyclicPrerequisites({
    advanced: ["foundation"],
    foundation: [],
  }));
  assert.throws(
    () => assertAcyclicPrerequisites({
      advanced: ["foundation"],
      foundation: ["advanced"],
    }),
    /vòng lặp/,
  );
});

test("updates mastery and schedules review while decaying with time", () => {
  const now = 1_800_000_000_000;
  const incorrect = applyConceptOutcome(null, { correct: false, now });
  assert.equal(incorrect.mastery, 0.3);
  assert.equal(incorrect.wrong, 1);
  assert.equal(incorrect.nextReviewAt, now + 24 * 60 * 60 * 1000);

  const correct = applyConceptOutcome(incorrect, { correct: true, now: now + 1000 });
  assert.ok(correct.mastery > incorrect.mastery);
  assert.equal(correct.correct, 1);
  assert.ok(effectiveMastery(correct, now + 30 * 24 * 60 * 60 * 1000) < correct.mastery);
});

test("uses confidence to distinguish confident misconceptions from uncertain errors", () => {
  const now = 1_800_000_000_000;
  const confidentError = applyConceptOutcome(
    { mastery: 0.8, correct: 0, wrong: 0 },
    { correct: false, confidence: 1.2, now },
  );
  const unsureError = applyConceptOutcome(
    { mastery: 0.8, correct: 0, wrong: 0 },
    { correct: false, confidence: 0.35, now },
  );
  assert.ok(confidentError.mastery < unsureError.mastery);
});

test("ranks weak concepts and makes a short plan in priority order", () => {
  const concepts = [
    { id: "a", name: "Quy tắc nhân", mastery: 0.3, wrong: 2, correct: 1, attempts: 3 },
    { id: "b", name: "Tế bào", mastery: 0.9, wrong: 0, correct: 5, attempts: 5 },
  ];
  assert.deepEqual(getWeakConcepts(concepts).map(({ id }) => id), ["a"]);

  const plan = buildTodayPlan({
    dueCards: [{ id: "card-1", concept: "Quy tắc nhân", conceptId: "a" }],
    concepts,
    learningPath: [{ id: "section-2", title: "Bài tiếp theo", detail: "Ôn phần mới." }],
  });
  assert.deepEqual(plan.map(({ kind }) => kind), ["review", "learning-path"]);
  assert.ok(plan.every(({ minutes }) => minutes > 0));
});

test("recommends an explicit weak prerequisite before its dependent concept", () => {
  const concepts = [
    { id: "foundation", name: "Quy tắc nhân", mastery: 0.3, wrong: 3, correct: 0, attempts: 3 },
    { id: "advanced", name: "Tổ hợp", mastery: 0.25, wrong: 4, correct: 0, attempts: 4 },
  ];
  const plan = buildTodayPlan({
    concepts,
    conceptPrerequisites: { advanced: ["foundation"] },
  });
  assert.equal(plan[0].conceptId, "foundation");
  assert.match(plan[0].detail, /trước khi quay lại "Tổ hợp"/);
});
