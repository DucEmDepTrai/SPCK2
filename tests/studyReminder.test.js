import assert from "node:assert/strict";
import test from "node:test";
import { getDueStudyReminderKey } from "../src/studyReminder.js";

test("creates one local-day reminder key only during the selected minute", () => {
  const atTime = new Date(2026, 11, 15, 19, 30);
  assert.equal(
    getDueStudyReminderKey("student-1", "19:30", atTime),
    "student-1:2026-12-15:19:30",
  );
  assert.equal(getDueStudyReminderKey("student-1", "19:31", atTime), null);
});

test("ignores invalid reminder times and invalid dates", () => {
  assert.equal(getDueStudyReminderKey("student-1", "24:00", new Date()), null);
  assert.equal(getDueStudyReminderKey("", "19:00", new Date()), null);
  assert.equal(getDueStudyReminderKey("student-1", "19:00", new Date(Number.NaN)), null);
});
