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

export default function Dashboard({
  user = { name: "Bạn", email: "" },
  stats = EMPTY_STATS,
  weekly = [0, 0, 0, 0, 0, 0, 0],
  dayLabels = DAY_LABELS,
  goal = { done: 0, target: 120 },
  activities = [],
  streak = 0,
  loading = false,
  error = "",
  onLogout,
  onNavigate,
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

  const max = Math.max(...weekly, 1);
  const todayIdx = weekly.length - 1;
  const pct = goal.target > 0 ? Math.min(100, Math.round((goal.done / goal.target) * 100)) : 0;
  const unavailable = !loading && Boolean(error);
  const R = 46;
  const C = 2 * Math.PI * R;

  return (
    <div className="db">
      <style>{CSS}</style>

      {/* Thanh trên cùng */}
      <header className="db-top">
        <div className="db-logo">
          Study<span>AI</span>
        </div>
        <a
          href="/library"
          className="db-library-link"
          onClick={go("/library")}
          aria-label="Mở thư viện học tập"
        >
          <DashboardIcon name="library" />
          <span>Thư viện</span>
        </a>
        <div className="db-user">
          <span className="db-avatar">{initials(displayName)}</span>
          <span className="db-user-name">{displayName}</span>
          {onLogout && (
            <button type="button" className="db-logout" onClick={onLogout}>
              Đăng xuất
            </button>
          )}
        </div>
      </header>

      <main className="db-main">
        {/* Lời chào */}
        <section className="db-hero">
          <div>
            <p className="db-hello">{greeting()} <DashboardIcon name="sparkle" className="db-hello-icon" /></p>
            <h1>
              {firstName}, hôm nay <span>học gì</span> nào?
            </h1>
            <p className="db-hero-sub">Duy trì thói quen mỗi ngày một chút, kết quả sẽ đến.</p>
          </div>
          <div className="db-streak" title="Số ngày học liên tiếp">
            <DashboardIcon name="flame" className="db-fire" />
            <strong>{streak}</strong>
            <small>ngày liên tiếp</small>
          </div>
        </section>

        {error && <p className="db-error" role="alert">{error}</p>}

        {/* Thẻ thống kê */}
        <section className="db-stats">
          {stats.map((s) => (
            <div key={s.label} className="db-stat">
              <span className="db-stat-icon"><DashboardIcon name={s.icon} /></span>
              <div className="db-stat-value">{loading || unavailable ? "—" : s.value}</div>
              <div className="db-stat-label">{s.label}</div>
              <div className="db-stat-note">
                {loading ? "Đang tải dữ liệu của bạn…" : unavailable ? "Dữ liệu chưa khả dụng." : s.note}
              </div>
            </div>
          ))}
        </section>

        {/* Biểu đồ + mục tiêu */}
        <section className="db-row">
          <div className="db-panel db-chart">
            <h2>Thời gian học 7 ngày qua</h2>
            <div className="db-bars" role="img" aria-label="Biểu đồ số phút học mỗi ngày trong tuần">
              {weekly.map((m, i) => (
                <div key={i} className="db-bar-col">
                  <span className="db-bar-val">{loading || unavailable ? "—" : `${m}p`}</span>
                  <div className="db-bar-track">
                    <div
                      className={"db-bar" + (i === todayIdx ? " is-today" : "") + (m === 0 ? " is-empty" : "")}
                      style={{ height: `${m === 0 ? 0 : (m / max) * 100}%` }}
                    />
                  </div>
                  <span className={"db-bar-day" + (i === todayIdx ? " is-today" : "")}>{dayLabels[i] || DAY_LABELS[i]}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="db-panel db-goal">
            <h2>Mục tiêu hôm nay</h2>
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
                  ? "Bắt đầu học để ghi nhận tiến độ hôm nay."
                  : `Còn ${goal.target - goal.done} phút nữa là đạt mục tiêu.`}
            </p>
          </div>
        </section>

        {/* Lối tắt */}
        <section>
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

        {/* Hoạt động gần đây */}
        <section className="db-panel">
          <h2>Hoạt động gần đây</h2>
          {activities.length ? (
            <ul className="db-activity">
              {activities.map((a, i) => (
                <li key={i}>
                  <span className="db-act-icon"><DashboardIcon name={a.icon} /></span>
                  <span className="db-act-text">{a.text}</span>
                  <span className="db-act-time">{a.time}</span>
                </li>
              ))}
            </ul>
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
.db-goal h2 { align-self: flex-start; }
.db-ring { position: relative; width: 150px; height: 150px; }
.db-ring-text {
  position: absolute; inset: 0;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
}
.db-ring-text strong { font-size: 32px; }
.db-ring-text small { color: #aab3d6; font-size: 12.5px; }
.db-goal-note { margin: 14px 0 0; color: #aab3d6; font-size: 14px; line-height: 1.5; }

/* Lối tắt */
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
  .db-row { grid-template-columns: 1fr; }
}
@media (max-width: 560px) {
  .db-user-name { display: none; }
  .db-library-link { gap: 0; padding: 9px; }
  .db-library-link span { display: none; }
  .db-hero { flex-direction: column; align-items: flex-start; padding: 22px; }
  .db-shortcuts { grid-template-columns: 1fr; }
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
`;