import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  writeBatch,
} from "firebase/firestore";
import { db } from "./firebase";
import {
  applyConceptOutcome,
  assertAcyclicPrerequisites,
  buildTodayPlan,
  conceptDocumentId,
  effectiveMastery,
  getWeakConcepts,
} from "./learningProgress";
import { extractStudyPathSections } from "./studyPath";
import { buildExamStudyPlan } from "./studyPlan";

// Mọi dữ liệu học tập được phân vùng theo tài khoản: users/{uid}/{collection}.
const userCollection = (uid, name) => collection(db, "users", uid, name);

// Tạo khóa ngày thống nhất để lưu và tra cứu số phút học.
function dayKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getLastSevenDays() {
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - 6 + index);
    return {
      date,
      key: dayKey(date),
      label: new Intl.DateTimeFormat("vi-VN", { weekday: "short" })
        .format(date)
        .replace(".", ""),
    };
  });
}

export function subscribeDashboard(uid, onData, onError) {
  // Nghe các bộ sưu tập liên quan; chỉ dựng thống kê khi tất cả đã tải lần đầu.
  const state = {};
  const sources = [
    ["studyDays", userCollection(uid, "studyDays")],
    ["summaries", userCollection(uid, "summaries")],
    ["flashcards", userCollection(uid, "flashcards")],
    ["quizzes", query(userCollection(uid, "quizzes"), orderBy("createdAt", "desc"), limit(5))],
    ["activities", query(userCollection(uid, "activities"), orderBy("createdAt", "desc"), limit(5))],
    ["conceptProgress", query(userCollection(uid, "conceptProgress"), orderBy("updatedAt", "desc"), limit(100))],
  ];
  const ready = new Set();
  const notifyWhenReady = () => {
    if (ready.size === sources.length + 1) onData(makeDashboardData(state));
  };
  const unsubscribers = sources.map(([key, source]) =>
    onSnapshot(
      source,
      (snapshot) => {
        state[key] = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
        ready.add(key);
        notifyWhenReady();
      },
      onError,
    ),
  );
  const unsubscribeSettings = onSnapshot(
    doc(db, "users", uid, "settings", "study"),
    (snapshot) => {
      state.dailyGoalMinutes = snapshot.data()?.dailyGoalMinutes;
      state.learningPathProgress = snapshot.data()?.learningPathProgress;
      state.examPlan = snapshot.data()?.examPlan;
      state.preferences = snapshot.data()?.preferences;
      ready.add("settings");
      notifyWhenReady();
    },
    onError,
  );
  return () => {
    unsubscribers.forEach((unsubscribe) => unsubscribe());
    unsubscribeSettings();
  };
}

function makeDashboardData(data) {
  // Tính thống kê tuần, mục tiêu hôm nay, điểm quiz và chuỗi ngày học.
  const days = getLastSevenDays();
  const dayMap = new Map((data.studyDays || []).map((item) => [item.id, item.minutes || 0]));
  const weekly = days.map((day) => dayMap.get(day.key) || 0);
  const todayKey = dayKey(new Date());
  const now = Date.now();
  const dueFlashcards = (data.flashcards || []).filter(
    (card) => !Number.isFinite(card.nextReviewAt) || card.nextReviewAt <= now,
  );
  const concepts = data.conceptProgress || [];
  const trackedConcepts = concepts.map((concept) => ({
    ...concept,
    effectiveMastery: effectiveMastery(concept, now),
  }));
  const weakConcepts = getWeakConcepts(trackedConcepts, now);
  const futureReviewTimes = (data.flashcards || [])
    .map((card) => card.nextReviewAt)
    .filter((time) => Number.isFinite(time) && time > now);
  const quizzes = data.quizzes || [];
  const completedQuizzes = quizzes.filter(
    (item) => Number.isFinite(item.score) && Number.isFinite(item.total) && item.total > 0,
  );
  let streak = 0;
  const today = new Date();
  if (!dayMap.has(todayKey)) today.setDate(today.getDate() - 1);
  while (dayMap.has(dayKey(today))) {
    streak += 1;
    today.setDate(today.getDate() - 1);
  }

  const averageScore = completedQuizzes.length
    ? completedQuizzes.reduce((sum, item) => sum + item.score / item.total, 0) /
      completedQuizzes.length
    : null;
  const fallbackLearningPath = [
    dueFlashcards.length
      ? {
          title: `Ôn ${dueFlashcards.length} flashcard đến hạn`,
          detail: "Ôn lại đúng lúc giúp bạn nhớ kiến thức lâu hơn.",
          href: "/library",
        }
      : data.flashcards?.length
        ? {
            title: "Xem lại bộ flashcard của bạn",
            detail: "Ôn chủ động trước khi kiến thức bắt đầu phai.",
            href: "/library",
          }
        : {
            title: "Tạo bộ flashcard đầu tiên",
            detail: "Biến tài liệu đang học thành câu hỏi ngắn để ghi nhớ.",
            href: "/flashcards",
          },
    averageScore !== null && averageScore < 0.7
      ? {
          title: "Luyện thêm một bài quiz",
          detail: "Điểm quiz gần đây cho thấy bạn nên củng cố thêm kiến thức.",
          href: "/quiz",
        }
      : data.summaries?.length
        ? {
            title: "Tóm tắt một chủ đề mới",
            detail: "Rút gọn tài liệu để xác định các ý chính.",
            href: "/summary",
          }
        : {
            title: "Lưu ghi chú tóm tắt đầu tiên",
            detail: "Tạo một bản tóm tắt để quay lại xem bất cứ lúc nào.",
            href: "/summary",
          },
    {
      title: "Hỏi gia sư AI điều bạn còn vướng",
      detail: dayMap.get(todayKey)
        ? `Bạn đã học ${dayMap.get(todayKey)} phút hôm nay. Dành ít phút để hỏi sâu hơn nhé.`
        : "Bắt đầu một phiên học ngắn để duy trì nhịp học mỗi ngày.",
      href: "/chat",
    },
  ];
  const latestSummary = [...(data.summaries || [])].sort((left, right) => {
    const time = (value) => value?.toMillis?.() || (Number.isFinite(value) ? value : 0);
    return time(right.createdAt) - time(left.createdAt);
  })[0];
  const summaryProgress = data.learningPathProgress;
  const completedSectionIds =
    summaryProgress?.summaryId === latestSummary?.id &&
    Array.isArray(summaryProgress.completedSectionIds)
      ? new Set(summaryProgress.completedSectionIds)
      : new Set();
  const sectionPath = latestSummary
    ? extractStudyPathSections(latestSummary.content).map((section) => ({
        ...section,
        summaryId: latestSummary.id,
        summaryTitle: latestSummary.title || "Ghi chú tóm tắt gần nhất",
        completed: completedSectionIds.has(section.id),
      }))
    : [];
  const learningPath = sectionPath.length ? sectionPath : fallbackLearningPath;
  const summaryChoices = [...(data.summaries || [])]
    .sort((left, right) => {
      const time = (value) => value?.toMillis?.() || (Number.isFinite(value) ? value : 0);
      return time(left.createdAt) - time(right.createdAt);
    })
    .map((summary) => ({
      id: summary.id,
      title: summary.title || "Ghi chú chưa có tiêu đề",
      sections: extractStudyPathSections(summary.content),
    }))
    .filter((summary) => summary.sections.length);
  const examDate = data.examPlan?.examDate;
  const validExamDate = typeof examDate === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(examDate) &&
    Number.isFinite(new Date(`${examDate}T00:00:00`).getTime()) &&
    (() => {
      const date = new Date(`${examDate}T00:00:00`);
      return date.getFullYear() === Number(examDate.slice(0, 4)) &&
        date.getMonth() + 1 === Number(examDate.slice(5, 7)) &&
        date.getDate() === Number(examDate.slice(8, 10));
    })();
  const validExamMinutes = Number.isInteger(data.examPlan?.dailyMinutes) &&
    data.examPlan.dailyMinutes >= 5 &&
    data.examPlan.dailyMinutes <= 600;
  const examPlan = validExamDate && validExamMinutes
    ? data.examPlan
    : null;
  const examSchedule = examPlan
    ? buildExamStudyPlan({
        ...examPlan,
        summaries: summaryChoices,
        completedTaskIds: examPlan.completedTaskIds,
        now,
      })
    : null;
  const todayPlan = buildTodayPlan({
    dueCards: dueFlashcards,
    concepts: trackedConcepts,
    learningPath,
    conceptPrerequisites: data.preferences?.conceptPrerequisites || {},
    now,
  });
  const hourTotals = new Map();
  for (const day of data.studyDays || []) {
    for (const [hour, minutes] of Object.entries(day.hourlyMinutes || {})) {
      hourTotals.set(hour, (hourTotals.get(hour) || 0) + (Number(minutes) || 0));
    }
  }
  const typicalStudyHour = [...hourTotals.entries()]
    .sort((left, right) => right[1] - left[1])[0]?.[0] ?? null;

  return {
    stats: [
      {
        icon: "clock",
        label: "Thời gian học hôm nay",
        value: `${dayMap.get(todayKey) || 0} phút`,
        note: dayMap.get(todayKey) ? "Thời gian học đã ghi nhận" : "Chưa có thời gian học",
      },
      {
        icon: "cards",
        label: "Flashcard đã ôn",
        value: String(data.flashcards?.reduce((sum, item) => sum + (item.reviewCount || 0), 0) || 0),
        note: `${data.flashcards?.length || 0} thẻ đã tạo`,
      },
      {
        icon: "quiz",
        label: "Điểm quiz trung bình",
        value: completedQuizzes.length
          ? (
              completedQuizzes.reduce((sum, item) => sum + (item.score / item.total) * 10, 0) /
              completedQuizzes.length
            ).toFixed(1) + "/10"
          : "—",
        note: completedQuizzes.length
          ? completedQuizzes.length === 1
            ? "Chưa đủ dữ liệu (1 bài quiz)"
            : `Dựa trên ${completedQuizzes.length} bài đã hoàn thành gần đây`
          : "Chưa có bài quiz hoàn thành",
      },
      {
        icon: "document",
        label: "Tài liệu đã tóm tắt",
        value: String(data.summaries?.length || 0),
        note: "Trong tài khoản của bạn",
      },
    ],
    weekly,
    dayLabels: days.map((day) => day.label),
    goal: {
      done: dayMap.get(todayKey) || 0,
      target:
        Number.isInteger(data.dailyGoalMinutes) &&
        data.dailyGoalMinutes >= 5 &&
        data.dailyGoalMinutes <= 600
          ? data.dailyGoalMinutes
          : 15,
    },
    dueFlashcards: dueFlashcards.length,
    dueCards: dueFlashcards,
    nextReviewAt: futureReviewTimes.length ? Math.min(...futureReviewTimes) : null,
    learningPath,
    summaryChoices,
    examPlan,
    examSchedule,
    concepts: trackedConcepts,
    weakConcepts,
    todayPlan,
    preferences: data.preferences || null,
    typicalStudyHour,
    activities: (data.activities || []).map((activity) => ({
      id: activity.id,
      icon: activity.icon,
      text: activity.text,
      createdAt: activity.createdAt?.toMillis?.() ??
        (activity.createdAt?.toDate ? activity.createdAt.toDate().getTime() : null),
    })),
    streak,
  };
}

export async function saveStudyItem(uid, name, data, activity) {
  // Ghi kết quả học và hoạt động tương ứng trong cùng một batch Firestore.
  const batch = writeBatch(db);
  const itemRef = doc(userCollection(uid, name));
  const activityRef = doc(userCollection(uid, "activities"));
  batch.set(itemRef, { ...data, createdAt: serverTimestamp() });
  batch.set(activityRef, { ...activity, createdAt: serverTimestamp() });
  await batch.commit();
  return itemRef.id;
}

export async function saveStudyItems(uid, name, items, activity) {
  // Lưu cả bộ flashcard cùng một hoạt động để chúng được ghi nhận đồng bộ.
  const batch = writeBatch(db);
  const itemRefs = items.map(() => doc(userCollection(uid, name)));
  itemRefs.forEach((itemRef, index) => {
    batch.set(itemRef, { ...items[index], createdAt: serverTimestamp() });
  });
  const activityRef = doc(userCollection(uid, "activities"));
  batch.set(activityRef, { ...activity, createdAt: serverTimestamp() });
  await batch.commit();
  return itemRefs.map((itemRef) => itemRef.id);
}

export async function updateQuizResult(uid, id, score, total, activity) {
  const batch = writeBatch(db);
  const quizRef = doc(db, "users", uid, "quizzes", id);
  const activityRef = doc(userCollection(uid, "activities"));
  batch.update(quizRef, {
    score,
    total,
    completed: true,
    completedAt: serverTimestamp(),
  });
  batch.set(activityRef, { ...activity, createdAt: serverTimestamp() });
  await batch.commit();
}

export async function recordQuizAnswer(uid, quizId, questionIndex, selectedIndex, confidence = 1) {
  if (
    typeof quizId !== "string" ||
    !quizId ||
    !Number.isInteger(questionIndex) ||
    questionIndex < 0 ||
    !Number.isInteger(selectedIndex) ||
    selectedIndex < 0 ||
    selectedIndex > 3 ||
    !Number.isFinite(confidence) ||
    confidence < 0.25 ||
    confidence > 1.25
  ) {
    throw new Error("Thông tin câu trả lời quiz không hợp lệ.");
  }
  const quizRef = doc(db, "users", uid, "quizzes", quizId);
  const now = Date.now();
  await runTransaction(db, async (transaction) => {
    const quizSnapshot = await transaction.get(quizRef);
    if (!quizSnapshot.exists()) throw new Error("Bài quiz không còn tồn tại.");
    const quiz = quizSnapshot.data();
    const question = quiz.questions?.[questionIndex];
    if (!question || selectedIndex >= question.options?.length) {
      throw new Error("Câu trả lời không khớp với bài quiz.");
    }
    const responses = quiz.responses || {};
    if (Object.prototype.hasOwnProperty.call(responses, questionIndex)) return;

    const correct = selectedIndex === question.answer;
    const conceptName = typeof question.concept === "string" ? question.concept.trim() : "";
    const conceptId = conceptName
      ? question.conceptId || conceptDocumentId(conceptName, question.sourceTitle || quiz.title)
      : "";
    let conceptRef;
    let conceptSnapshot;
    if (conceptId) {
      conceptRef = doc(db, "users", uid, "conceptProgress", conceptId);
      conceptSnapshot = await transaction.get(conceptRef);
    }

    transaction.update(quizRef, {
      [`responses.${questionIndex}`]: { selectedIndex, correct, confidence, answeredAt: now },
    });
    if (conceptRef) {
      const progress = applyConceptOutcome(conceptSnapshot.data(), { correct, confidence, now });
      transaction.set(
        conceptRef,
        {
          id: conceptId,
          name: conceptName,
          sourceTitle: question.sourceTitle || quiz.title || "",
          ...progress,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    }
  });
}

export async function reviewFlashcard(uid, id, rating = "good") {
  const intervals = {
    again: () => 10 / (24 * 60),
    hard: (previous) => Math.max(1, Math.ceil(previous * 1.5)),
    good: (previous) => (previous ? Math.max(2, previous * 2) : 1),
    easy: (previous) => (previous ? Math.ceil(previous * 3) : 3),
  };
  const getInterval = intervals[rating];
  if (!getInterval) throw new Error("Mức đánh giá flashcard không hợp lệ.");

  const cardRef = doc(db, "users", uid, "flashcards", id);
  const now = Date.now();
  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(cardRef);
    if (!snapshot.exists()) throw new Error("Flashcard không còn tồn tại.");
    const card = snapshot.data();
    const previousInterval = Number.isFinite(card.reviewIntervalDays)
      ? card.reviewIntervalDays
      : 0;
    const reviewIntervalDays = getInterval(previousInterval);
    const conceptName = typeof card.concept === "string" ? card.concept.trim() : "";
    const conceptId = conceptName
      ? card.conceptId || conceptDocumentId(conceptName, card.sourceTitle)
      : "";
    let conceptRef;
    let conceptSnapshot;
    if (conceptId) {
      conceptRef = doc(db, "users", uid, "conceptProgress", conceptId);
      conceptSnapshot = await transaction.get(conceptRef);
    }
    transaction.update(cardRef, {
      reviewCount: increment(1),
      reviewIntervalDays,
      nextReviewAt: now + reviewIntervalDays * 24 * 60 * 60 * 1000,
      lastReviewedAt: now,
    });
    if (conceptRef) {
      const correct = rating !== "again";
      const confidence = rating === "hard" ? 0.6 : rating === "easy" ? 1.2 : 1;
      transaction.set(
        conceptRef,
        {
          id: conceptId,
          name: conceptName,
          sourceTitle: card.sourceTitle || "",
          ...applyConceptOutcome(conceptSnapshot.data(), { correct, confidence, now }),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    }
    return {
      reviewIntervalDays,
      nextReviewAt: now + reviewIntervalDays * 24 * 60 * 60 * 1000,
    };
  });
}

export async function saveChatExchange(uid, question, answer) {
  // Lưu câu hỏi, câu trả lời và hoạt động chat vào tài khoản người dùng.
  const batch = writeBatch(db);
  const userMessage = doc(userCollection(uid, "chatMessages"));
  const assistantMessage = doc(userCollection(uid, "chatMessages"));
  const activity = doc(userCollection(uid, "activities"));
  const timestamp = Date.now();
  batch.set(userMessage, { role: "user", text: question, createdAt: Timestamp.fromMillis(timestamp) });
  batch.set(assistantMessage, { role: "assistant", text: answer, createdAt: Timestamp.fromMillis(timestamp + 1) });
  batch.set(activity, { icon: "chat", text: `Hỏi gia sư AI: ${question.slice(0, 80)}`, createdAt: serverTimestamp() });
  await batch.commit();
}

export function subscribeFlashcards(uid, onData, onError) {
  return onSnapshot(
    query(userCollection(uid, "flashcards"), orderBy("createdAt", "desc"), limit(100)),
    (snapshot) => onData(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))),
    onError,
  );
}

export function subscribeRecentSummaries(uid, onData, onError) {
  return onSnapshot(
    query(userCollection(uid, "summaries"), orderBy("createdAt", "desc"), limit(100)),
    (snapshot) => onData(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))),
    onError,
  );
}

export function subscribeRecentQuizzes(uid, onData, onError) {
  return onSnapshot(
    query(userCollection(uid, "quizzes"), orderBy("createdAt", "desc"), limit(100)),
    (snapshot) => onData(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))),
    onError,
  );
}

export function subscribeChatHistory(uid, onData, onError) {
  return onSnapshot(
    query(userCollection(uid, "chatMessages"), orderBy("createdAt", "desc"), limit(50)),
    (snapshot) =>
      onData(
        snapshot.docs
          .map((item) => ({ id: item.id, ...item.data() }))
          .reverse(),
      ),
    onError,
  );
}

export async function recordStudyMinute(uid, minutes = 1) {
  if (!Number.isInteger(minutes) || minutes < 1) {
    throw new Error("Số phút học cần ghi nhận không hợp lệ.");
  }
  // Tăng bộ đếm phút học của ngày hiện tại, tạo bản ghi nếu chưa có.
  const key = dayKey(new Date());
  const hour = String(new Date().getHours()).padStart(2, "0");
  await setDoc(
    doc(db, "users", uid, "studyDays", key),
    { minutes: increment(minutes), [`hourlyMinutes.${hour}`]: increment(minutes), updatedAt: serverTimestamp() },
    { merge: true },
  );
}

export async function saveDailyGoal(uid, minutes) {
  if (!Number.isInteger(minutes) || minutes < 5 || minutes > 600) {
    throw new Error("Mục tiêu học phải từ 5 đến 600 phút mỗi ngày.");
  }
  await setDoc(
    doc(db, "users", uid, "settings", "study"),
    { dailyGoalMinutes: minutes, updatedAt: serverTimestamp() },
    { merge: true },
  );
}

export async function saveStudyPreferences(uid, updates) {
  if (!updates || typeof updates !== "object" || Array.isArray(updates)) {
    throw new Error("Tùy chọn học tập không hợp lệ.");
  }
  const allowedFields = new Set([
    "explanationLevel",
    "learningStyle",
    "reminderEnabled",
    "reminderTime",
    "conceptPrerequisites",
  ]);
  if (Object.keys(updates).some((field) => !allowedFields.has(field))) {
    throw new Error("Có tùy chọn học tập không được hỗ trợ.");
  }
  const allowedLevels = ["simple", "normal", "deep"];
  const allowedStyles = ["mixed", "examples", "visual", "formulas"];
  if (
    (updates.explanationLevel !== undefined && !allowedLevels.includes(updates.explanationLevel)) ||
    (updates.learningStyle !== undefined && !allowedStyles.includes(updates.learningStyle)) ||
    (updates.reminderEnabled !== undefined && typeof updates.reminderEnabled !== "boolean") ||
    (updates.reminderTime !== undefined && !/^([01]\d|2[0-3]):[0-5]\d$/.test(updates.reminderTime))
  ) {
    throw new Error("Mức giải thích, phong cách học hoặc giờ nhắc không hợp lệ.");
  }
  if (updates.conceptPrerequisites !== undefined) {
    assertAcyclicPrerequisites(updates.conceptPrerequisites);
  }

  const settingsRef = doc(db, "users", uid, "settings", "study");
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(settingsRef);
    const current = snapshot.data()?.preferences || {};
    transaction.set(
      settingsRef,
      {
        preferences: { ...current, ...updates },
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  });
}

export async function saveExamPlan(uid, { examDate, dailyMinutes, summaryIds }) {
  const date = new Date(`${examDate}T00:00:00`);
  const validCalendarDate = Number.isFinite(date.getTime()) &&
    date.getFullYear() === Number(examDate?.slice(0, 4)) &&
    date.getMonth() + 1 === Number(examDate?.slice(5, 7)) &&
    date.getDate() === Number(examDate?.slice(8, 10));
  if (
    typeof examDate !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(examDate) ||
    !validCalendarDate ||
    !Number.isInteger(dailyMinutes) ||
    dailyMinutes < 5 ||
    dailyMinutes > 600 ||
    !Array.isArray(summaryIds) ||
    !summaryIds.length ||
    summaryIds.some((id) => typeof id !== "string" || !id.trim())
  ) {
    throw new Error("Ngày thi, thời gian học và tài liệu đã chọn chưa hợp lệ.");
  }
  const settingsRef = doc(db, "users", uid, "settings", "study");
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(settingsRef);
    const previous = snapshot.data()?.examPlan;
    const samePlan = previous?.examDate === examDate &&
      Array.isArray(previous.summaryIds) &&
      previous.summaryIds.length === summaryIds.length &&
      previous.summaryIds.every((id) => summaryIds.includes(id));
    transaction.set(
      settingsRef,
      {
        examPlan: {
          examDate,
          dailyMinutes,
          summaryIds,
          completedTaskIds: samePlan && Array.isArray(previous.completedTaskIds)
            ? previous.completedTaskIds
            : [],
          updatedAt: serverTimestamp(),
        },
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  });
}

export async function setExamPlanTaskCompleted(uid, taskId, completed) {
  if (
    typeof taskId !== "string" ||
    !taskId.trim() ||
    taskId.length > 200 ||
    typeof completed !== "boolean"
  ) {
    throw new Error("Bước trong kế hoạch thi không hợp lệ.");
  }
  const settingsRef = doc(db, "users", uid, "settings", "study");
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(settingsRef);
    const plan = snapshot.data()?.examPlan;
    if (!plan || !Array.isArray(plan.summaryIds)) {
      throw new Error("Chưa có kế hoạch ôn tập cho kỳ thi.");
    }
    const completedTaskIds = new Set(
      Array.isArray(plan.completedTaskIds) ? plan.completedTaskIds : [],
    );
    if (completed) completedTaskIds.add(taskId);
    else completedTaskIds.delete(taskId);
    transaction.set(
      settingsRef,
      {
        examPlan: {
          ...plan,
          completedTaskIds: [...completedTaskIds],
          updatedAt: serverTimestamp(),
        },
      },
      { merge: true },
    );
  });
}

export async function setLearningPathStepCompleted(uid, summaryId, sectionId, completed) {
  if (
    typeof summaryId !== "string" ||
    !summaryId.trim() ||
    typeof sectionId !== "string" ||
    !/^section-\d+$/.test(sectionId) ||
    typeof completed !== "boolean"
  ) {
    throw new Error("Thông tin bước học không hợp lệ.");
  }

  const settingsRef = doc(db, "users", uid, "settings", "study");
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(settingsRef);
    const currentProgress = snapshot.data()?.learningPathProgress;
    const completedIds =
      currentProgress?.summaryId === summaryId &&
      Array.isArray(currentProgress.completedSectionIds)
        ? new Set(currentProgress.completedSectionIds)
        : new Set();
    if (completed) completedIds.add(sectionId);
    else completedIds.delete(sectionId);
    transaction.set(
      settingsRef,
      {
        learningPathProgress: {
          summaryId,
          completedSectionIds: [...completedIds],
          updatedAt: serverTimestamp(),
        },
      },
      { merge: true },
    );
  });
}

const STUDY_DRAFT_CHUNK_CHARS = 100_000;
const STUDY_DRAFT_MAX_BYTES = 8 * 1024 * 1024;

export async function loadCloudStudyDraft(uid, page) {
  const draftRef = doc(db, "users", uid, "studyDrafts", page);
  const draftSnapshot = await getDoc(draftRef);
  if (!draftSnapshot.exists()) return null;

  const { chunkCount, updatedAt, revision } = draftSnapshot.data();
  if (!Number.isInteger(chunkCount) || chunkCount < 1 || typeof revision !== "string") {
    throw new Error("Bản nháp trên đám mây không hợp lệ.");
  }
  const chunkSnapshot = await getDocs(collection(draftRef, "chunks"));
  const chunks = chunkSnapshot.docs
    .map((item) => item.data())
    .sort((left, right) => left.index - right.index);
  if (
    chunks.length !== chunkCount ||
    chunks.some(
      (chunk, index) =>
        chunk.index !== index ||
        chunk.revision !== revision ||
        typeof chunk.content !== "string",
    )
  ) {
    throw new Error("Bản nháp trên đám mây đang thiếu dữ liệu. Vui lòng tải lại trang.");
  }

  try {
    const draft = JSON.parse(chunks.map((chunk) => chunk.content).join(""));
    if (!draft || typeof draft !== "object" || Array.isArray(draft)) {
      throw new Error("Bản nháp không đúng định dạng.");
    }
    return { ...draft, updatedAt: Number.isFinite(updatedAt) ? updatedAt : draft.updatedAt || 0 };
  } catch {
    throw new Error("Không đọc được bản nháp đã đồng bộ trên đám mây.");
  }
}

export async function saveCloudStudyDraft(uid, page, draft) {
  const updatedAt = Number.isFinite(draft.updatedAt) ? draft.updatedAt : Date.now();
  const revision = `${updatedAt}-${Math.random().toString(36).slice(2)}`;
  const content = JSON.stringify({ ...draft, updatedAt });
  if (new TextEncoder().encode(content).length > STUDY_DRAFT_MAX_BYTES) {
    throw new Error("Bản nháp quá lớn để đồng bộ miễn phí. Hãy chia nhỏ nội dung rồi thử lại.");
  }

  const chunks = [];
  for (let offset = 0; offset < content.length; offset += STUDY_DRAFT_CHUNK_CHARS) {
    chunks.push(content.slice(offset, offset + STUDY_DRAFT_CHUNK_CHARS));
  }
  const draftRef = doc(db, "users", uid, "studyDrafts", page);

  await runTransaction(db, async (transaction) => {
    const current = await transaction.get(draftRef);
    const previousCount = current.exists() ? current.data().chunkCount : 0;
    chunks.forEach((chunk, index) => {
      transaction.set(doc(draftRef, "chunks", String(index)), { index, content: chunk, revision });
    });
    for (let index = chunks.length; index < previousCount; index += 1) {
      transaction.delete(doc(draftRef, "chunks", String(index)));
    }
    transaction.set(draftRef, { chunkCount: chunks.length, updatedAt, revision });
  });
}

const studyRoomRef = (roomId) => doc(db, "studyRooms", roomId);
const studyRoomMediaRef = (roomId, uid) => doc(db, "studyRooms", roomId, "media", uid);

export async function createStudyRoom(uid, { topic, focusMinutes, breakMinutes }) {
  const cleanTopic = typeof topic === "string" ? topic.trim().slice(0, 80) : "";
  if (
    !uid ||
    !cleanTopic ||
    !Number.isInteger(focusMinutes) ||
    focusMinutes < 5 ||
    focusMinutes > 90 ||
    !Number.isInteger(breakMinutes) ||
    breakMinutes < 1 ||
    breakMinutes > 30
  ) {
    throw new Error("Chủ đề hoặc thời lượng Pomodoro không hợp lệ.");
  }

  const roomRef = doc(collection(db, "studyRooms"));
  const initialSeconds = focusMinutes * 60;
  await setDoc(roomRef, {
    ownerUid: uid,
    members: [uid],
    topic: cleanTopic,
    focusMinutes,
    breakMinutes,
    status: "open",
    timer: {
      phase: "focus",
      running: false,
      remainingSeconds: initialSeconds,
      endsAt: null,
      completedFocusSessions: 0,
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return roomRef.id;
}

export async function joinStudyRoom(uid, roomId) {
  if (!uid || typeof roomId !== "string" || !roomId.trim()) {
    throw new Error("Liên kết phòng học không hợp lệ.");
  }

  const ref = studyRoomRef(roomId);
  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error("Không tìm thấy phòng học này.");

    const room = snapshot.data();
    const members = Array.isArray(room.members) ? room.members : [];
    if (room.status !== "open") throw new Error("Phòng học này đã kết thúc.");
    if (members.includes(uid)) return room;
    if (members.length >= 2 || members.length !== 1 || members[0] !== room.ownerUid) {
      throw new Error("Phòng học đã đủ 2 người.");
    }

    const updatedMembers = [...members, uid];
    transaction.update(ref, {
      members: updatedMembers,
      updatedAt: serverTimestamp(),
    });
    return { ...room, members: updatedMembers };
  });
}

export function subscribeStudyRoom(roomId, onData, onError) {
  return onSnapshot(
    studyRoomRef(roomId),
    (snapshot) => onData(snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null),
    onError,
  );
}

export function subscribeStudyRoomMedia(roomId, uid, onData, onError) {
  return onSnapshot(
    studyRoomMediaRef(roomId, uid),
    (snapshot) => onData(snapshot.exists() ? snapshot.data() : null),
    onError,
  );
}

export async function setStudyRoomMediaReady(uid, roomId, ready = true) {
  await setDoc(
    studyRoomMediaRef(roomId, uid),
    {
      ready,
      offer: null,
      answer: null,
      sessionId: null,
      candidates: [],
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export async function updateStudyRoomMedia(uid, roomId, fields) {
  const allowedFields = ["offer", "answer", "sessionId"];
  if (Object.keys(fields).some((field) => !allowedFields.includes(field))) {
    throw new Error("Dữ liệu kết nối video không hợp lệ.");
  }
  await setDoc(
    studyRoomMediaRef(roomId, uid),
    { ...fields, updatedAt: serverTimestamp() },
    { merge: true },
  );
}

export async function addStudyRoomIceCandidate(uid, roomId, sessionId, candidate) {
  await setDoc(
    studyRoomMediaRef(roomId, uid),
    {
      candidates: arrayUnion({ sessionId, candidate }),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export async function updateStudyRoomTimer(uid, roomId, timer, expectedEndAt) {
  if (
    !timer ||
    !["focus", "break"].includes(timer.phase) ||
    typeof timer.running !== "boolean" ||
    !Number.isInteger(timer.remainingSeconds) ||
    timer.remainingSeconds < 0 ||
    !Number.isInteger(timer.completedFocusSessions) ||
    timer.completedFocusSessions < 0 ||
    (timer.endsAt !== null && !Number.isFinite(timer.endsAt))
  ) {
    throw new Error("Đồng hồ Pomodoro có dữ liệu không hợp lệ.");
  }

  const ref = studyRoomRef(roomId);
  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists() || snapshot.data().ownerUid !== uid) {
      throw new Error("Chỉ người tạo phòng mới có thể điều khiển đồng hồ.");
    }
    if (snapshot.data().status !== "open") throw new Error("Phòng học đã kết thúc.");
    if (
      Number.isFinite(expectedEndAt) &&
      (snapshot.data().timer?.running !== true || snapshot.data().timer?.endsAt !== expectedEndAt)
    ) {
      return false;
    }
    transaction.update(ref, { timer, updatedAt: serverTimestamp() });
    return true;
  });
}

export async function leaveStudyRoom(uid, roomId) {
  const ref = studyRoomRef(roomId);
  await setDoc(
    studyRoomMediaRef(roomId, uid),
    {
      ready: false,
      offer: null,
      answer: null,
      sessionId: null,
      candidates: [],
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );

  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) return;

    const room = snapshot.data();
    if (room.ownerUid === uid) {
      transaction.update(ref, {
        status: "closed",
        "timer.running": false,
        "timer.endsAt": null,
        updatedAt: serverTimestamp(),
      });
      return;
    }
    if ((room.members || []).includes(uid)) {
      transaction.update(ref, {
        members: arrayRemove(uid),
        updatedAt: serverTimestamp(),
      });
    }
  });
}
