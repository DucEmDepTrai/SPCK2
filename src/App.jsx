import { useEffect, useRef, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import Header from "./components/WelcomePage/header";
import Welcome from "./components/WelcomePage/welcome";
import Login from "./components/WelcomePage/login";
import Dashboard from "./components/Dashboard/dashboard";
import StudyWorkspace from "./components/StudyWorkspace";
import StudyLibrary from "./components/StudyLibrary";
import { saveDailyGoal, setLearningPathStepCompleted, subscribeDashboard } from "./db";
import { auth, loginWithGoogle, loginWithEmail, registerWithEmail, logout } from "./firebase";

// Chọn nội dung sau đăng nhập và đăng ký lắng nghe dữ liệu Dashboard.
function AuthenticatedApp({ user, page, setPage }) {
  const [dashboardData, setDashboardData] = useState(null);
  const [dashboardError, setDashboardError] = useState("");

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

  const activePage = ["chat", "summary", "flashcards", "quiz", "library"].includes(page) ? page : "dashboard";
  if (activePage === "library") {
    return <StudyLibrary key={activePage} user={user} onBack={() => setPage("dashboard")} />;
  }
  if (activePage !== "dashboard") {
    return <StudyWorkspace key={activePage} page={activePage} user={user} onBack={() => setPage("dashboard")} />;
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
      loading={!dashboardData && !dashboardError}
      error={dashboardError}
      onNavigate={(href) => setPage(href.replace("/", "") || "dashboard")}
      onUpdateGoal={(minutes) => saveDailyGoal(user.uid, minutes)}
      onToggleLearningStep={(summaryId, sectionId, completed) =>
        setLearningPathStepCompleted(user.uid, summaryId, sectionId, completed)
      }
      onLogout={() => logout().catch((error) => setDashboardError(error.message || "Không thể đăng xuất."))}
    />
  );
}

const App = () => {
  // Quản lý trạng thái đăng nhập và trang hiện tại của toàn ứng dụng.
  const [page, setPage] = useState("welcome"); // "welcome" hoặc "login"
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true); // đang kiểm tra đã đăng nhập chưa
  const [authError, setAuthError] = useState("");
  const nextPage = useRef("dashboard");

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
        setPage(u ? nextPage.current : "welcome");
        setChecking(false);
        setAuthError("");
      },
      (error) => {
        setAuthError(error.message || "Không kiểm tra được trạng thái đăng nhập.");
        setChecking(false);
      },
    );
  }, []);

  if (checking) return null;
  if (authError && !user) return <p role="alert">{authError}</p>;

  // Đã đăng nhập: hiện Dashboard
  if (user) {
    return <AuthenticatedApp key={user.uid} user={user} page={page} setPage={setPage} />;
  }

  if (page === "login") {
    return (
      <Login
        onBack={() => setPage("welcome")}
        onGoogle={loginWithGoogle}
        onSubmit={({ mode, name, email, password }) =>
          mode === "register" ? registerWithEmail(name, email, password) : loginWithEmail(email, password)
        }
      />
    );
  }

  return (
    <div>
      <Header onFeature={openLogin} />
      <main>
        <Welcome onStart={() => openLogin()} onFeature={openLogin} />
      </main>
    </div>
  );
};

export default App;