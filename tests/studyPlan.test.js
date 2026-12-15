import assert from "node:assert/strict";
import test from "node:test";
import { buildExamStudyPlan } from "../src/studyPlan.js";

const now = new Date(2026, 11, 1, 12).getTime();
const summaries = [
  {
    id: "biology",
    title: "Sinh học",
    sections: [
      { id: "section-1", title: "Tế bào", detail: "Cấu trúc tế bào" },
      { id: "section-2", title: "Di truyền", detail: "Quy luật di truyền" },
    ],
  },
  {
    id: "chemistry",
    title: "Hóa học",
    sections: [{ id: "section-1", title: "Liên kết", detail: "Liên kết hóa học" }],
  },
];

test("builds a multi-document schedule with review time before the exam", () => {
  const plan = buildExamStudyPlan({
    examDate: "2026-12-10",
    dailyMinutes: 30,
    summaries,
    now,
  });
  assert.equal(plan.remainingTasks, 3);
  assert.equal(plan.selectedSummaryCount, 2);
  assert.ok(plan.schedule.some((day) => day.review));
  assert.equal(plan.schedule[0].tasks.length, 2);
});

test("recalculates missed work and overload time from unfinished sections", () => {
  const plan = buildExamStudyPlan({
    examDate: "2026-12-03",
    dailyMinutes: 15,
    summaries,
    completedTaskIds: ["biology-section-1"],
    now,
  });
  assert.equal(plan.remainingTasks, 2);
  assert.equal(plan.overloaded, true);
  assert.ok(plan.suggestedMinutes > 15);
});

test("rejects impossible calendar dates instead of normalizing into the next month", () => {
  assert.throws(
    () => buildExamStudyPlan({
      examDate: "2026-02-31",
      dailyMinutes: 30,
      summaries,
      now,
    }),
    /Ngày thi không hợp lệ/,
  );
});

test("schedules only selected summaries and ignores removed summary IDs", () => {
  const plan = buildExamStudyPlan({
    examDate: "2026-12-10",
    dailyMinutes: 30,
    summaries,
    summaryIds: ["chemistry", "deleted-summary"],
    now,
  });
  assert.equal(plan.selectedSummaryCount, 1);
  assert.equal(plan.remainingTasks, 1);
  assert.equal(plan.schedule[0].tasks[0].summaryId, "chemistry");
});
