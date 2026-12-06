import {
  collection,
  doc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { db } from "./firebase";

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
  ];
  const ready = new Set();
  const unsubscribers = sources.map(([key, source]) =>
    onSnapshot(
      source,
      (snapshot) => {
        state[key] = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
        ready.add(key);
        if (ready.size === sources.length) onData(makeDashboardData(state));
      },
      onError,
    ),
  );
  return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
}

function makeDashboardData(data) {
  // Tính thống kê tuần, mục tiêu hôm nay, điểm quiz và chuỗi ngày học.
  const days = getLastSevenDays();
  const dayMap = new Map((data.studyDays || []).map((item) => [item.id, item.minutes || 0]));
  const weekly = days.map((day) => dayMap.get(day.key) || 0);
  const todayKey = dayKey(new Date());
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
            ).toFixed(1)
          : "—",
        note: completedQuizzes.length
          ? `Dựa trên ${completedQuizzes.length} bài đã hoàn thành gần đây`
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
    goal: { done: dayMap.get(todayKey) || 0, target: 120 },
    activities: (data.activities || []).map((activity) => ({
      icon: activity.icon,
      text: activity.text,
      time: activity.createdAt?.toDate
        ? activity.createdAt.toDate().toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })
        : "Vừa xong",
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

export async function reviewFlashcard(uid, id) {
  await updateDoc(doc(db, "users", uid, "flashcards", id), { reviewCount: increment(1) });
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

export async function recordStudyMinute(uid) {
  // Tăng bộ đếm phút học của ngày hiện tại, tạo bản ghi nếu chưa có.
  const key = dayKey(new Date());
  await setDoc(
    doc(db, "users", uid, "studyDays", key),
    { minutes: increment(1), updatedAt: serverTimestamp() },
    { merge: true },
  );
}
