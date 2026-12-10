import assert from "node:assert/strict";
import test from "node:test";
import {
  advanceStudyRoomTimer,
  getStudyRoomSeconds,
  pauseStudyRoomTimer,
  startStudyRoomTimer,
} from "../src/studyRoom.js";

test("calculates a shared countdown from the persisted end time", () => {
  assert.equal(getStudyRoomSeconds({ running: true, endsAt: 12_500 }, 10_000), 3);
  assert.equal(getStudyRoomSeconds({ running: true, endsAt: 8_000 }, 10_000), 0);
});

test("starts and pauses while preserving remaining time", () => {
  const timer = { phase: "focus", running: false, remainingSeconds: 60, endsAt: null };
  const started = startStudyRoomTimer(timer, 1_000);
  assert.equal(started.endsAt, 61_000);
  assert.deepEqual(pauseStudyRoomTimer(started, 11_500), {
    phase: "focus",
    running: false,
    remainingSeconds: 50,
    endsAt: null,
  });
});

test("advances focus to a break and back without losing completed sessions", () => {
  const focus = { phase: "focus", completedFocusSessions: 1 };
  const breakTimer = advanceStudyRoomTimer(focus, 25, 5);
  assert.deepEqual(breakTimer, {
    phase: "break",
    running: false,
    remainingSeconds: 300,
    endsAt: null,
    completedFocusSessions: 2,
  });
  assert.equal(advanceStudyRoomTimer(breakTimer, 25, 5).remainingSeconds, 1500);
  assert.equal(advanceStudyRoomTimer(breakTimer, 25, 5).completedFocusSessions, 2);
});
