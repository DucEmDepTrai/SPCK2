import { useEffect, useRef, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import Header from "./components/WelcomePage/header";
import Welcome from "./components/WelcomePage/welcome";
import Login from "./components/WelcomePage/login";
import Dashboard from "./components/Dashboard/dashboard";
import StudyWorkspace from "./components/StudyWorkspace";
import StudyLibrary from "./components/StudyLibrary";
import StudyRoom from "./components/StudyRoom";
import ForumPage from "./components/ForumPage";
import {
  createStudyRoom,
  recordStudyMinute,
  saveDailyGoal,
  saveExamPlan,
  saveStudyPreferences,
  setExamPlanTaskCompleted,
  setLearningPathStepCompleted,
  subscribeDashboard,
} from "./db";
import { getDueStudyReminderKey } from "./studyReminder";
import { auth, loginWithGoogle, loginWithEmail, registerWithEmail, resetPassword, logout } from "./firebase";

// Chọn nội dung sau đăng nhập và đăng ký lắng nghe dữ liệu Dashboard.
function AuthenticatedApp({ user, page, setPage }) {
  const [dashboardData, setDashboardData] = useState(null);
  const [dashboardError, setDashboardError] = useState("");
  const [lastReminderKey, setLastReminderKey] = useState("");
  const studyElapsedMs = useRef(0);
  const activePageRef = useRef(page);
  const studyPreferences = dashboardData?.preferences;

  useEffect(
    () =>
      subscribeDashboard(
        user.uid,
        (data) => {
          setDashboardData(data);
          setDashboardError("");
        },
        (error) => setDashboardError(error.message || "Không tải được dữ liệu học tập."),
      ),
    [user.uid],
  );

  useEffect(() => {
    activePageRef.current = page;
  }, [page]);

  useEffect(() => {
    let lastTick = Date.now();
    const resetTick = () => {
      lastTick = Date.now();
    };
    const timer = window.setInterval(() => {
      const now = Date.now();
      const elapsed = Math.min(now - lastTick, 5_000);
      lastTick = now;
      if (
        document.visibilityState !== "visible" ||
        !["chat", "summary", "flashcards", "quiz", "library"].includes(activePageRef.current)
      ) {
        return;
      }

      const total = studyElapsedMs.current + elapsed;
      const completedMinutes = Math.floor(total / 60_000);
      studyElapsedMs.current = total % 60_000;
      if (completedMinutes > 0) {
        recordStudyMinute(user.uid, completedMinutes).catch((error) =>
          setDashboardError(error.message || "Không thể ghi nhận thời gian học."),
        );
      }
    }, 1000);
    document.addEventListener("visibilitychange", resetTick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", resetTick);
    };
  }, [user.uid]);

  useEffect(() => {
    const preferences = studyPreferences;
    if (
      !preferences?.reminderEnabled ||
      typeof window.Notification === "undefined" ||
      window.Notification.permission !== "granted" ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(preferences.reminderTime || "")
    ) {
      return undefined;
    }

    const checkReminder = () => {
      const reminderKey = getDueStudyReminderKey(user.uid, preferences.reminderTime);
      if (!reminderKey || reminderKey === lastReminderKey) return;
      try {
        new window.Notification("Đến giờ học rồi!", {
          body: "Mở StudentAI để tiếp tục kế hoạch học tập của bạn.",
          tag: reminderKey,
        });
        setLastReminderKey(reminderKey);
      } catch (error) {
        setLastReminderKey(reminderKey);
        setDashboardError(error.message || "Không thể gửi thông báo nhắc học.");
      }
    };

    checkReminder();
    const timer = window.setInterval(checkReminder, 30_000);
    return () => window.clearInterval(timer);
  }, [
    studyPreferences,
    lastReminderKey,
    user.uid,
  ]);

  const activePage = ["chat", "summary", "flashcards", "quiz", "library", "studyRoom"].includes(page)
    ? page
    : page === "forum" ? "forum" : "dashboard";
  if (activePage === "forum") {
    return (
      <ForumPage
        key={activePage}
        user={user}
        onBack={() => {
          window.history.replaceState({}, "", "/dashboard");
          setPage("dashboard");
        }}
      />
    );
  }
  if (activePage === "library") {
    return <StudyLibrary key={activePage} user={user} onBack={() => setPage("dashboard")} />;
  }
  if (activePage === "studyRoom") {
    const roomId = new URLSearchParams(window.location.search).get("studyRoom");
    return (
      <StudyRoom
        key={`${activePage}:${roomId || ""}`}
        roomId={roomId || ""}
        user={user}
        onBack={() => {
          const url = new URL(window.location.href);
          url.searchParams.delete("studyRoom");
          window.history.replaceState({}, "", url);
          setPage("dashboard");
        }}
      />
    );
  }
  if (activePage !== "dashboard") {
    return (
      <StudyWorkspace
        key={activePage}
        page={activePage}
        user={user}
        weakConcepts={dashboardData?.weakConcepts || []}
        studyPreferences={dashboardData?.preferences || null}
        onUpdateStudyPreferences={(preferences) => saveStudyPreferences(user.uid, preferences)}
        onBack={() => setPage("dashboard")}
      />
    );
  }
  return (
    <Dashboard
      user={user}
      stats={dashboardData?.stats}
      weekly={dashboardData?.weekly}
      dayLabels={dashboardData?.dayLabels}
      goal={dashboardData?.goal}
      activities={dashboardData?.activities}
      streak={dashboardData?.streak}
      dueFlashcards={dashboardData?.dueFlashcards}
      nextReviewAt={dashboardData?.nextReviewAt}
      learningPath={dashboardData?.learningPath}
      todayPlan={dashboardData?.todayPlan}
      concepts={dashboardData?.concepts}
      weakConcepts={dashboardData?.weakConcepts}
      preferences={dashboardData?.preferences}
      typicalStudyHour={dashboardData?.typicalStudyHour}
      summaryChoices={dashboardData?.summaryChoices}
      examPlan={dashboardData?.examPlan}
      examSchedule={dashboardData?.examSchedule}
      loading={!dashboardData && !dashboardError}
      error={dashboardError}
      onNavigate={(href) => {
        if (href === "/forum") window.history.pushState({}, "", "/forum");
        setPage(href.replace("/", "") || "dashboard");
      }}
      onUpdateGoal={(minutes) => saveDailyGoal(user.uid, minutes)}
      onSaveExamPlan={(plan) => saveExamPlan(user.uid, plan)}
      onSavePreferences={(preferences) => saveStudyPreferences(user.uid, preferences)}
      onToggleExamTask={(taskId, completed) =>
        setExamPlanTaskCompleted(user.uid, taskId, completed)
      }
      onCreateStudyRoom={(settings) => createStudyRoom(user.uid, settings)}
      onToggleLearningStep={(summaryId, sectionId, completed) =>
        setLearningPathStepCompleted(user.uid, summaryId, sectionId, completed)
      }
      onLogout={() => logout().catch((error) => setDashboardError(error.message || "Không thể đăng xuất."))}
    />
  );
}

const App = () => {
  // Quản lý trạng thái đăng nhập và trang hiện tại của toàn ứng dụng.
  const hasStudyRoomLink = new URLSearchParams(window.location.search).has("studyRoom");
  const isForumRoute = window.location.pathname.replace(/\/+$/, "") === "/forum";
  const initialPage = hasStudyRoomLink ? "login" : isForumRoute ? "forum" : "welcome";
  const [page, setPage] = useState(initialPage);
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true); // đang kiểm tra đã đăng nhập chưa
  const [authError, setAuthError] = useState("");
  const nextPage = useRef(hasStudyRoomLink ? "studyRoom" : isForumRoute ? "forum" : "dashboard");

  const openLogin = (target = "dashboard") => {
    nextPage.current = target;
    setPage("login");
  };

  // Firebase tự nhớ đăng nhập, kể cả khi tải lại trang
  useEffect(() => {
    // Khôi phục phiên Firebase khi mở lại trang và cập nhật giao diện theo trạng thái.
    return onAuthStateChanged(
      auth,
      (u) => {
        setUser(u);
        setPage(
          u
            ? nextPage.current
            : new URLSearchParams(window.location.search).has("studyRoom")
              ? "login"
              : isForumRoute
                ? "forum"
              : "welcome",
        );
        setChecking(false);
        setAuthError("");
      },
      (error) => {
        setAuthError(error.message || "Không kiểm tra được trạng thái đăng nhập.");
        setChecking(false);
      },
    );
  }, [isForumRoute]);

  useEffect(() => {
    const syncForumRoute = () => {
      const forumRoute = window.location.pathname.replace(/\/+$/, "") === "/forum";
      if (forumRoute) {
        setPage("forum");
      } else if (page === "forum") {
        setPage(user ? "dashboard" : "welcome");
      }
    };
    window.addEventListener("popstate", syncForumRoute);
    return () => window.removeEventListener("popstate", syncForumRoute);
  }, [page, user]);

  if (checking) {
    return (
      <main className="app-loading" role="status" aria-live="polite">
        <div className="app-loading-logo">Student<span>AI</span></div>
        <span className="app-loading-indicator" aria-hidden="true" />
        <p className="app-loading-message">Đang chuẩn bị không gian học tập…</p>
      </main>
    );
  }
  if (authError && !user) {
    return (
      <main className="app-auth-error">
        <div className="app-loading-logo">Student<span>AI</span></div>
        <p role="alert">{authError}</p>
        <button type="button" onClick={() => window.location.reload()}>Thử lại</button>
      </main>
    );
  }

  // Đã đăng nhập: hiện Dashboard
  if (user) {
    return <AuthenticatedApp key={user.uid} user={user} page={page} setPage={setPage} />;
  }

  if (page === "login") {
    return (
      <Login
        onBack={() => setPage("welcome")}
        onGoogle={loginWithGoogle}
        onResetPassword={resetPassword}
        onSubmit={({ mode, name, email, password }) =>
          mode === "register" ? registerWithEmail(name, email, password) : loginWithEmail(email, password)
        }
      />
    );
  }

  if (page === "forum") {
    return (
      <ForumPage
        user={null}
        onBack={() => {
          window.history.replaceState({}, "", "/");
          setPage("welcome");
        }}
      />
    );
  }

  const openFeature = (target) => {
    if (target === "forum") {
      window.history.pushState({}, "", "/forum");
      setPage("forum");
      return;
    }
    openLogin(target);
  };

  return (
    <div>
      <Header onLogin={() => openLogin()} onStart={() => openLogin()} />
      <Welcome onStart={() => openLogin()} onFeature={openFeature} />
    </div>
  );
};

export default App;