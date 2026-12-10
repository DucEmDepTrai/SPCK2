export function getStudyRoomSeconds(timer, now = Date.now()) {
  if (!timer) return 0;
  if (timer.running && Number.isFinite(timer.endsAt)) {
    return Math.max(0, Math.ceil((timer.endsAt - now) / 1000));
  }
  return Number.isInteger(timer.remainingSeconds)
    ? Math.max(0, timer.remainingSeconds)
    : 0;
}

export function startStudyRoomTimer(timer, now = Date.now()) {
  const remainingSeconds = getStudyRoomSeconds(timer, now);
  return {
    ...timer,
    running: remainingSeconds > 0,
    remainingSeconds,
    endsAt: remainingSeconds > 0 ? now + remainingSeconds * 1000 : null,
  };
}

export function pauseStudyRoomTimer(timer, now = Date.now()) {
  return {
    ...timer,
    running: false,
    remainingSeconds: getStudyRoomSeconds(timer, now),
    endsAt: null,
  };
}

export function advanceStudyRoomTimer(timer, focusMinutes, breakMinutes) {
  if (timer.phase === "focus") {
    return {
      phase: "break",
      running: false,
      remainingSeconds: breakMinutes * 60,
      endsAt: null,
      completedFocusSessions: timer.completedFocusSessions + 1,
    };
  }
  return {
    phase: "focus",
    running: false,
    remainingSeconds: focusMinutes * 60,
    endsAt: null,
    completedFocusSessions: timer.completedFocusSessions,
  };
}
