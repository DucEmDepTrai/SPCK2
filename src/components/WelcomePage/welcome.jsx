const FEATURES = [
  { icon: "💬", title: "AI Chat", desc: "Hỏi đáp với gia sư AI bất cứ lúc nào.", href: "/chat" },
  { icon: "📄", title: "Tóm tắt tài liệu", desc: "Tải PDF lên, nhận ý chính trong vài giây.", href: "/summary" },
  { icon: "🗂️", title: "Flashcard", desc: "Tạo thẻ ghi nhớ và ôn tập mỗi ngày.", href: "/flashcards" },
  { icon: "📝", title: "Quiz", desc: "Luyện đề trắc nghiệm do AI tạo riêng cho bạn.", href: "/quiz" },
];

// Trang giới thiệu các chức năng và chuyển người dùng sang đúng màn hình học.
export default function Welcome({ name = "bạn", onStart, onFeature }) {
  // Nếu có onStart thì gọi nó, nếu không thì chuyển sang đường dẫn /login
  const handleStart = (e) => {
    if (onStart) {
      e.preventDefault();
      onStart();
    }
  };

  return (
    <section className="wl">
      <style>{CSS}</style>

      <div className="wl-hero">
        <span className="wl-badge">👋 Xin chào, {name}</span>

        <h1 className="wl-title">
          Học nhàn hơn, nhớ lâu hơn
          <br />
          cùng <span>AI</span>{" "}
          <svg className="wl-rocket" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id="wl-rocket-gradient" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#a5b4fc" />
                <stop offset="100%" stopColor="#f0abfc" />
              </linearGradient>
            </defs>
            <path d="M12.5 15.5 8.5 11.5" />
            <path d="M5.2 14.8c-1.8 1.5-2.2 5-2.2 5s3.5-.4 5-2.2" />
            <path d="M9 10.5C10.8 6.4 15 3.2 21 3c-.2 6-3.4 10.2-7.5 12" />
            <circle cx="15.5" cy="8.5" r="1.25" />
            <path d="m7.5 12.5-2 .5a2 2 0 0 0-1.4 1.1L3 17l4-.8m4.5.3-.5 2a2 2 0 0 1-1.1 1.4L7 21l.8-4" />
          </svg>
        </h1>

        <p className="wl-sub">
          Tài liệu của bạn, bài giảng của bạn, đề thi của bạn.{" "}
          <br />
          StudyAI biến chúng thành kế hoạch ôn tập riêng{" "}
          <br />
          để bạn tự tin bước vào ngày thi.
        </p>

        <div className="wl-cta">
          <a href="/login" className="wl-btn wl-btn--primary" onClick={handleStart}>
            Bắt đầu học ngay →
          </a>
          <a href="#wl-features" className="wl-btn wl-btn--ghost">
            Xem chức năng
          </a>
        </div>
      </div>

      <div className="wl-grid" id="wl-features">
        {FEATURES.map((f) => (
          <a
            key={f.href}
            href={f.href}
            className="wl-card"
            onClick={(event) => {
              if (onFeature) {
                event.preventDefault();
                onFeature(f.href.slice(1));
              }
            }}
          >
            <span className="wl-icon">{f.icon}</span>
            <h3>{f.title}</h3>
            <p>{f.desc}</p>
          </a>
        ))}
      </div>
    </section>
  );
}

const CSS = `
.wl {
  position: relative;
  overflow: hidden;
  min-height: 100vh;
  padding: 80px 16px 64px;
  background:
    radial-gradient(ellipse at 50% -10%, #2a2f6b 0%, transparent 55%),
    radial-gradient(ellipse at 90% 100%, #3b1d5e 0%, transparent 45%),
    #0a0d1a;
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  color: #fff;
  box-sizing: border-box;
}
.wl *, .wl *::before, .wl *::after { box-sizing: border-box; }

/* Bầu trời sao */
.wl::before, .wl::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-repeat: repeat;
}
.wl::before {
  background-image:
    radial-gradient(1.5px 1.5px at 20px 30px, #fff, transparent),
    radial-gradient(1px 1px at 90px 120px, #c7d2fe, transparent),
    radial-gradient(1.5px 1.5px at 160px 60px, #fff, transparent),
    radial-gradient(1px 1px at 230px 180px, #fff, transparent),
    radial-gradient(1px 1px at 50px 200px, #e0e7ff, transparent);
  background-size: 260px 230px;
  opacity: 0.75;
  animation: wl-twinkle 4s ease-in-out infinite alternate;
}
.wl::after {
  background-image:
    radial-gradient(1px 1px at 40px 70px, #fff, transparent),
    radial-gradient(1.5px 1.5px at 130px 160px, #fbcfe8, transparent),
    radial-gradient(1px 1px at 210px 20px, #fff, transparent);
  background-size: 310px 270px;
  opacity: 0.5;
  animation: wl-twinkle 6s ease-in-out infinite alternate-reverse;
}
@keyframes wl-twinkle {
  from { opacity: 0.25; }
  to { opacity: 0.85; }
}

.wl-hero, .wl-grid { position: relative; z-index: 1; }

.wl-hero {
  max-width: 820px;
  margin: 0 auto;
  text-align: center;
}
.wl-badge {
  display: inline-block;
  padding: 7px 16px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: #c7d2fe;
  font-size: 14px;
  font-weight: 500;
}
.wl-title {
  margin: 22px 0 18px;
  font-size: clamp(34px, 7vw, 64px);
  line-height: 1.15;
  font-weight: 800;
  letter-spacing: -0.02em;
}
.wl-title span {
  background: linear-gradient(90deg, #818cf8, #f472b6);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.wl-rocket {
  display: inline-block;
  width: 0.78em;
  height: 0.78em;
  margin-left: 4px;
  vertical-align: -0.04em;
  stroke: url(#wl-rocket-gradient);
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
  filter: drop-shadow(0 5px 12px rgba(129, 140, 248, 0.28));
}
.wl-sub {
  margin: 0 auto;
  max-width: 560px;
  color: #9aa4c7;
  font-size: clamp(15px, 2.4vw, 18px);
  line-height: 1.7;
}

.wl-cta {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px;
  margin-top: 32px;
}
.wl-btn {
  padding: 14px 28px;
  border-radius: 999px;
  font-size: 16px;
  font-weight: 600;
  text-decoration: none;
  transition: transform 0.15s, box-shadow 0.15s, background 0.15s;
}
.wl-btn:hover { transform: translateY(-2px); }
.wl-btn--primary {
  color: #fff;
  background: linear-gradient(135deg, #6366f1, #a855f7 60%, #ec4899);
  box-shadow: 0 10px 30px rgba(139, 92, 246, 0.45);
}
.wl-btn--primary:hover { box-shadow: 0 14px 36px rgba(139, 92, 246, 0.6); }
.wl-btn--ghost {
  color: #e0e7ff;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.18);
}
.wl-btn--ghost:hover { background: rgba(255, 255, 255, 0.12); }

.wl-grid {
  max-width: 1000px;
  margin: 72px auto 0;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}
.wl-card {
  display: block;
  padding: 22px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 16px;
  backdrop-filter: blur(6px);
  text-decoration: none;
  color: inherit;
  transition: transform 0.15s, border-color 0.15s, background 0.15s;
}
.wl-card:hover {
  transform: translateY(-4px);
  background: rgba(255, 255, 255, 0.09);
  border-color: rgba(165, 180, 252, 0.5);
}
.wl-icon {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: rgba(129, 140, 248, 0.18);
  font-size: 22px;
}
.wl-card h3 { margin: 14px 0 6px; font-size: 17px; }
.wl-card p { margin: 0; color: #9aa4c7; font-size: 14px; line-height: 1.5; }

@media (max-width: 900px) { .wl-grid { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 520px) {
  .wl { padding-top: 48px; }
  .wl-grid { grid-template-columns: 1fr; margin-top: 48px; }
  .wl-sub br { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .wl::before, .wl::after { animation: none; }
}
`;