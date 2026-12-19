import { useEffect, useState } from "react";

const DAY_LABELS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const EMPTY_STATS = [
  { icon: "clock", label: "Thời gian học hôm nay", value: "0 phút", note: "Chưa có thời gian học" },
  { icon: "cards", label: "Flashcard đã ôn", value: "0", note: "0 thẻ đã tạo" },
  { icon: "quiz", label: "Điểm quiz trung bình", value: "—", note: "Chưa có bài quiz" },
  { icon: "document", label: "Tài liệu đã tóm tắt", value: "0", note: "Trong tài khoản của bạn" },
];

const SHORTCUTS = [
  { icon: "chat", title: "AI Chat", desc: "Hỏi gia sư AI", href: "/chat", color: "#6366f1" },
  { icon: "document", title: "Tóm tắt tài liệu", desc: "Tải PDF, lấy ý chính", href: "/summary", color: "#8b5cf6" },
  { icon: "cards", title: "Flashcard", desc: "Ôn thẻ ghi nhớ", href: "/flashcards", color: "#ec4899" },
  { icon: "quiz", title: "Quiz", desc: "Luyện đề trắc nghiệm", href: "/quiz", color: "#f59e0b" },
];

const ICON_ALIASES = {
  "⏱️": "clock",
  "🗂️": "cards",
  "📝": "quiz",
  "📄": "document",
  "💬": "chat",
};
const EMPTY_SUMMARIES = [];
const DEFAULT_STUDY_PREFERENCES = {
  explanationLevel: "normal",
  learningStyle: "mixed",
  reminderEnabled: false,
  reminderTime: "19:00",
  conceptPrerequisites: {},
};

function dateAfter(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

// Vẽ biểu tượng SVG theo tên dùng trong dữ liệu Dashboard.
function DashboardIcon({ name, className }) {
  const icon = ICON_ALIASES[name] || name;
  const shape = {
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    cards: <><rect x="4" y="5" width="13" height="15" rx="2" /><path d="M8 3h10a2 2 0 0 1 2 2v12M8 9h5m-5 4h5" /></>,
    quiz: <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4.5h6M8 10h8m-8 4h5m-5 4h3" /></>,
    document: <><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v5h5M9 12h6m-6 4h6" /></>,
    chat: <><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-6a7.5 7.5 0 1 1 17-3.5Z" /><path d="M8 11h8m-8 3h5" /></>,
    library: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z" /><path d="M4 5.5v12M8 8h8m-8 4h8m-8 4h5" /></>,
    flame: <path d="M12 22a7 7 0 0 0 7-7c0-3.7-2.8-6.1-5-8-.2 2.2-1.3 3.3-2.2 3.8C12 7 10.5 4.5 8 2c.4 4-1 6.1-2.3 8C4.6 11.6 4 13.2 4 15a8 8 0 0 0 8 7Zm0-3a3 3 0 0 0 3-3c0-1.4-.8-2.3-2-3.5-.3 1.1-.9 1.7-1.5 2-.3-1-.9-1.7-1.8-2.5.1 1.6-.7 2.4-.7 4a3 3 0 0 0 3 3Z" />,
    sparkle: <><path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z" /><path d="m19 16 .9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9L19 16ZM5 2l.7 1.3L7 4l-1.3.7L5 6l-.7-1.3L3 4l1.3-.7L5 2Z" /></>,
  }[icon] || <><circle cx="12" cy="12" r="9" /><path d="M8 12h8" /></>;

  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill={icon === "flame" ? "currentColor" : "none"}
      stroke={icon === "flame" ? "none" : "currentColor"}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {shape}
    </svg>
  );
}

function greeting() {
  const h = new Date().getHours();
  if (h < 11) return "Chào buổi sáng";
  if (h < 14) return "Chào buổi trưa";
  if (h < 18) return "Chào buổi chiều";
  return "Chào buổi tối";
}

// Viết tắt tên người dùng để hiển thị trong avatar.
function initials(name = "") {
  return name.split(" ").filter(Boolean).slice(-2).map((w) => w[0]).join("").toUpperCase() || "U";
}

function formatReviewTime(value) {
  return new Intl.DateTimeFormat("vi-VN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function activityDate(activity) {
  if (Number.isFinite(activity.createdAt)) return new Date(activity.createdAt);
  if (activity.createdAt?.toDate) return activity.createdAt.toDate();
  return null;
}

function formatActivityDay(date) {
  if (!date) return "Gần đây";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const activityDay = new Date(date);
  activityDay.setHours(0, 0, 0, 0);
  const daysAgo = Math.round((today - activityDay) / 86_400_000);
  if (daysAgo === 0) return "Hôm nay";
  if (daysAgo === 1) return "Hôm qua";
  if (daysAgo > 1 && daysAgo < 7) return `${daysAgo} ngày trước`;
  return new Intl.DateTimeFormat("vi-VN", { day: "numeric", month: "short" }).format(date);
}

function cleanDocumentTitle(value = "") {
  return value
    .replace(/\.[a-z0-9]{2,5}$/i, "")
    .replace(/[_-]+/g, " ")
    .trim() || "tài liệu";
}

function cleanStepDetail(value = "") {
  return value
    .replace(/\[([^\],]+\.(?:pptx?|pdf|docx?|txt)),\s*đoạn\s*(\d+)\]/gi, "Nguồn: đoạn $2")
    .replace(/\s+/g, " ")
    .trim();
}

function getStudyChallenge() {
  const value = new URLSearchParams(window.location.search).get("studyChallenge");
  if (!value) return null;
  try {
    const challenge = JSON.parse(value);
    if (
      typeof challenge.topic !== "string" ||
      !challenge.topic.trim() ||
      !Number.isInteger(challenge.minutes) ||
      challenge.minutes < 5 ||
      challenge.minutes > 60
    ) {
      return null;
    }
    return { topic: challenge.topic.trim().slice(0, 80), minutes: challenge.minutes };
  } catch {
    return null;
  }
}

export default function Dashboard({
  user = { name: "Bạn", email: "" },
  stats = EMPTY_STATS,
  weekly = [0, 0, 0, 0, 0, 0, 0],
  dayLabels = DAY_LABELS,
  goal = { done: 0, target: 15 },
  activities = [],
  streak = 0,
  dueFlashcards = 0,
  nextReviewAt = null,
  learningPath = [],
  todayPlan = [],
  concepts = [],
  weakConcepts = [],
  preferences = null,
  typicalStudyHour = null,
  summaryChoices = EMPTY_SUMMARIES,
  examPlan = null,
  examSchedule = null,
  loading = false,
  error = "",
  onLogout,
  onNavigate,
  onUpdateGoal,
  onSaveExamPlan,
  onSavePreferences,
  onToggleExamTask,
  onToggleLearningStep,
  onCreateStudyRoom,
}) {
  // Tính dữ liệu trình bày từ props; dữ liệu gốc được tải và tổng hợp trong db.js.
  const go = (href) => (e) => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate(href);
    }
  };

  const displayName = user.displayName || user.name || user.email || "Bạn";
  const firstName = displayName.split(" ").filter(Boolean).slice(-1)[0] || displayName;
  const unavailable = !loading && Boolean(error);
  const hasStartedLearning =
    activities.length > 0 || stats.some(({ value }) => !["0", "0 phút", "—"].includes(value));
  const isNewLearner = !loading && !unavailable && !hasStartedLearning;

  const todayIdx = weekly.length - 1;
  const pct = goal.target > 0 ? Math.min(100, Math.round((goal.done / goal.target) * 100)) : 0;
  const chartDates = weekly.map((_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (weekly.length - 1 - index));
    return date;
  });
  const activityByDate = new Map();
  activities.forEach((activity) => {
    const date = activityDate(activity);
    if (!date) return;
    const key = dateKey(date);
    activityByDate.set(key, [...(activityByDate.get(key) || []), activity.text]);
  });
  const activityGroups = [];
  activities.forEach((activity, index) => {
    const date = activityDate(activity);
    const key = date ? dateKey(date) : "recent";
    let group = activityGroups.find((item) => item.key === key);
    if (!group) {
      group = { key, label: formatActivityDay(date), items: [] };
      activityGroups.push(group);
    }
    group.items.push({ ...activity, key: activity.id || `${key}-${index}`, date });
  });
  const R = 46;
  const C = 2 * Math.PI * R;
  const [challengeTopic, setChallengeTopic] = useState("");
  const [shareNotice, setShareNotice] = useState("");
  const [challengeLink, setChallengeLink] = useState("");
  const [incomingChallenge] = useState(getStudyChallenge);
  const [challengeSeconds, setChallengeSeconds] = useState(0);
  const [chartTooltipIndex, setChartTooltipIndex] = useState(null);
  const [focusMinutes, setFocusMinutes] = useState("25");
  const [breakMinutes, setBreakMinutes] = useState("5");
  const [durationPreset, setDurationPreset] = useState("25/5");
  const [roomCreating, setRoomCreating] = useState(false);
  const [roomError, setRoomError] = useState("");
  const [createdRoomId, setCreatedRoomId] = useState("");
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState(String(goal.target));
  const [goalSaving, setGoalSaving] = useState(false);
  const [goalSaveError, setGoalSaveError] = useState("");
  const [pathSavingId, setPathSavingId] = useState("");
  const [pathError, setPathError] = useState("");
  const [dismissedPlanTasks, setDismissedPlanTasks] = useState(() => new Set());
  const [todayPlanOrder, setTodayPlanOrder] = useState([]);
  const [examDate, setExamDate] = useState(() => dateAfter(14));
  const [dailyStudyMinutes, setDailyStudyMinutes] = useState("30");
  const [selectedSummaryIds, setSelectedSummaryIds] = useState([]);
  const [examPlanSaving, setExamPlanSaving] = useState(false);
  const [examPlanError, setExamPlanError] = useState("");
  const [examTaskError, setExamTaskError] = useState("");
  const [preferencesSaving, setPreferencesSaving] = useState(false);
  const [preferencesError, setPreferencesError] = useState("");
  const [preferencesDraft, setPreferencesDraft] = useState(DEFAULT_STUDY_PREFERENCES);
  const [syncedPreferencesKey, setSyncedPreferencesKey] = useState("");
  const currentPreferencesKey = preferences ? JSON.stringify(preferences) : "";
  if (currentPreferencesKey && currentPreferencesKey !== syncedPreferencesKey) {
    setSyncedPreferencesKey(currentPreferencesKey);
    setPreferencesDraft({
      ...DEFAULT_STUDY_PREFERENCES,
      ...preferences,
      conceptPrerequisites: preferences.conceptPrerequisites || {},
    });
  }
  const [initializedExamPlanKey, setInitializedExamPlanKey] = useState("");
  const currentExamPlanKey = examPlan
    ? JSON.stringify([examPlan.examDate, examPlan.dailyMinutes, examPlan.summaryIds || []])
    : "";
  if (currentExamPlanKey && currentExamPlanKey !== initializedExamPlanKey) {
    setInitializedExamPlanKey(currentExamPlanKey);
    setExamDate(examPlan.examDate);
    setDailyStudyMinutes(String(examPlan.dailyMinutes));
    setSelectedSummaryIds(examPlan.summaryIds || []);
  }
  const challengeRunning = challengeSeconds > 0;
  const sectionSteps = learningPath.filter((step) => step.summaryId);
  const completedSteps = sectionSteps.filter((step) => step.completed).length;
  const allSectionsComplete = sectionSteps.length > 0 && completedSteps === sectionSteps.length;
  const visibleTodayPlan = todayPlan
    .filter((task) => !dismissedPlanTasks.has(task.id))
    .sort((left, right) => {
      const leftOrder = todayPlanOrder.indexOf(left.id);
      const rightOrder = todayPlanOrder.indexOf(right.id);
      return (leftOrder < 0 ? Number.MAX_SAFE_INTEGER : leftOrder) -
        (rightOrder < 0 ? Number.MAX_SAFE_INTEGER : rightOrder);
    });
  const knowledgeConcepts = concepts
    .filter((concept) => (concept.attempts || (concept.correct || 0) + (concept.wrong || 0)) > 0)
    .sort((left, right) =>
      (left.effectiveMastery ?? left.mastery ?? 0.5) -
        (right.effectiveMastery ?? right.mastery ?? 0.5),
    )
    .slice(0, 12);

  useEffect(() => {
    if (!challengeRunning) return undefined;
    const timer = window.setInterval(() => {
      setChallengeSeconds((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [challengeRunning]);

  async function createLiveRoom() {
    if (!onCreateStudyRoom) return;
    setRoomCreating(true);
    setRoomError("");
    setShareNotice("");
    try {
      const roomId = await onCreateStudyRoom({
        topic: challengeTopic.trim() || "Chủ đề bạn đang học",
        focusMinutes: Number(focusMinutes),
        breakMinutes: Number(breakMinutes),
      });
      const link = new URL(window.location.href);
      link.searchParams.delete("studyChallenge");
      link.searchParams.set("studyRoom", roomId);
      setCreatedRoomId(roomId);
      setChallengeLink(link.toString());
      setShareNotice("Đã tạo phòng. Sao chép liên kết và gửi cho bạn học.");
    } catch (createError) {
      setRoomError(createError.message || "Không tạo được phòng học.");
    } finally {
      setRoomCreating(false);
    }
  }

  async function copyStudyChallenge() {
    try {
      await navigator.clipboard.writeText(challengeLink);
      setShareNotice("Đã sao chép liên kết. Gửi cho bạn bè để cùng bắt đầu.");
    } catch {
      setShareNotice("Trình duyệt không cho phép sao chép. Hãy chọn và sao chép liên kết bên dưới.");
    }
  }

  function openCreatedRoom() {
    if (!createdRoomId || !onNavigate) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("studyChallenge");
    url.searchParams.set("studyRoom", createdRoomId);
    window.history.pushState({}, "", url);
    onNavigate("/studyRoom");
  }

  async function saveGoal(event) {
    event.preventDefault();
    const target = Number(goalInput);
    if (!Number.isInteger(target) || target < 5 || target > 600) {
      setGoalSaveError("Nhập mục tiêu từ 5 đến 600 phút mỗi ngày.");
      return;
    }
    setGoalSaving(true);
    setGoalSaveError("");
    try {
      await onUpdateGoal(target);
      setEditingGoal(false);
    } catch (saveError) {
      setGoalSaveError(saveError.message || "Không lưu được mục tiêu học.");
    } finally {
      setGoalSaving(false);
    }
  }

  async function saveExamStudyPlan(event) {
    event.preventDefault();
    if (!onSaveExamPlan) return;
    setExamPlanSaving(true);
    setExamPlanError("");
    try {
      await onSaveExamPlan({
        examDate,
        dailyMinutes: Number(dailyStudyMinutes),
        summaryIds: selectedSummaryIds,
      });
    } catch (saveError) {
      setExamPlanError(saveError.message || "Không lưu được kế hoạch ôn thi.");
    } finally {
      setExamPlanSaving(false);
    }
  }

  async function toggleExamTask(taskId, completed) {
    if (!onToggleExamTask) return;
    setExamTaskError("");
    try {
      await onToggleExamTask(taskId, completed);
    } catch (saveError) {
      setExamTaskError(saveError.message || "Không cập nhật được tiến độ kế hoạch thi.");
    }
  }

  async function savePreferences(event) {
    event.preventDefault();
    if (!onSavePreferences) return;
    setPreferencesSaving(true);
    setPreferencesError("");
    try {
      if (preferencesDraft.reminderEnabled && !preferences?.reminderEnabled) {
        if (typeof window.Notification === "undefined") {
          throw new Error("Trình duyệt này không hỗ trợ thông báo nhắc học.");
        }
        const permission = await window.Notification.requestPermission();
        if (permission !== "granted") {
          throw new Error("Bạn chưa cấp quyền thông báo; các tùy chọn khác chưa được lưu.");
        }
      }
      await onSavePreferences(preferencesDraft);
    } catch (saveError) {
      setPreferencesError(saveError.message || "Không lưu được tùy chọn học tập.");
    } finally {
      setPreferencesSaving(false);
    }
  }

  function updatePrerequisiteSelection(conceptId, event) {
    const prerequisiteIds = Array.from(event.target.selectedOptions, (option) => option.value);
    if (prerequisiteIds.length > 5) {
      setPreferencesError("Mỗi khái niệm có thể có tối đa 5 kiến thức nền.");
      return;
    }
    setPreferencesError("");
    setPreferencesDraft((current) => ({
      ...current,
      conceptPrerequisites: {
        ...current.conceptPrerequisites,
        [conceptId]: prerequisiteIds,
      },
    }));
  }

  async function toggleLearningStep(step) {
    if (!onToggleLearningStep || !step.summaryId) return;
    const savingId = `${step.summaryId}:${step.id}`;
    setPathSavingId(savingId);
    setPathError("");
    try {
      await onToggleLearningStep(step.summaryId, step.id, !step.completed);
    } catch (saveError) {
      setPathError(saveError.message || "Không lưu được tiến độ lộ trình học.");
    } finally {
      setPathSavingId("");
    }
  }

  function moveTodayTask(taskId, direction) {
    const order = visibleTodayPlan.map((task) => task.id);
    const currentIndex = order.indexOf(taskId);
    const nextIndex = currentIndex + direction;
    if (currentIndex < 0 || nextIndex < 0 || nextIndex >= order.length) return;
    [order[currentIndex], order[nextIndex]] = [order[nextIndex], order[currentIndex]];
    setTodayPlanOrder(order);
  }

  function dismissTodayTask(taskId) {
    setDismissedPlanTasks((current) => new Set([...current, taskId]));
  }

  return (
    <div className="db">
      <style>{CSS}</style>

      {/* Thanh trên cùng */}
      <header className="db-top">
        <div className="db-top-inner">
          <a href="/" className="db-logo" onClick={go("/dashboard")} aria-label="StudentAI, tổng quan">
            Student<span>AI</span>
          </a>
          <div className="db-top-links">
            <a
              href="/library"
              className="db-library-link"
              onClick={go("/library")}
              aria-label="Mở thư viện học tập"
            >
              <DashboardIcon name="library" />
              <span>Thư viện</span>
            </a>
            <a
              href="/forum"
              className="db-library-link"
              onClick={go("/forum")}
              aria-label="Mở diễn đàn học tập"
            >
              <DashboardIcon name="chat" />
              <span>Diễn đàn</span>
            </a>
          </div>
          <div className="db-user">
            <span className="db-avatar">{initials(displayName)}</span>
            <span className="db-user-name">{displayName}</span>
            {onLogout && (
              <button type="button" className="db-logout" onClick={onLogout}>
                Đăng xuất
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="db-main">
        {/* Lời chào */}
        <section className="db-hero">
          <div>
            <p className="db-hello">{greeting()} <DashboardIcon name="sparkle" className="db-hello-icon" /></p>
            <h1>
              Chào {firstName}, hôm nay <span>học gì</span> nào?
            </h1>
            <p className="db-hero-sub">
              {streak > 0
                ? `Bạn đang có chuỗi ${streak} ngày. Học hôm nay để lên ${streak + 1}.`
                : "Bắt đầu một buổi học ngắn hôm nay để xây dựng thói quen."}
            </p>
          </div>
          <div className="db-hero-actions">
            <a
              href={dueFlashcards ? "/library" : "/chat"}
              className="db-hero-action"
              onClick={go(dueFlashcards ? "/library" : "/chat")}
            >
              {dueFlashcards
                ? <>Ôn {dueFlashcards} thẻ đến hạn <span>· khoảng {Math.max(1, Math.ceil(dueFlashcards / 2))} phút</span></>
                : <>Bắt đầu phiên học <span>· khoảng 15 phút</span></>}
              <span aria-hidden="true">→</span>
            </a>
            <div className="db-streak" title="Số ngày học liên tiếp">
              <DashboardIcon name="flame" className="db-fire" />
              <strong>{streak}</strong>
              <small>ngày liên tiếp</small>
            </div>
          </div>
        </section>

        <section className="db-exam" aria-labelledby="db-exam-title">
          <div className="db-exam-heading">
            <div>
              <p className="db-feature-kicker">LẬP KẾ HOẠCH NGƯỢC</p>
              <h2 id="db-exam-title">Chuẩn bị cho ngày thi</h2>
              <p>Chọn ghi chú, ngày thi và thời lượng học mỗi ngày.</p>
            </div>
            {examSchedule && (
              <span className="db-today-time">
                Còn {examSchedule.daysUntilExam} ngày
              </span>
            )}
          </div>
          <form className="db-exam-form" onSubmit={saveExamStudyPlan}>
            <label>
              Ngày thi
              <input
                type="date"
                min={dateAfter(0)}
                value={examDate}
                onChange={(event) => setExamDate(event.target.value)}
                required
              />
            </label>
            <label>
              Phút học mỗi ngày
              <input
                type="number"
                min="5"
                max="600"
                step="5"
                value={dailyStudyMinutes}
                onChange={(event) => setDailyStudyMinutes(event.target.value)}
                required
              />
            </label>
            <fieldset>
              <legend>Ghi chú đưa vào lộ trình</legend>
              {summaryChoices.length ? summaryChoices.map((summary) => (
                <label key={summary.id}>
                  <input
                    type="checkbox"
                    checked={selectedSummaryIds.includes(summary.id)}
                    onChange={(event) =>
                      setSelectedSummaryIds((current) =>
                        event.target.checked
                          ? [...new Set([...current, summary.id])]
                          : current.filter((id) => id !== summary.id),
                      )
                    }
                  />
                  <span>{summary.title} · {summary.sections.length} phần</span>
                </label>
              )) : (
                <p>Tạo ghi chú tóm tắt trước để thêm nội dung vào kế hoạch.</p>
              )}
            </fieldset>
            <button type="submit" disabled={examPlanSaving || !summaryChoices.length}>
              {examPlanSaving ? "Đang lưu…" : examPlan ? "Cập nhật kế hoạch" : "Tạo kế hoạch"}
            </button>
            {examPlanError && <p role="alert">{examPlanError}</p>}
          </form>
          {examSchedule && (
            <div className="db-exam-schedule">
              <p>
                Còn {examSchedule.remainingTasks} phần học · khoảng {examPlan.dailyMinutes} phút mỗi ngày
              </p>
              {examSchedule.overloaded && (
                <p className="db-exam-warning" role="status">
                  Với thời lượng hiện tại, có thể chưa đủ thời gian. Cân nhắc tăng lên khoảng {examSchedule.suggestedMinutes} phút/ngày.
                </p>
              )}
              {examSchedule.schedule.slice(0, 7).map((day) => (
                <div className="db-exam-day" key={day.date}>
                  <strong>{new Date(`${day.date}T00:00:00`).toLocaleDateString("vi-VN", { weekday: "short", day: "numeric", month: "short" })}</strong>
                  <div>
                    {day.tasks.map((task) => (
                      <label key={task.id}>
                        <input
                          type="checkbox"
                          checked={false}
                          onChange={() => toggleExamTask(task.id, true)}
                        />
                        <span>{task.title} <small>· {task.detail}</small></span>
                      </label>
                    ))}
                    {day.review && <p>{day.review}</p>}
                  </div>
                </div>
              ))}
              {examTaskError && <p role="alert">{examTaskError}</p>}
            </div>
          )}
        </section>

        {error && <p className="db-error" role="alert">{error}</p>}

        <section className="db-today" aria-labelledby="db-today-title">
          <div className="db-today-heading">
            <div>
              <p className="db-feature-kicker">GỢI Ý CÁ NHÂN HÓA</p>
              <h2 id="db-today-title">Hôm nay học gì?</h2>
              <p>Tối đa 3 việc, dựa trên lịch ôn và tiến độ của bạn.</p>
            </div>
            {visibleTodayPlan.length > 0 && (
              <span className="db-today-time">
                Khoảng {visibleTodayPlan.reduce((sum, task) => sum + task.minutes, 0)} phút
              </span>
            )}
          </div>
          {visibleTodayPlan.length ? (
            <ol className="db-today-list">
              {visibleTodayPlan.map((task, index) => (
                <li key={task.id}>
                  <span className="db-today-number">{index + 1}</span>
                  <div className="db-today-task">
                    <h3>{task.title}</h3>
                    <p>{task.detail}</p>
                    <small>Khoảng {task.minutes} phút</small>
                  </div>
                  <div className="db-today-actions">
                    <a href={task.href} onClick={go(task.href)}>Bắt đầu <span aria-hidden="true">→</span></a>
                    <button
                      type="button"
                      onClick={() => moveTodayTask(task.id, -1)}
                      disabled={index === 0}
                      aria-label={`Đưa "${task.title}" lên trước`}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => moveTodayTask(task.id, 1)}
                      disabled={index === visibleTodayPlan.length - 1}
                      aria-label={`Đưa "${task.title}" xuống sau`}
                    >
                      ↓
                    </button>
                    <button type="button" onClick={() => dismissTodayTask(task.id)}>Để sau</button>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="db-today-empty">
              Chưa có gợi ý cá nhân hóa. Hãy tạo flashcard, làm quiz hoặc thêm ghi chú tóm tắt để bắt đầu.
            </p>
          )}
        </section>

        <section className="db-knowledge" aria-labelledby="db-knowledge-title">
          <div className="db-knowledge-heading">
            <div>
              <p className="db-feature-kicker">TIẾN ĐỘ THEO KHÁI NIỆM</p>
              <h2 id="db-knowledge-title">Bản đồ kiến thức</h2>
              <p>
                Điểm ước tính từ quiz và ôn thẻ; đang hiển thị tối đa 12 khái niệm cần củng cố nhất.
              </p>
            </div>
            <a href="/quiz" onClick={go("/quiz")}>
              {weakConcepts.length
                ? "Luyện điểm yếu"
                : knowledgeConcepts.length
                  ? "Làm quiz"
                  : "Làm quiz đầu tiên"} <span aria-hidden="true">→</span>
            </a>
          </div>
          {knowledgeConcepts.length ? (
            <div className="db-concept-grid">
              {knowledgeConcepts.map((concept) => {
                const mastery = concept.effectiveMastery ?? concept.mastery ?? 0.5;
                const percent = Math.round(mastery * 100);
                const level = percent < 45 ? "needs-work" : percent < 75 ? "building" : "strong";
                const prerequisiteIds = Array.isArray(
                  preferencesDraft.conceptPrerequisites?.[concept.id],
                )
                  ? preferencesDraft.conceptPrerequisites[concept.id]
                  : [];
                const prerequisites = prerequisiteIds
                  .map((id) => concepts.find((item) => item.id === id))
                  .filter(Boolean);
                const weakPrerequisites = prerequisites.filter(
                  (item) => (item.effectiveMastery ?? item.mastery ?? 0.5) < 0.6,
                );
                return (
                  <article className={`db-concept ${level}`} key={concept.id}>
                    <div className="db-concept-title">
                      <strong>{concept.name || "Khái niệm"}</strong>
                      <span>{percent}%</span>
                    </div>
                    <progress value={percent} max="100" aria-label={`Mức nắm vững ${percent}%`} />
                    <small>
                      {(concept.correct || 0) + (concept.wrong || 0)} lượt ·{" "}
                      {level === "needs-work" ? "Cần củng cố" : level === "building" ? "Đang hình thành" : "Khá vững"}
                    </small>
                    {weakPrerequisites.length > 0 && (
                      <p className="db-concept-prerequisite-warning">
                        Có thể cần ôn trước: {weakPrerequisites.map((item) => item.name).join(", ")}
                      </p>
                    )}
                    <details className="db-concept-prerequisites">
                      <summary>Kiến thức nền ({prerequisiteIds.length}/5)</summary>
                      <label>
                        <span>Chọn tối đa 5 khái niệm cần nắm trước</span>
                        <select
                          multiple
                          size="3"
                          value={prerequisiteIds}
                          onChange={(event) => updatePrerequisiteSelection(concept.id, event)}
                          aria-label={`Kiến thức nền cần có trước ${concept.name}`}
                        >
                          {concepts.filter((item) => item.id !== concept.id).map((item) => (
                            <option key={item.id} value={item.id}>{item.name}</option>
                          ))}
                        </select>
                      </label>
                    </details>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="db-knowledge-empty">
              Hoàn thành quiz hoặc ôn flashcard để StudentAI bắt đầu ước tính mức độ nắm vững từng khái niệm.
            </p>
          )}
        </section>

        <form className="db-preferences" onSubmit={savePreferences}>
          <div className="db-preferences-heading">
            <div>
              <p className="db-feature-kicker">CÁCH HỌC CỦA BẠN</p>
              <h2>Cá nhân hóa gia sư và lời nhắc</h2>
              <p>Chọn cách giải thích phù hợp; bản đồ kiến thức và thiết lập này được lưu trong tài khoản.</p>
            </div>
          </div>
          <div className="db-preferences-fields">
            <label>
              Mức giải thích
              <select
                value={preferencesDraft.explanationLevel}
                onChange={(event) =>
                  setPreferencesDraft((current) => ({ ...current, explanationLevel: event.target.value }))
                }
              >
                <option value="simple">Đơn giản, từng bước</option>
                <option value="normal">Vừa phải</option>
                <option value="deep">Chuyên sâu</option>
              </select>
            </label>
            <label>
              Cách học ưa thích
              <select
                value={preferencesDraft.learningStyle}
                onChange={(event) =>
                  setPreferencesDraft((current) => ({ ...current, learningStyle: event.target.value }))
                }
              >
                <option value="mixed">Kết hợp</option>
                <option value="examples">Ví dụ trước</option>
                <option value="visual">Bảng và sơ đồ chữ</option>
                <option value="formulas">Công thức và ký hiệu</option>
              </select>
            </label>
            <label>
              Giờ nhắc học
              <input
                type="time"
                value={preferencesDraft.reminderTime}
                onChange={(event) =>
                  setPreferencesDraft((current) => ({ ...current, reminderTime: event.target.value }))
                }
              />
              {typicalStudyHour !== null && (
                <small>
                  Giờ bạn thường học: {String(typicalStudyHour).padStart(2, "0")}:00
                </small>
              )}
            </label>
            <label className="db-reminder-toggle">
              <input
                type="checkbox"
                checked={preferencesDraft.reminderEnabled}
                onChange={(event) =>
                  setPreferencesDraft((current) => ({ ...current, reminderEnabled: event.target.checked }))
                }
              />
              Bật thông báo nhắc học
            </label>
          </div>
          <p className="db-preferences-note">
            Thông báo chỉ hoạt động khi StudentAI đang mở và trình duyệt đã cho phép thông báo.
          </p>
          {preferencesError && <p className="db-preferences-error" role="alert">{preferencesError}</p>}
          <button type="submit" disabled={preferencesSaving}>
            {preferencesSaving ? "Đang lưu…" : "Lưu tùy chọn"}
          </button>
        </form>

        {/* Lối tắt đặt ngay dưới lời chào để người mới có thể bắt đầu nhanh. */}
        <section aria-label="Bắt đầu học">
          <h2 className="db-title">Bắt đầu học</h2>
          <div className="db-shortcuts">
            {SHORTCUTS.map((s) => (
              <a key={s.href} href={s.href} className="db-short" onClick={go(s.href)} style={{ "--c": s.color }}>
                <span className="db-short-icon"><DashboardIcon name={s.icon} /></span>
                <div>
                  <h3>{s.title}</h3>
                  <p>{s.desc}</p>
                </div>
                <span className="db-arrow">→</span>
              </a>
            ))}
          </div>
        </section>

        {isNewLearner ? (
          <section className="db-onboarding" aria-labelledby="db-onboarding-title">
            <div>
              <p className="db-feature-kicker">LỘ TRÌNH KHỞI ĐẦU</p>
              <h2 id="db-onboarding-title">Bắt đầu trong 3 bước</h2>
              <p>Chọn một cách bắt đầu, StudentAI sẽ giúp bạn đi tiếp từ đó.</p>
            </div>
            <ol>
              <li><span>1</span><a href="/summary" onClick={go("/summary")}>Tải tài liệu đầu tiên</a></li>
              <li><span>2</span><a href="/flashcards" onClick={go("/flashcards")}>Tạo bộ flashcard</a></li>
              <li><span>3</span><a href="/quiz" onClick={go("/quiz")}>Làm quiz đầu tiên</a></li>
            </ol>
          </section>
        ) : (
          <section className="db-stats" aria-label="Thống kê học tập">
            {stats.map((s) => (
              <a
                key={s.label}
                href={{ clock: "/chat", cards: "/flashcards", quiz: "/quiz", document: "/summary" }[s.icon] || "/dashboard"}
                className="db-stat db-stat-link"
                onClick={go({ clock: "/chat", cards: "/flashcards", quiz: "/quiz", document: "/summary" }[s.icon] || "/dashboard")}
              >
                <span className="db-stat-icon"><DashboardIcon name={s.icon} /></span>
                <div className="db-stat-value">{loading || unavailable ? "—" : s.value}</div>
                <div className="db-stat-label">{s.label}</div>
                <div className="db-stat-note">
                  {loading ? "Đang tải dữ liệu của bạn…" : unavailable ? "Dữ liệu chưa khả dụng." : (
                    s.icon === "clock"
                      ? weekly[todayIdx - 1] > 0
                        ? `${goal.done - weekly[todayIdx - 1] > 0 ? "+" : ""}${goal.done - weekly[todayIdx - 1]} phút so với hôm qua`
                        : goal.done > 0
                          ? "Hôm qua chưa ghi nhận thời gian học"
                          : s.note
                      : s.note
                  )}
                </div>
              </a>
            ))}
          </section>
        )}

        {/* Biểu đồ + mục tiêu */}
        <section className="db-row">
          <div className="db-panel db-chart">
            <h2>Thời gian học 7 ngày qua</h2>
            <div className="db-bars" role="group" aria-label="Biểu đồ số phút học mỗi ngày trong tuần">
              {weekly.map((m, i) => {
                const dayName = dayLabels[i] || DAY_LABELS[i];
                const dateLabel = new Intl.DateTimeFormat("vi-VN", { day: "numeric", month: "short" }).format(chartDates[i]);
                const studyNotes = activityByDate.get(dateKey(chartDates[i]));
                const tooltip = `${dayName}, ${dateLabel}: ${m} phút${studyNotes?.length ? ` · ${studyNotes.join(", ")}` : ""}`;
                return (
                  <div
                    key={i}
                    className={`db-bar-col${chartTooltipIndex === i ? " is-tooltip-open" : ""}`}
                    role="button"
                    tabIndex={0}
                    title={tooltip}
                    aria-label={tooltip}
                    aria-expanded={chartTooltipIndex === i}
                    data-tooltip={tooltip}
                    onClick={() => setChartTooltipIndex((current) => current === i ? null : i)}
                    onBlur={() => setChartTooltipIndex(null)}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") setChartTooltipIndex(null);
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setChartTooltipIndex((current) => current === i ? null : i);
                      }
                    }}
                  >
                    <span className="db-bar-val">{loading || unavailable ? "—" : `${m}p`}</span>
                    <div className="db-bar-track">
                      <span className="db-bar-target" aria-hidden="true" />
                      <div
                        className={"db-bar" + (i === todayIdx ? " is-today" : "") + (m === 0 ? " is-empty" : "")}
                        style={{ height: `${m === 0 || !goal.target ? 0 : Math.min(100, (m / (goal.target * 1.25)) * 100)}%` }}
                      />
                    </div>
                    <span className={"db-bar-day" + (i === todayIdx ? " is-today" : "")}>{dayName}</span>
                  </div>
                );
              })}
            </div>
            <p className="db-chart-note">Cột tỉ lệ với mục tiêu {goal.target} phút · đường ngang là mục tiêu</p>
          </div>

          <div className="db-panel db-goal">
            <div className="db-goal-heading">
              <h2>Mục tiêu hôm nay</h2>
              {onUpdateGoal && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingGoal((current) => !current);
                    setGoalInput(String(goal.target));
                    setGoalSaveError("");
                  }}
                  aria-expanded={editingGoal}
                >
                  {editingGoal ? "Đóng" : "Điều chỉnh"}
                </button>
              )}
            </div>
            <div className="db-ring">
              <svg viewBox="0 0 120 120" width="150" height="150" aria-hidden="true">
                <defs>
                  <linearGradient id="db-grad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#818cf8" />
                    <stop offset="100%" stopColor="#f472b6" />
                  </linearGradient>
                </defs>
                <circle cx="60" cy="60" r={R} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="10" />
                <circle
                  cx="60"
                  cy="60"
                  r={R}
                  fill="none"
                  stroke="url(#db-grad)"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={C}
                  strokeDashoffset={C * (1 - pct / 100)}
                  transform="rotate(-90 60 60)"
                />
              </svg>
              <div className="db-ring-text">
                <strong>{loading || unavailable ? "—" : `${pct}%`}</strong>
                <small>
                  {loading || unavailable ? "Đang tải…" : `${goal.done}/${goal.target} phút`}
                </small>
              </div>
            </div>
            <p className="db-goal-note">
              {loading || unavailable
                ? "Tiến độ sẽ hiển thị sau khi tải dữ liệu."
                : pct >= 100
                ? <>Tuyệt vời! Bạn đã hoàn thành mục tiêu <DashboardIcon name="sparkle" className="db-inline-icon" /></>
                : goal.done === 0
                    ? `Bắt đầu với ${goal.target} phút học hôm nay nhé.`
                    : `Đã học ${goal.done} phút. Thêm ${goal.target - goal.done} phút nữa là xong mục tiêu hôm nay.`}
            </p>
            {editingGoal && (
                  <form className="db-goal-form" onSubmit={saveGoal}>
                    <label>
                      Mục tiêu mỗi ngày (phút)
                      <input
                        type="number"
                        min="5"
                        max="600"
                        step="5"
                        value={goalInput}
                        onChange={(event) => setGoalInput(event.target.value)}
                        disabled={goalSaving}
                      />
                    </label>
                    <div>
                      <button type="submit" disabled={goalSaving}>
                        {goalSaving ? "Đang lưu…" : "Lưu mục tiêu"}
                      </button>
                      <button type="button" disabled={goalSaving} onClick={() => setEditingGoal(false)}>
                        Hủy
                      </button>
                    </div>
                    {goalSaveError && <p role="alert">{goalSaveError}</p>}
                  </form>
            )}
          </div>
        </section>

        <section className="db-feature-grid" aria-label="Tính năng học tập">
          <article className="db-feature db-review-feature">
            <span className="db-feature-icon">🧠</span>
            <div>
              <p className="db-feature-kicker">ÔN TẬP NGẮT QUÃNG</p>
              <h2>{dueFlashcards ? `${dueFlashcards} thẻ đang đến hạn` : "Ôn đúng lúc, nhớ lâu hơn"}</h2>
              <p>
                {dueFlashcards
                  ? "Bắt đầu phiên ôn và chọn mức độ nhớ để lên lịch lần tiếp theo."
                  : nextReviewAt
                    ? `Lượt ôn tiếp theo: ${formatReviewTime(nextReviewAt)}.`
                    : "Flashcard mới sẽ được đưa vào lịch ôn ngay sau khi tạo."}
              </p>
              <a href="/library" className="db-feature-button db-review-action" onClick={go("/library")}>
                {dueFlashcards ? "Ôn thẻ đến hạn" : "Mở thư viện"} <span aria-hidden="true">→</span>
              </a>
            </div>
          </article>

          <article className="db-feature db-path-feature">
            <span className="db-feature-icon">🧭</span>
            <div className="db-feature-content">
              <p className="db-feature-kicker">LỘ TRÌNH CÁ NHÂN HÓA</p>
              <h2>{sectionSteps.length ? "Ôn tập theo từng phần" : "Gợi ý bước học tiếp theo"}</h2>
              <p className="db-feature-sub">
                {sectionSteps.length
                  ? `Từ tài liệu: ${cleanDocumentTitle(sectionSteps[0].summaryTitle)}`
                  : "Dựa trên flashcard, quiz và thời gian học của bạn."}
              </p>
              {sectionSteps.length > 0 && (
                <>
                  <p className="db-path-progress" role="status">
                    {completedSteps}/{sectionSteps.length} phần đã đánh dấu là đã ôn
                  </p>
                  <progress
                    className="db-path-progress-bar"
                    value={completedSteps}
                    max={sectionSteps.length}
                    aria-label={`Tiến độ tự đánh dấu: ${completedSteps} trên ${sectionSteps.length} phần`}
                  />
                </>
              )}
              {allSectionsComplete ? (
                <div className="db-path-next">
                  <p>Tuyệt vời! Bạn đã hoàn thành lộ trình tự đánh dấu.</p>
                  <a href="/quiz" onClick={go("/quiz")}>Làm quiz cho tài liệu này <span aria-hidden="true">→</span></a>
                  <a href="/summary" onClick={go("/summary")}>Tải tài liệu mới <span aria-hidden="true">→</span></a>
                </div>
              ) : (
                <ol className="db-path-list">
                  {learningPath.map((step, index) => (
                    <li
                      key={step.summaryId ? `${step.summaryId}-${step.id}` : `${step.href}-${step.title}`}
                      className={step.completed ? "db-path-complete" : ""}
                    >
                      <span>{step.completed ? "✓" : index + 1}</span>
                      {step.summaryId ? (
                        <div className="db-path-step">
                          <strong>{step.title}</strong>
                          {!step.completed && <small>{cleanStepDetail(step.detail)}</small>}
                          <label className="db-path-check">
                            <input
                              type="checkbox"
                              checked={Boolean(step.completed)}
                              disabled={pathSavingId === `${step.summaryId}:${step.id}`}
                              onChange={() => toggleLearningStep(step)}
                              aria-label={`${step.completed ? "Bỏ đánh dấu" : "Đánh dấu"} ${step.title} là đã ôn`}
                            />
                            <span>{pathSavingId === `${step.summaryId}:${step.id}` ? "Đang lưu…" : "Đã ôn"}</span>
                          </label>
                        </div>
                      ) : (
                        <a href={step.href} onClick={go(step.href)}>
                          <strong>{step.title}</strong>
                          <small>{cleanStepDetail(step.detail)}</small>
                        </a>
                      )}
                    </li>
                  ))}
                </ol>
              )}
              {pathError && <p className="db-path-error" role="alert">{pathError}</p>}
            </div>
          </article>

          <article className="db-feature db-friends-feature">
            <span className="db-feature-icon">👥</span>
            <div className="db-feature-content">
              <p className="db-feature-kicker">HỌC CÙNG BẠN BÈ</p>
              {incomingChallenge ? (
                <>
                  <h2>Bạn được rủ học cùng!</h2>
                  <p>
                    Chủ đề: <strong>{incomingChallenge.topic}</strong> · {incomingChallenge.minutes} phút
                  </p>
                  {challengeSeconds > 0 ? (
                    <p className="db-challenge-timer" role="timer">
                      Còn {Math.floor(challengeSeconds / 60)}:
                      {String(challengeSeconds % 60).padStart(2, "0")}
                    </p>
                  ) : (
                    <button
                      type="button"
                      className="db-feature-button"
                      onClick={() => setChallengeSeconds(incomingChallenge.minutes * 60)}
                    >
                      Bắt đầu thử thách
                    </button>
                  )}
                  <small className="db-feature-sub">
                    Đây là mục tiêu học cá nhân được chia sẻ qua liên kết, chưa đồng bộ tiến độ trực tiếp.
                  </small>
                </>
              ) : (
                <>
                  <h2>Học cùng bạn bè · tối đa 2 người</h2>
                  <p>Tạo phòng riêng, bật camera khi sẵn sàng và dùng Pomodoro đồng bộ. Muốn học nhóm đông hơn? Hãy gửi góp ý cho nhóm phát triển.</p>
                  <label className="db-challenge-label">
                    Chủ đề học
                    <input
                      value={challengeTopic}
                      maxLength={80}
                      onChange={(event) => setChallengeTopic(event.target.value)}
                      placeholder="Ví dụ: Sinh học tế bào"
                    />
                  </label>
                  <div className="db-duration-presets" aria-label="Chọn thời lượng Pomodoro">
                    {[
                      ["25/5", "25/5 Pomodoro"],
                      ["50/10", "50/10"],
                      ["custom", "Tùy chỉnh"],
                    ].map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={durationPreset === value}
                        onClick={() => {
                          setDurationPreset(value);
                          if (value === "25/5") {
                            setFocusMinutes("25");
                            setBreakMinutes("5");
                          } else if (value === "50/10") {
                            setFocusMinutes("50");
                            setBreakMinutes("10");
                          }
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {durationPreset === "custom" && (
                    <div className="db-room-durations">
                      <label>
                        Học (phút)
                        <input
                          type="number"
                          min="5"
                          max="90"
                          value={focusMinutes}
                          onChange={(event) => setFocusMinutes(event.target.value)}
                        />
                      </label>
                      <label>
                        Nghỉ (phút)
                        <input
                          type="number"
                          min="1"
                          max="30"
                          value={breakMinutes}
                          onChange={(event) => setBreakMinutes(event.target.value)}
                        />
                      </label>
                    </div>
                  )}
                  <button
                    type="button"
                    className="db-feature-button"
                    onClick={createLiveRoom}
                    disabled={roomCreating || !onCreateStudyRoom}
                  >
                    {roomCreating ? "Đang tạo phòng…" : "Tạo phòng học trực tiếp"}
                  </button>
                  {roomError && <p className="db-share-notice" role="alert">{roomError}</p>}
                  {challengeLink && (
                    <>
                      <div className="db-challenge-link">
                        <input
                          aria-label="Liên kết phòng học trực tiếp"
                          readOnly
                          value={challengeLink}
                          onFocus={(event) => event.target.select()}
                        />
                        <button type="button" onClick={copyStudyChallenge}>Sao chép</button>
                      </div>
                      <small className="db-feature-sub">Rủ 1 bạn học chung, cả hai cùng giữ streak.</small>
                    </>
                  )}
                  {shareNotice && <p className="db-share-notice" role="status">{shareNotice}</p>}
                  {createdRoomId && (
                    <button type="button" className="db-feature-button" onClick={openCreatedRoom}>
                      Vào phòng học
                    </button>
                  )}
                </>
              )}
            </div>
          </article>
        </section>

        {/* Hoạt động gần đây */}
        <section className="db-panel">
          <h2>Hoạt động gần đây</h2>
          {activities.length ? (
            activityGroups.map((group) => (
              <section className="db-activity-group" key={group.key}>
                <h3>{group.label}</h3>
                <ul className="db-activity">
                  {group.items.map((activity) => {
                    const href = { chat: "/chat", document: "/summary", cards: "/flashcards", quiz: "/quiz" }[activity.icon] || "/dashboard";
                    return (
                      <li key={activity.key}>
                        <a href={href} onClick={go(href)}>
                          <span className="db-act-icon"><DashboardIcon name={activity.icon} /></span>
                          <span className="db-act-text">{activity.text}</span>
                          <span className="db-act-time">
                            {activity.date
                              ? new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit" }).format(activity.date)
                              : "Vừa xong"}
                          </span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))
          ) : (
            <p className="db-empty">
              {loading ? "Đang tải hoạt động…" : unavailable ? "Không thể tải hoạt động lúc này." : "Chưa có hoạt động. Bắt đầu học để xem tiến độ tại đây."}
            </p>
          )}
        </section>
      </main>
    </div>
  );
}

// CSS cho các thẻ thống kê, biểu đồ tuần, mục tiêu và bố cục responsive.
const CSS = `
.db {
  position: relative;
  overflow: hidden;
  min-height: 100vh;
  background:
    radial-gradient(ellipse at 50% -10%, #2a2f6b 0%, transparent 55%),
    radial-gradient(ellipse at 95% 90%, #3b1d5e 0%, transparent 45%),
    #0a0d1a;
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  color: #fff;
  box-sizing: border-box;
}
.db *, .db *::before, .db *::after { box-sizing: border-box; }
.db::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    radial-gradient(1.5px 1.5px at 20px 30px, #fff, transparent),
    radial-gradient(1px 1px at 90px 120px, #c7d2fe, transparent),
    radial-gradient(1.5px 1.5px at 160px 60px, #fff, transparent),
    radial-gradient(1px 1px at 230px 180px, #fff, transparent);
  background-size: 260px 230px;
  opacity: 0.55;
  animation: db-twinkle 4s ease-in-out infinite alternate;
}
@keyframes db-twinkle { from { opacity: 0.2; } to { opacity: 0.7; } }

/* Thanh trên */
.db-top {
  position: relative;
  z-index: 2;
  max-width: 1100px;
  margin: 0 auto;
  padding: 20px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.db-logo { font-size: 22px; font-weight: 600; }
.db-logo span { color: #818cf8; font-weight: 800; }
.db-library-link {
  display: inline-flex; align-items: center; gap: 8px;
  padding: 9px 13px;
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 11px;
  color: #dbe1ff; text-decoration: none; font-size: 13.5px; font-weight: 600;
  background: rgba(255,255,255,0.05);
  transition: background 0.15s, border-color 0.15s;
}
.db-library-link svg { width: 18px; height: 18px; color: #c4b5fd; }
.db-library-link:hover { border-color: rgba(165,180,252,0.45); background: rgba(129,140,248,0.14); }
.db-user { display: flex; align-items: center; gap: 10px; }
.db-avatar {
  width: 36px; height: 36px; border-radius: 50%;
  display: grid; place-items: center;
  background: linear-gradient(135deg, #6366f1, #ec4899);
  font-size: 13px; font-weight: 700;
}
.db-user-name { font-size: 14.5px; color: #c7d2fe; }
.db-logout {
  margin-left: 6px;
  padding: 8px 14px;
  border: 1px solid rgba(255,255,255,0.18);
  border-radius: 999px;
  background: rgba(255,255,255,0.06);
  color: #e0e7ff;
  font: inherit; font-size: 13.5px;
  cursor: pointer;
}
.db-logout:hover { background: rgba(255,255,255,0.14); }

.db-main {
  position: relative;
  z-index: 1;
  max-width: 1100px;
  margin: 0 auto;
  padding: 8px 16px 64px;
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.db-onboarding {
  display: grid;
  grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
  align-items: center;
  gap: 24px;
  padding: 22px 24px;
  border: 1px solid rgba(165, 180, 252, 0.2);
  border-radius: 17px;
  background: linear-gradient(115deg, rgba(113, 102, 233, 0.14), rgba(255, 255, 255, 0.035));
}
.db-onboarding h2 { margin: 7px 0 5px; font-size: 19px; }
.db-onboarding p:not(.db-feature-kicker) { margin: 0; color: #aab3d6; font-size: 13px; }
.db-onboarding ol { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin: 0; padding: 0; list-style: none; }
.db-onboarding li { min-width: 0; display: flex; align-items: flex-start; gap: 9px; }
.db-onboarding li > span { flex: 0 0 24px; height: 24px; display: grid; place-items: center; border-radius: 50%; color: #d7ceff; background: rgba(165, 148, 255, 0.16); font-size: 11px; font-weight: 700; }
.db-onboarding li a { color: #e9e9ff; text-decoration: none; font-size: 12px; font-weight: 650; line-height: 1.5; }
.db-onboarding li a:hover { color: #c4b5fd; text-decoration: underline; }

/* Lời chào */
.db-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 28px 30px;
  border-radius: 22px;
  border: 1px solid rgba(255,255,255,0.12);
  background:
    linear-gradient(135deg, rgba(99,102,241,0.35), rgba(236,72,153,0.2)),
    rgba(255,255,255,0.04);
}
.db-hello { margin: 0 0 6px; color: #c7d2fe; font-size: 15px; }
.db-hero h1 {
  margin: 0;
  font-size: clamp(24px, 4.5vw, 38px);
  line-height: 1.2;
  font-weight: 800;
}
.db-hero h1 span {
  background: linear-gradient(90deg, #a5b4fc, #f9a8d4);
  -webkit-background-clip: text; background-clip: text; color: transparent;
}
.db-hero-sub { margin: 10px 0 0; color: #aab3d6; font-size: 15px; }
.db-streak {
  flex-shrink: 0;
  display: flex; flex-direction: column; align-items: center;
  padding: 14px 22px;
  border-radius: 18px;
  background: rgba(10,13,26,0.45);
  border: 1px solid rgba(255,255,255,0.12);
}
.db-fire { width: 28px; height: 28px; color: #fb923c; animation: db-flicker 1.6s ease-in-out infinite; }
.db-hello-icon { width: 17px; height: 17px; vertical-align: -3px; color: #a5b4fc; }
.db-inline-icon { width: 16px; height: 16px; vertical-align: -3px; color: #f9a8d4; }
@keyframes db-flicker { 50% { transform: scale(1.12) rotate(-4deg); } }
.db-streak strong { font-size: 30px; line-height: 1.1; }
.db-streak small { color: #aab3d6; font-size: 12.5px; }

/* Thống kê */
.db-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
.db-stat, .db-panel, .db-short {
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 18px;
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
}
.db-stat { padding: 20px; }
.db-stat-icon {
  display: grid; place-items: center;
  width: 40px; height: 40px; border-radius: 12px;
  background: rgba(129,140,248,0.18);
  color: #a5b4fc;
  font-size: 20px;
}
.db-stat-value { margin-top: 14px; font-size: 30px; font-weight: 800; letter-spacing: -0.02em; }
.db-stat-label { margin-top: 2px; color: #c7d2fe; font-size: 14px; }
.db-stat-note { margin-top: 8px; color: #8590b8; font-size: 12.5px; }
.db-error, .db-empty { padding: 14px 16px; border-radius: 12px; color: #c7d2fe; background: rgba(129,140,248,0.12); }
.db-error { color: #fecaca; background: rgba(248,113,113,0.14); }

/* Biểu đồ + mục tiêu */
.db-row { display: grid; grid-template-columns: 2fr 1fr; gap: 16px; }
.db-panel { padding: 22px; }
.db-panel h2, .db-title { margin: 0 0 16px; font-size: 17px; font-weight: 700; }
.db-title { margin-bottom: 14px; }

.db-bars { display: grid; grid-template-columns: repeat(7, 1fr); gap: 10px; height: 200px; }
.db-bar-col { display: flex; flex-direction: column; align-items: center; gap: 6px; min-width: 0; }
.db-bar-val { color: #8590b8; font-size: 12px; }
.db-bar-track {
  flex: 1; width: 100%; max-width: 44px;
  display: flex; align-items: flex-end;
  border-radius: 10px;
  background: rgba(255,255,255,0.05);
  overflow: hidden;
}
.db-bar {
  width: 100%; min-height: 4px;
  border-radius: 10px;
  background: linear-gradient(180deg, #818cf8, #6366f1);
  transition: height 0.4s ease;
}
.db-bar.is-empty { min-height: 0; }
.db-bar.is-today { background: linear-gradient(180deg, #f472b6, #a855f7); }
.db-bar-day { color: #8590b8; font-size: 12.5px; }
.db-bar-day.is-today { color: #fff; font-weight: 700; }

.db-goal { display: flex; flex-direction: column; align-items: center; text-align: center; }
.db-goal-heading { align-self:stretch; display:flex; align-items:center; justify-content:space-between; gap:10px; }
.db-goal-heading h2 { align-self:auto; margin:0; }
.db-goal-heading button,.db-goal-form button {
  padding:7px 10px; border:1px solid rgba(255,255,255,.14); border-radius:9px;
  color:#dbe1ff; background:rgba(255,255,255,.06); font:inherit; font-size:11px; cursor:pointer;
}
.db-goal-heading button:hover,.db-goal-form button:hover { background:rgba(129,140,248,.2); }
.db-ring { position: relative; width: 150px; height: 150px; }
.db-ring-text {
  position: absolute; inset: 0;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
}
.db-ring-text strong { font-size: 32px; }
.db-ring-text small { color: #aab3d6; font-size: 12.5px; }
.db-goal-note { margin: 14px 0 0; color: #aab3d6; font-size: 14px; line-height: 1.5; }
.db-goal-form { align-self:stretch; margin-top:15px; padding:13px; border:1px solid rgba(255,255,255,.1); border-radius:12px; background:rgba(8,12,30,.35); text-align:left; }
.db-goal-form label { display:grid; gap:7px; color:#c7d2fe; font-size:12px; }
.db-goal-form input { width:100%; padding:9px 10px; border:1px solid rgba(255,255,255,.15); border-radius:8px; color:#fff; background:rgba(255,255,255,.05); font:inherit; }
.db-goal-form input:focus { outline:2px solid rgba(129,140,248,.5); border-color:#818cf8; }
.db-goal-form>div { display:flex; gap:8px; margin-top:10px; }
.db-goal-form p { margin:9px 0 0; color:#fecaca; font-size:12px; line-height:1.45; }

/* Lối tắt */
.db-feature-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px; }
.db-feature {
  display:flex; align-items:flex-start; gap:15px; min-width:0; padding:22px;
  border:1px solid rgba(255,255,255,.1); border-radius:18px;
  background:linear-gradient(145deg,rgba(129,140,248,.12),rgba(255,255,255,.035));
}
.db-feature-icon {
  flex:0 0 42px; width:42px; height:42px; display:grid; place-items:center;
  border-radius:13px; background:rgba(129,140,248,.16); font-size:21px;
}
.db-feature-content { flex:1; min-width:0; }
.db-feature-kicker { margin:0 0 7px; color:#a5b4fc; font-size:10px; font-weight:750; letter-spacing:.12em; }
.db-feature h2 { margin:0; font-size:17px; line-height:1.4; }
.db-feature p { margin:7px 0 12px; color:#aab3d6; font-size:13px; line-height:1.55; }
.db-feature a { color:#c7d2fe; font-size:13px; font-weight:700; text-decoration:none; }
.db-feature a:hover { color:#fff; }
.db-feature-sub { display:block; margin-top:10px; color:#8792b7; font-size:11px; line-height:1.5; }
.db-path-list { display:grid; gap:10px; margin:15px 0 0; padding:0; list-style:none; }
.db-path-list li { display:flex; align-items:flex-start; gap:10px; }
.db-path-list li>span { flex:0 0 22px; width:22px; height:22px; display:grid; place-items:center; border-radius:50%; color:#c7d2fe; background:rgba(129,140,248,.2); font-size:11px; font-weight:700; }
.db-path-list a { display:grid; gap:3px; }
.db-path-list strong { font-size:12px; }
.db-path-list small { color:#8792b7; font-size:11px; font-weight:400; line-height:1.4; }
.db-path-progress { margin:0 0 10px!important; color:#c4b5fd!important; font-size:12px!important; font-weight:700; }
.db-path-complete>span { color:#bbf7d0!important; background:rgba(52,211,153,.18)!important; }
.db-path-step { display:grid; flex:1; gap:5px; min-width:0; }
.db-path-step strong { font-size:12px; line-height:1.45; }
.db-path-step small { color:#8792b7; font-size:11px; font-weight:400; line-height:1.45; }
.db-path-step button { justify-self:start; margin-top:3px; padding:5px 8px; border:1px solid rgba(165,180,252,.2); border-radius:8px; color:#c7d2fe; background:rgba(129,140,248,.1); font:inherit; font-size:10px; font-weight:700; cursor:pointer; }
.db-path-step button:hover:not(:disabled) { background:rgba(129,140,248,.22); }
.db-path-step button:disabled { opacity:.55; cursor:wait; }
.db-path-error { color:#fecaca!important; font-size:11px!important; }
.db-challenge-label { display:grid; gap:6px; margin:12px 0; color:#c7d2fe; font-size:12px; font-weight:600; }
.db-challenge-label input,.db-challenge-link input {
  width:100%; min-width:0; padding:10px 11px; border:1px solid rgba(255,255,255,.13);
  border-radius:9px; outline:none; color:#fff; background:rgba(8,12,30,.4); font:inherit; font-size:12px;
}
.db-challenge-label input:focus,.db-challenge-link input:focus { border-color:#818cf8; }
.db-room-durations { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:9px; margin:-2px 0 12px; }
.db-room-durations label { display:grid; gap:5px; color:#c7d2fe; font-size:11px; font-weight:600; }
.db-room-durations input { width:100%; min-width:0; padding:9px 10px; border:1px solid rgba(255,255,255,.13); border-radius:9px; color:#fff; background:rgba(8,12,30,.4); font:inherit; }
.db-room-durations input:focus { outline:2px solid rgba(129,140,248,.4); border-color:#818cf8; }
.db-feature-button,.db-challenge-link button {
  padding:9px 12px; border:1px solid rgba(165,180,252,.35); border-radius:10px;
  color:#fff; background:rgba(129,140,248,.2); font:inherit; font-size:12px; font-weight:700; cursor:pointer;
}
.db-feature-button:hover,.db-challenge-link button:hover { background:rgba(129,140,248,.34); }
.db-feature-button:disabled { cursor:wait; opacity:.6; }
.db-challenge-link { display:flex; gap:7px; margin-top:10px; }
.db-challenge-timer { color:#f9a8d4!important; font-size:24px!important; font-weight:800; font-variant-numeric:tabular-nums; }
.db-share-notice { margin-bottom:0!important; color:#c7d2fe!important; }
.db-friends-feature { grid-column:1/-1; }
.db-shortcuts { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
.db-short {
  position: relative;
  display: flex; align-items: center; gap: 14px;
  padding: 18px;
  color: inherit; text-decoration: none;
  transition: transform 0.15s, border-color 0.15s, background 0.15s;
}
.db-short:hover {
  transform: translateY(-3px);
  border-color: var(--c);
  background: rgba(255,255,255,0.09);
}
.db-short-icon {
  flex-shrink: 0;
  display: grid; place-items: center;
  width: 46px; height: 46px; border-radius: 14px;
  background: color-mix(in srgb, var(--c) 28%, transparent);
  color: var(--c);
  font-size: 22px;
}
.db-short h3 { margin: 0; font-size: 15.5px; }
.db-short p { margin: 3px 0 0; color: #8f9ac0; font-size: 13px; }
.db-arrow { margin-left: auto; color: #8590b8; transition: transform 0.15s, color 0.15s; }
.db-short:hover .db-arrow { transform: translateX(3px); color: #fff; }

/* Hoạt động */
.db-activity { list-style: none; margin: 0; padding: 0; }
.db-activity li {
  display: flex; align-items: center; gap: 12px;
  padding: 12px 0;
  border-top: 1px solid rgba(255,255,255,0.07);
}
.db-activity li:first-child { border-top: 0; padding-top: 0; }
.db-act-icon {
  display: grid; place-items: center;
  width: 36px; height: 36px; border-radius: 10px;
  background: rgba(255,255,255,0.07);
  color: #a5b4fc;
  font-size: 17px;
}
.db-act-text { flex: 1; min-width: 0; font-size: 14.5px; }
.db-act-time { color: #8590b8; font-size: 12.5px; white-space: nowrap; }

/* Responsive */
@media (max-width: 960px) {
  .db-stats, .db-shortcuts { grid-template-columns: repeat(2, 1fr); }
  .db-onboarding { grid-template-columns: 1fr; }
  .db-row { grid-template-columns: 1fr; }
  .db-feature-grid { grid-template-columns:1fr; }
  .db-friends-feature { grid-column:auto; }
}
@media (max-width: 560px) {
  .db-user-name { display: none; }
  .db-library-link { gap: 0; padding: 9px; }
  .db-library-link span { display: none; }
  .db-hero { flex-direction: column; align-items: flex-start; padding: 22px; }
  .db-shortcuts { grid-template-columns: 1fr; }
  .db-onboarding { padding: 19px; }
  .db-onboarding ol { grid-template-columns: 1fr; gap: 13px; }
  .db-feature { padding:17px; }
  .db-stats { gap: 12px; }
  .db-stat { padding: 16px; }
  .db-stat-value { font-size: 24px; }
  .db-bars { gap: 6px; }
  .db-act-time { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .db::before, .db-fire { animation: none; }
  .db-bar { transition: none; }
}

.db {
  --db-panel: #11162a;
  --db-muted: #a1a8c0;
  --db-border: rgba(255, 255, 255, 0.09);
  min-height: 100vh;
  background:
    radial-gradient(ellipse at 50% 0, rgba(55, 59, 130, 0.3), transparent 38rem),
    radial-gradient(ellipse at 95% 85%, rgba(128, 61, 138, 0.12), transparent 34rem),
    #0a0d1a;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
}

.db-top {
  position: sticky;
  top: 0;
  z-index: 10;
  max-width: none;
  padding: 0;
  border-bottom: 1px solid var(--db-border);
  background: rgba(10, 13, 26, 0.88);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
}

.db-top-inner {
  width: min(1180px, calc(100% - 48px));
  min-height: 72px;
  display: flex;
  align-items: center;
  gap: 20px;
  margin: 0 auto;
}

.db-logo {
  flex: 0 0 auto;
  color: #f7f7ff;
  text-decoration: none;
  font-size: 23px;
  font-weight: 800;
  letter-spacing: -0.06em;
}

.db-logo span {
  color: #a5b4fc;
}

.db-library-link {
  margin-left: auto;
  padding: 9px 14px;
  border-color: rgba(255, 255, 255, 0.16);
  border-radius: 12px;
  color: #e4e6f4;
  background: rgba(255, 255, 255, 0.045);
  font-size: 13px;
  transition: border-color 0.2s ease, background 0.2s ease, transform 0.2s ease;
}

.db-top-links {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-left: auto;
}

.db-top-links .db-library-link {
  margin-left: 0;
}

.db-library-link:hover {
  transform: translateY(-1px);
  border-color: rgba(165, 180, 252, 0.4);
  background: rgba(255, 255, 255, 0.09);
}

.db-user {
  gap: 9px;
}

.db-avatar {
  width: 38px;
  height: 38px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow: 0 0 0 3px rgba(165, 180, 252, 0.08);
}

.db-user-name {
  max-width: 180px;
  overflow: hidden;
  color: #c8cce0;
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.db-logout {
  min-height: 40px;
  border-radius: 12px;
  color: #e4e6f4;
  background: rgba(255, 255, 255, 0.045);
  font-size: 12px;
  transition: background 0.2s ease, border-color 0.2s ease;
}

.db-logout:hover {
  border-color: rgba(165, 180, 252, 0.4);
  background: rgba(255, 255, 255, 0.1);
}

.db-main {
  width: min(1120px, calc(100% - 48px));
  padding: 34px 0 80px;
  gap: 26px;
}

.db-hero {
  position: relative;
  overflow: hidden;
  min-height: 215px;
  padding: clamp(24px, 4vw, 42px);
  border: 1px solid rgba(185, 164, 255, 0.18);
  border-radius: 24px;
  background:
    radial-gradient(ellipse at 95% 10%, rgba(206, 100, 203, 0.18), transparent 42%),
    radial-gradient(ellipse at 5% 110%, rgba(103, 99, 231, 0.22), transparent 50%),
    linear-gradient(135deg, rgba(29, 34, 69, 0.96), rgba(17, 20, 39, 0.96));
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.16);
}

.db-hello {
  color: #c5bafa;
  font-size: 13px;
  font-weight: 650;
}

.db-hero h1 {
  max-width: 700px;
  font-size: clamp(29px, 4.2vw, 43px);
  letter-spacing: -0.05em;
}

.db-hero-sub {
  color: #aeb4ca;
  font-size: 14px;
}

.db-streak {
  min-width: 108px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 16px;
  background: rgba(10, 13, 26, 0.34);
}

.db-stats {
  gap: 14px;
}

.db-stat,
.db-panel,
.db-short,
.db-feature,
.db-onboarding {
  border: 1px solid var(--db-border);
  border-radius: 17px;
  background: linear-gradient(155deg, rgba(255, 255, 255, 0.055), rgba(255, 255, 255, 0.018));
  box-shadow: 0 14px 40px rgba(0, 0, 0, 0.12);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

.db-stat {
  min-width: 0;
  padding: 20px;
  transition: transform 0.2s ease, border-color 0.2s ease;
}

.db-stat:hover {
  transform: translateY(-2px);
  border-color: rgba(165, 180, 252, 0.24);
}

.db-stat-icon {
  border-radius: 13px;
  color: #c5bafa;
  background: rgba(139, 124, 245, 0.15);
}

.db-stat-value {
  font-size: 29px;
  letter-spacing: -0.045em;
}

.db-stat-label {
  color: #e2e3f0;
  font-size: 13px;
}

.db-stat-note {
  color: #939bb5;
  line-height: 1.5;
}

.db-stat-note a {
  color: #c5bafa;
  font-weight: 650;
  text-decoration: none;
}

.db-stat-note a:hover {
  text-decoration: underline;
}

.db-onboarding {
  padding: 26px;
  border-color: rgba(185, 164, 255, 0.17);
  background:
    radial-gradient(ellipse at 10% 100%, rgba(103, 99, 231, 0.12), transparent 55%),
    linear-gradient(145deg, rgba(255, 255, 255, 0.055), rgba(255, 255, 255, 0.018));
}

.db-onboarding h2,
.db-title,
.db-panel h2 {
  color: #f0effa;
  letter-spacing: -0.025em;
}

.db-onboarding p:not(.db-feature-kicker) {
  color: var(--db-muted);
  line-height: 1.65;
}

.db-onboarding li > span {
  color: #e4deff;
  background: rgba(165, 148, 255, 0.2);
}

.db-onboarding li a {
  color: #ecebfa;
}

.db-title {
  margin-bottom: 15px;
  font-size: 19px;
}

.db-shortcuts {
  gap: 14px;
}

.db-short {
  min-width: 0;
  padding: 17px;
  border-radius: 16px;
  transition: transform 0.2s ease, border-color 0.2s ease, background 0.2s ease;
}

.db-short:hover {
  transform: translateY(-3px);
  border-color: rgba(165, 180, 252, 0.32);
  background: rgba(255, 255, 255, 0.075);
}

.db-short-icon {
  width: 44px;
  height: 44px;
  border-radius: 13px;
  background: color-mix(in srgb, var(--c) 20%, transparent);
}

.db-short h3 {
  color: #f0effa;
  font-size: 14px;
  letter-spacing: -0.015em;
}

.db-short p {
  color: #9da5bd;
  font-size: 12px;
  line-height: 1.5;
}

.db-arrow {
  color: #a5adca;
}

.db-panel {
  padding: 24px;
}

.db-panel h2,
.db-goal-heading h2 {
  font-size: 16px;
}

.db-bars {
  height: 205px;
}

.db-bar-track {
  border: 1px solid rgba(255, 255, 255, 0.035);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.045);
}

.db-bar {
  background: linear-gradient(180deg, #a99bff, #6863df);
}

.db-bar.is-today {
  background: linear-gradient(180deg, #e6a4e7, #9862dc);
}

.db-bar-val,
.db-bar-day {
  color: #939bb5;
  font-size: 11px;
}

.db-bar-day.is-today {
  color: #e7e5fb;
}

.db-goal-heading button,
.db-goal-form button {
  min-height: 34px;
  padding-inline: 12px;
  border-radius: 10px;
  border-color: rgba(255, 255, 255, 0.15);
  background: rgba(255, 255, 255, 0.05);
}

.db-feature-grid {
  gap: 14px;
}

.db-feature {
  padding: 23px;
  background:
    radial-gradient(ellipse at 100% 0, rgba(128, 105, 235, 0.1), transparent 55%),
    linear-gradient(155deg, rgba(255, 255, 255, 0.045), rgba(255, 255, 255, 0.015));
  transition: border-color 0.2s ease, transform 0.2s ease;
}

.db-feature:hover {
  transform: translateY(-2px);
  border-color: rgba(165, 180, 252, 0.22);
}

.db-feature-icon {
  border: 1px solid rgba(255, 255, 255, 0.07);
  background: rgba(139, 124, 245, 0.14);
}

.db-feature h2 {
  color: #f1effb;
  font-size: 16px;
  letter-spacing: -0.02em;
}

.db-feature p {
  color: #a1a8c0;
}

.db-feature a,
.db-text-link {
  color: #c7bdff;
}

.db-challenge-label,
.db-room-durations label {
  color: #d3d5e8;
}

.db-challenge-label input,
.db-challenge-link input,
.db-room-durations input {
  border-color: rgba(255, 255, 255, 0.12);
  border-radius: 10px;
  background: rgba(8, 12, 30, 0.38);
}

.db-feature-button,
.db-challenge-link button {
  min-height: 40px;
  border-color: rgba(165, 180, 252, 0.3);
  border-radius: 11px;
  background: linear-gradient(120deg, rgba(100, 104, 243, 0.55), rgba(155, 92, 246, 0.48));
  transition: transform 0.2s ease, filter 0.2s ease;
}

.db-feature-button:hover:not(:disabled),
.db-challenge-link button:hover {
  transform: translateY(-1px);
  filter: brightness(1.12);
}

.db-activity li {
  border-color: rgba(255, 255, 255, 0.075);
}

.db-act-icon {
  border: 1px solid rgba(255, 255, 255, 0.06);
  background: rgba(139, 124, 245, 0.11);
}

.db-error,
.db-empty {
  border: 1px solid rgba(165, 180, 252, 0.13);
  border-radius: 13px;
}

.db :focus-visible {
  outline: 3px solid #c4b5fd;
  outline-offset: 3px;
}

.db-today {
  padding: 22px;
  border: 1px solid rgba(165, 180, 252, 0.18);
  border-radius: 18px;
  background:
    radial-gradient(ellipse at 90% 0, rgba(168, 85, 247, 0.1), transparent 50%),
    rgba(255, 255, 255, 0.035);
}

.db-knowledge {
  padding: 22px;
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.035);
}

.db-knowledge-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}

.db-knowledge-heading h2 {
  margin: 0;
  color: #f0effa;
  font-size: 18px;
}

.db-knowledge-heading p:not(.db-feature-kicker) {
  margin: 5px 0 0;
  color: var(--db-muted);
  font-size: 13px;
}

.db-knowledge-heading > a {
  flex: 0 0 auto;
  padding: 9px 12px;
  border: 1px solid rgba(165, 180, 252, 0.2);
  border-radius: 9px;
  color: #e4dfff;
  background: rgba(129, 140, 248, 0.1);
  font-size: 12px;
  font-weight: 700;
  text-decoration: none;
}

.db-concept-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.db-concept {
  min-width: 0;
  padding: 12px;
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 11px;
  background: rgba(10, 13, 30, 0.42);
}

.db-concept-title {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  color: #e7e9f8;
  font-size: 12px;
}

.db-concept-title strong {
  overflow-wrap: anywhere;
}

.db-concept-title span {
  flex: 0 0 auto;
  color: #cbd5e1;
  font-variant-numeric: tabular-nums;
}

.db-concept progress {
  display: block;
  width: 100%;
  height: 6px;
  margin: 10px 0 7px;
  overflow: hidden;
  border: 0;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.1);
  accent-color: #fbbf24;
}

.db-concept.needs-work progress {
  accent-color: #fb7185;
}

.db-concept.strong progress {
  accent-color: #34d399;
}

.db-concept small {
  color: var(--db-muted);
  font-size: 10px;
}

.db-concept-prerequisite-warning {
  margin: 8px 0 0;
  color: #fcd98a;
  font-size: 10px;
  line-height: 1.45;
}

.db-concept-prerequisites {
  margin-top: 9px;
  color: #c4b5fd;
  font-size: 10px;
}

.db-concept-prerequisites summary {
  cursor: pointer;
}

.db-concept-prerequisites label {
  display: grid;
  gap: 5px;
  margin-top: 7px;
  color: #cbd2e9;
}

.db-concept-prerequisites select {
  width: 100%;
  min-height: 58px;
  padding: 5px;
  border: 1px solid rgba(255, 255, 255, 0.13);
  border-radius: 7px;
  color: #e7e9f8;
  background: #101428;
  font: inherit;
}

.db-preferences {
  padding: 22px;
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.035);
}

.db-preferences-heading h2 {
  margin: 0;
  color: #f0effa;
  font-size: 18px;
}

.db-preferences-heading p:not(.db-feature-kicker) {
  margin: 5px 0 0;
  color: var(--db-muted);
  font-size: 13px;
  line-height: 1.5;
}

.db-preferences-fields {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-top: 16px;
}

.db-preferences-fields > label:not(.db-reminder-toggle) {
  display: grid;
  align-content: start;
  gap: 6px;
  color: #d3d5e8;
  font-size: 12px;
  font-weight: 650;
}

.db-preferences-fields select,
.db-preferences-fields input[type="time"] {
  width: 100%;
  min-height: 40px;
  padding: 8px 10px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 9px;
  color: #fff;
  background: rgba(8, 12, 30, 0.6);
  font: inherit;
}

.db-preferences-fields small {
  color: var(--db-muted);
  font-size: 10px;
  font-weight: 400;
}

.db-reminder-toggle {
  display: flex;
  align-items: center;
  align-self: end;
  gap: 8px;
  min-height: 40px;
  color: #d3d5e8;
  font-size: 12px;
}

.db-reminder-toggle input {
  accent-color: #9b8cff;
}

.db-preferences-note {
  margin: 12px 0;
  color: var(--db-muted);
  font-size: 11px;
  line-height: 1.5;
}

.db-preferences-error {
  margin: 0 0 10px;
  color: #fecaca;
  font-size: 12px;
}

.db-preferences > button {
  min-height: 39px;
  padding: 8px 13px;
  border: 1px solid rgba(165, 180, 252, 0.25);
  border-radius: 10px;
  color: #fff;
  background: linear-gradient(120deg, rgba(100, 104, 243, 0.55), rgba(155, 92, 246, 0.48));
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.db-preferences > button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.db-knowledge-empty {
  margin: 0;
  padding: 12px;
  border-radius: 10px;
  color: #b7bfdc;
  background: rgba(10, 13, 30, 0.35);
  font-size: 12px;
  line-height: 1.55;
}

.db-today-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 15px;
}

.db-today-heading h2 {
  margin: 0;
  color: #f0effa;
  font-size: 19px;
}

.db-today-heading p:not(.db-feature-kicker) {
  margin: 6px 0 0;
  color: var(--db-muted);
  font-size: 13px;
}

.db-today-time {
  flex-shrink: 0;
  padding: 8px 11px;
  border: 1px solid rgba(165, 180, 252, 0.16);
  border-radius: 999px;
  color: #d7d1ff;
  background: rgba(129, 140, 248, 0.1);
  font-size: 12px;
}

.db-today-list {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.db-today-list li {
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr);
  align-content: start;
  gap: 10px;
  min-width: 0;
  padding: 14px;
  border: 1px solid rgba(255, 255, 255, 0.075);
  border-radius: 13px;
  background: rgba(8, 12, 30, 0.34);
}

.db-today-number {
  display: grid;
  place-items: center;
  width: 27px;
  height: 27px;
  border-radius: 9px;
  color: #d9d4ff;
  background: rgba(129, 140, 248, 0.16);
  font-size: 12px;
  font-weight: 750;
}

.db-today-task {
  min-width: 0;
}

.db-today-task h3 {
  margin: 1px 0 5px;
  color: #f0effa;
  font-size: 14px;
  line-height: 1.4;
}

.db-today-task p {
  margin: 0 0 7px;
  color: #a1a8c0;
  font-size: 12px;
  line-height: 1.5;
}

.db-today-task small {
  color: #c4b5fd;
  font-size: 11px;
}

.db-today-actions {
  display: flex;
  grid-column: 2;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.db-today-actions a {
  margin-right: auto;
  color: #d6ceff;
  font-size: 12px;
  font-weight: 700;
  text-decoration: none;
}

.db-today-actions button {
  min-width: 30px;
  min-height: 29px;
  padding: 4px 7px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  color: #c7cde3;
  background: rgba(255, 255, 255, 0.045);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}

.db-today-actions button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.db-today-empty {
  margin: 0;
  padding: 15px;
  border: 1px dashed rgba(165, 180, 252, 0.2);
  border-radius: 12px;
  color: var(--db-muted);
  font-size: 13px;
}

.db-exam {
  padding: 22px;
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.035);
}

.db-exam-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}

.db-exam-heading h2 {
  margin: 0;
  color: #f0effa;
  font-size: 18px;
}

.db-exam-heading p:not(.db-feature-kicker) {
  margin: 5px 0 0;
  color: var(--db-muted);
  font-size: 13px;
}

.db-exam-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.db-exam-form > label {
  display: grid;
  gap: 6px;
  color: #d3d5e8;
  font-size: 12px;
  font-weight: 650;
}

.db-exam-form input[type="date"],
.db-exam-form input[type="number"] {
  width: 100%;
  min-height: 40px;
  padding: 8px 10px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 9px;
  color: #fff;
  background: rgba(8, 12, 30, 0.6);
  font: inherit;
}

.db-exam-form fieldset {
  display: grid;
  grid-column: 1 / -1;
  gap: 8px;
  margin: 0;
  padding: 12px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 11px;
}

.db-exam-form legend {
  padding: 0 5px;
  color: #c4b5fd;
  font-size: 12px;
  font-weight: 700;
}

.db-exam-form fieldset label {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  color: #d4d8ec;
  font-size: 12px;
  line-height: 1.5;
}

.db-exam-form fieldset input {
  flex: 0 0 auto;
  margin-top: 3px;
  accent-color: #9b8cff;
}

.db-exam-form fieldset p {
  margin: 0;
  color: var(--db-muted);
  font-size: 12px;
}

.db-exam-form > button {
  justify-self: start;
  min-height: 39px;
  padding: 8px 13px;
  border: 1px solid rgba(165, 180, 252, 0.25);
  border-radius: 10px;
  color: #fff;
  background: linear-gradient(120deg, rgba(100, 104, 243, 0.55), rgba(155, 92, 246, 0.48));
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.db-exam-form > button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.db-exam-form > p[role="alert"],
.db-exam-schedule > p[role="alert"] {
  margin: 0;
  color: #fecaca;
  font-size: 12px;
}

.db-exam-schedule {
  display: grid;
  gap: 8px;
  margin-top: 16px;
}

.db-exam-schedule > p {
  margin: 0;
  color: #cbd2e9;
  font-size: 12px;
}

.db-exam-schedule .db-exam-warning {
  padding: 10px 12px;
  border-left: 3px solid #fbbf24;
  border-radius: 0 8px 8px 0;
  color: #fde68a;
  background: rgba(251, 191, 36, 0.08);
  line-height: 1.5;
}

.db-exam-day {
  display: grid;
  grid-template-columns: 90px minmax(0, 1fr);
  gap: 10px;
  padding: 9px 0;
  border-top: 1px solid rgba(255, 255, 255, 0.07);
}

.db-exam-day > strong {
  color: #c4b5fd;
  font-size: 12px;
}

.db-exam-day > div {
  display: grid;
  gap: 6px;
}

.db-exam-day label {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  color: #d5daf0;
  font-size: 12px;
  line-height: 1.5;
}

.db-exam-day input {
  flex: 0 0 auto;
  margin-top: 3px;
  accent-color: #9b8cff;
}

.db-exam-day small {
  color: var(--db-muted);
}

.db-exam-day p {
  margin: 0;
  color: #a7f3d0;
  font-size: 12px;
}

@media (max-width: 960px) {
  .db-main {
    width: min(100% - 40px, 760px);
    padding-top: 28px;
  }
}

@media (max-width: 560px) {
  .db-top-inner {
    width: calc(100% - 32px);
    min-height: 66px;
    gap: 10px;
  }

  .db-logo {
    font-size: 21px;
  }

  .db-library-link {
    margin-left: auto;
  }

  .db-top-links .db-library-link {
    margin-left: 0;
  }

  .db-user {
    gap: 7px;
  }

  .db-logout {
    margin-left: 0;
    padding: 7px 10px;
    font-size: 11px;
  }

  .db-main {
    width: calc(100% - 32px);
    padding-top: 20px;
    gap: 21px;
  }

  .db-today {
    padding: 17px;
  }

  .db-knowledge {
    padding: 17px;
  }

  .db-preferences {
    padding: 17px;
  }

  .db-preferences-fields {
    grid-template-columns: 1fr;
  }

  .db-knowledge-heading {
    flex-direction: column;
  }

  .db-concept-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .db-today-list {
    grid-template-columns: 1fr;
  }

  .db-exam {
    padding: 17px;
  }

  .db-exam-day {
    grid-template-columns: 75px minmax(0, 1fr);
  }

  .db-exam-form {
    grid-template-columns: 1fr;
  }

  .db-exam-form fieldset {
    grid-column: auto;
  }

  .db-hero {
    min-height: 0;
    gap: 16px;
    padding: 23px 20px;
    border-radius: 20px;
  }

  .db-hero h1 {
    font-size: clamp(26px, 8vw, 35px);
  }

  .db-hero-sub {
    max-width: 34ch;
    font-size: 13px;
    line-height: 1.65;
  }

  .db-streak {
    min-width: 0;
    flex-direction: row;
    align-self: stretch;
    justify-content: flex-start;
    gap: 9px;
    padding: 10px 12px;
  }

  .db-fire {
    width: 22px;
    height: 22px;
  }

  .db-streak strong {
    font-size: 19px;
  }

  .db-streak small {
    margin-left: auto;
    font-size: 11px;
  }

  .db-stat {
    padding: 15px;
    border-radius: 15px;
  }

  .db-stat-icon {
    width: 36px;
    height: 36px;
  }

  .db-stat-label {
    font-size: 12px;
    line-height: 1.4;
  }

  .db-stat-note {
    font-size: 11px;
  }

  .db-onboarding {
    padding: 20px;
  }

  .db-short {
    min-height: 78px;
    padding: 14px;
  }

  .db-panel {
    padding: 18px;
    border-radius: 16px;
  }

  .db-feature {
    padding: 18px;
    border-radius: 16px;
  }
}

.db-hero-actions {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 12px;
}

.db-hero-action {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 15px;
  border: 1px solid rgba(198, 185, 255, 0.28);
  border-radius: 12px;
  color: #fff;
  background: linear-gradient(120deg, rgba(100, 104, 243, 0.55), rgba(155, 92, 246, 0.48));
  font-size: 13px;
  font-weight: 750;
  line-height: 1.4;
  text-decoration: none;
}

.db-hero-action span:first-child {
  color: #ddd6fe;
  font-size: 11px;
  font-weight: 550;
}

.db-hero-action > span:last-child {
  font-size: 18px;
}

.db-hero-action:hover {
  filter: brightness(1.13);
}

.db-stat-link {
  display: block;
  color: inherit;
  text-decoration: none;
}

.db-stat-link:hover .db-stat-label {
  color: #fff;
}

.db-chart-note {
  margin: 10px 0 0;
  color: #939bb5;
  font-size: 11px;
}

.db-bar-col {
  position: relative;
  cursor: help;
}

.db-bar-col::after {
  position: absolute;
  z-index: 4;
  bottom: calc(100% - 24px);
  left: 50%;
  display: none;
  width: max-content;
  max-width: 240px;
  padding: 8px 10px;
  transform: translate(-50%, -4px);
  border: 1px solid rgba(196, 181, 253, 0.25);
  border-radius: 8px;
  color: #f5f3ff;
  background: #171a31;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
  content: attr(data-tooltip);
  font-size: 10px;
  line-height: 1.45;
  pointer-events: none;
  white-space: normal;
}

.db-bar-col:hover::after,
.db-bar-col:focus::after,
.db-bar-col.is-tooltip-open::after {
  display: block;
}

.db-bar-track {
  position: relative;
  overflow: visible;
}

.db-bar-target {
  position: absolute;
  z-index: 2;
  top: 20%;
  right: 0;
  left: 0;
  border-top: 1px dashed rgba(255, 255, 255, 0.65);
  pointer-events: none;
}

.db-feature-grid {
  align-items: start;
}

.db-review-action {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-top: 2px;
  text-decoration: none !important;
}

.db-path-progress {
  margin-bottom: 5px !important;
}

.db-path-progress-bar {
  display: block;
  width: 100%;
  height: 6px;
  margin: 0 0 12px;
  overflow: hidden;
  border: 0;
  border-radius: 8px;
  accent-color: #a78bfa;
}

.db-path-check {
  display: inline-flex;
  align-items: center;
  justify-self: start;
  gap: 6px;
  margin-top: 2px;
  color: #b9c0d8;
  font-size: 10px;
  cursor: pointer;
}

.db-path-check input {
  width: 14px;
  height: 14px;
  margin: 0;
  accent-color: #a78bfa;
}

.db-path-step > small {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.db-path-next {
  display: grid;
  gap: 9px;
  margin-top: 12px;
  padding: 12px;
  border: 1px solid rgba(165, 180, 252, 0.12);
  border-radius: 11px;
  background: rgba(8, 12, 30, 0.28);
}

.db-path-next p {
  margin: 0 0 2px;
}

.db-path-next a {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 10px;
  border: 1px solid rgba(165, 180, 252, 0.16);
  border-radius: 9px;
  background: rgba(129, 140, 248, 0.08);
}

.db-duration-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin: 0 0 12px;
}

.db-duration-presets button {
  min-height: 34px;
  padding: 6px 10px;
  border: 1px solid rgba(255, 255, 255, 0.13);
  border-radius: 9px;
  color: #d3d5e8;
  background: rgba(255, 255, 255, 0.045);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}

.db-duration-presets button[aria-pressed="true"] {
  border-color: rgba(196, 181, 253, 0.45);
  color: #fff;
  background: rgba(129, 140, 248, 0.23);
}

.db-challenge-link button {
  flex: 0 0 auto;
  min-width: 112px;
  min-height: 42px;
  background: linear-gradient(120deg, #635bdb, #8b5cf6);
  font-size: 12px;
}

.db-activity-group + .db-activity-group {
  margin-top: 16px;
}

.db-activity-group > h3 {
  margin: 0 0 5px;
  color: #c4b5fd;
  font-size: 12px;
}

.db-activity li {
  padding: 0;
}

.db-activity li > a {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px 0;
  color: inherit;
  text-decoration: none;
}

.db-activity li > a:hover .db-act-text {
  color: #fff;
}

@media (max-width: 560px) {
  .db-hero-actions {
    align-items: stretch;
    width: 100%;
  }

  .db-hero-action {
    justify-content: space-between;
    flex-wrap: wrap;
  }

  .db-bar-col:first-child::after {
    left: 0;
    transform: translateY(-4px);
  }

  .db-bar-col:last-child::after {
    right: 0;
    left: auto;
    transform: translateY(-4px);
  }
}
`;