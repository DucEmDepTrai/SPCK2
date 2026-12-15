const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTES_PER_SECTION = 15;

function localDate(value) {
  const date = new Date(`${value}T00:00:00`);
  if (
    !Number.isFinite(date.getTime()) ||
    dateKey(date) !== value
  ) {
    throw new Error("Ngày thi không hợp lệ.");
  }
  date.setHours(0, 0, 0, 0);
  return date;
}

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function buildExamStudyPlan({
  examDate,
  dailyMinutes,
  summaries = [],
  summaryIds,
  completedTaskIds = [],
  now = Date.now(),
}) {
  if (!Number.isInteger(dailyMinutes) || dailyMinutes < 5 || dailyMinutes > 600) {
    throw new Error("Thời gian học mỗi ngày phải từ 5 đến 600 phút.");
  }
  const exam = localDate(examDate);
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const daysUntilExam = Math.max(0, Math.ceil((exam.getTime() - today.getTime()) / DAY_MS));
  const requestedIds = new Set(summaryIds || summaries.map((summary) => summary.id));
  const selectedIds = new Set(
    summaries.filter((summary) => requestedIds.has(summary.id)).map((summary) => summary.id),
  );
  const completed = new Set(completedTaskIds);
  const tasks = summaries
    .filter((summary) => selectedIds.has(summary.id))
    .flatMap((summary) =>
      (summary.sections || []).map((section) => ({
        id: `${summary.id}-${section.id}`,
        title: section.title,
        detail: `${summary.title}: ${section.detail}`,
        summaryId: summary.id,
        sectionId: section.id,
        minutes: MINUTES_PER_SECTION,
      })),
    )
    .filter((task) => !completed.has(task.id));

  const slotsPerDay = Math.max(1, Math.floor(dailyMinutes / MINUTES_PER_SECTION));
  const reviewDays = daysUntilExam >= 4 ? Math.min(3, Math.ceil(daysUntilExam * 0.2)) : daysUntilExam > 1 ? 1 : 0;
  const studyDays = Math.max(1, daysUntilExam - reviewDays);
  const requiredStudyDays = Math.ceil(tasks.length / slotsPerDay);
  const suggestedMinutes = tasks.length
    ? Math.max(dailyMinutes, Math.ceil((tasks.length * MINUTES_PER_SECTION) / studyDays / 5) * 5)
    : dailyMinutes;
  const schedule = Array.from({ length: Math.max(daysUntilExam, 1) }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() + index);
    return { date: dateKey(date), tasks: [] };
  });
  const contentScheduleDays = Math.max(1, daysUntilExam - reviewDays);
  tasks.forEach((task, index) => {
    const dayIndex = Math.min(Math.floor(index / slotsPerDay), contentScheduleDays - 1);
    schedule[dayIndex].tasks.push(task);
  });
  if (reviewDays && schedule.length) {
    for (let index = 0; index < reviewDays; index += 1) {
      const dayIndex = Math.max(0, daysUntilExam - reviewDays + index);
      if (schedule[dayIndex]) {
        schedule[dayIndex].review = index === reviewDays - 1 ? "Thi thử và ôn tổng hợp" : "Ôn lại các phần đã học";
      }
    }
  }

  return {
    daysUntilExam,
    remainingTasks: tasks.length,
    requiredStudyDays,
    overloaded: requiredStudyDays > studyDays,
    suggestedMinutes,
    schedule,
    selectedSummaryCount: selectedIds.size,
  };
}
