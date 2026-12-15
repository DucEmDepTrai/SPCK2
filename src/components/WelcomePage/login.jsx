import { useState } from "react";

// Biểu mẫu đăng nhập/đăng ký; việc xác thực thật được truyền vào qua props.
export default function Login({ onBack, onSubmit, onGoogle, onResetPassword }) {
  const [mode, setMode] = useState("login"); // "login" | "register"
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  const isRegister = mode === "register";

  const change = (field) => (e) => {
    setForm({ ...form, [field]: e.target.value });
    setError("");
  };

  const switchMode = () => {
    setMode(isRegister ? "login" : "register");
    setError("");
    setNotice("");
  };

  const handleSubmit = async (e) => {
    // Kiểm tra dữ liệu cơ bản trước khi gọi hàm đăng nhập hoặc tạo tài khoản.
    e.preventDefault();
    setNotice("");

    if (isRegister && !form.name.trim()) return setError("Vui lòng nhập họ tên.");
    if (!/^\S+@\S+\.\S+$/.test(form.email)) return setError("Email chưa đúng định dạng.");
    if (form.password.length < 6) return setError("Mật khẩu cần ít nhất 6 ký tự.");

    if (!onSubmit) {
      setNotice("Giao diện đã sẵn sàng. Truyền hàm onSubmit để nối với đăng nhập thật.");
      return;
    }

    try {
      setLoading(true);
      await onSubmit({ mode, ...form });
    } catch (err) {
      setError(err?.message || "Có lỗi xảy ra, vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    // Ủy quyền luồng đăng nhập Google cho Firebase thông qua callback.
    setNotice("");
    if (!onGoogle) {
      setError("Chưa thể đăng nhập bằng Google lúc này, bạn thử lại hoặc dùng email nhé.");
      return;
    }
    try {
      setLoading(true);
      await onGoogle();
    } catch (err) {
      setError(err?.message || "Không đăng nhập được bằng Google.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    setNotice("");
    setError("");
    if (!/^\S+@\S+\.\S+$/.test(form.email)) {
      setError("Nhập email hợp lệ để nhận liên kết đặt lại mật khẩu.");
      return;
    }
    if (!onResetPassword) {
      setError("Chưa thể gửi email đặt lại mật khẩu lúc này.");
      return;
    }
    try {
      setLoading(true);
      await onResetPassword(form.email);
      setNotice("Nếu email này đã đăng ký, bạn sẽ nhận được hướng dẫn đặt lại mật khẩu.");
    } catch (err) {
      setError(err?.message || "Không gửi được email đặt lại mật khẩu, vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="lg">
      <style>{CSS}</style>

      {onBack && (
        <button type="button" className="lg-back" onClick={onBack}>
          ← Trang chủ
        </button>
      )}

      <div className="lg-card">
        <div className="lg-logo">
          Student<span>AI</span>
        </div>
        <h1>{isRegister ? "Tạo tài khoản" : "Chào mừng trở lại"}</h1>
        <p className="lg-desc">
          {isRegister ? "Đăng ký miễn phí để bắt đầu học cùng AI." : "Đăng nhập để tiếp tục hành trình học tập."}
        </p>

        <button type="button" className="lg-google" onClick={handleGoogle} disabled={loading}>
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.5 5.8c4.4-4.1 6.8-10.1 6.8-17.2z" />
            <path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-2.9-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z" />
            <path fill="#34A853" d="M24 48c6.3 0 11.6-2.1 15.5-5.7l-7.5-5.8c-2.1 1.4-4.8 2.3-8 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
          </svg>
          Tiếp tục với Google
        </button>

        <div className="lg-or">
          <span>hoặc</span>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          {isRegister && (
            <label>
              Họ tên
              <input type="text" value={form.name} onChange={change("name")} placeholder="Nguyễn Văn A" autoComplete="name" />
            </label>
          )}

          <label>
            Email
            <input type="email" value={form.email} onChange={change("email")} placeholder="ban@example.com" autoComplete="email" />
          </label>

          <label>
            Mật khẩu
            <div className="lg-pw">
              <input
                type={showPw ? "text" : "password"}
                value={form.password}
                onChange={change("password")}
                placeholder="Ít nhất 6 ký tự"
                autoComplete={isRegister ? "new-password" : "current-password"}
              />
              <button type="button" onClick={() => setShowPw(!showPw)} aria-label={showPw ? "Ẩn mật khẩu" : "Hiện mật khẩu"}>
                {showPw ? "Ẩn" : "Hiện"}
              </button>
            </div>
          </label>

          {!isRegister && (
            <button type="button" className="lg-forgot" onClick={handleResetPassword} disabled={loading}>
              Quên mật khẩu?
            </button>
          )}

          {error && <p className="lg-error" role="alert">{error}</p>}
          {notice && <p className="lg-notice">{notice}</p>}

          <button type="submit" className="lg-submit" disabled={loading}>
            {loading ? "Đang xử lý..." : isRegister ? "Đăng ký" : "Đăng nhập"}
          </button>
        </form>

        <p className="lg-switch">
          {isRegister ? "Đã có tài khoản?" : "Chưa có tài khoản?"}{" "}
          <button type="button" onClick={switchMode}>
            {isRegister ? "Đăng nhập" : "Đăng ký ngay"}
          </button>
        </p>
      </div>
    </section>
  );
}

const CSS = `
.lg {
  position: relative;
  overflow: hidden;
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 48px 16px;
  background:
    radial-gradient(ellipse at 50% -10%, #2a2f6b 0%, transparent 55%),
    radial-gradient(ellipse at 90% 100%, #3b1d5e 0%, transparent 45%),
    #0a0d1a;
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  color: #fff;
  box-sizing: border-box;
}
.lg *, .lg *::before, .lg *::after { box-sizing: border-box; }

.lg::before {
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
  opacity: 0.6;
  animation: lg-twinkle 4s ease-in-out infinite alternate;
}
@keyframes lg-twinkle { from { opacity: 0.25; } to { opacity: 0.8; } }

.lg-back {
  position: absolute;
  top: 20px;
  left: 20px;
  z-index: 2;
  padding: 8px 14px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.06);
  color: #c7d2fe;
  font: inherit;
  font-size: 14px;
  cursor: pointer;
}
.lg-back:hover { background: rgba(255, 255, 255, 0.12); }

.lg-card {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 420px;
  padding: 36px 32px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 20px;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
}

.lg-logo { font-size: 20px; font-weight: 600; }
.lg-logo span { color: #818cf8; font-weight: 800; }
.lg-card h1 { margin: 18px 0 6px; font-size: 26px; font-weight: 800; }
.lg-desc { margin: 0 0 22px; color: #9aa4c7; font-size: 14.5px; line-height: 1.5; }

.lg-google {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 12px;
  border: 0;
  border-radius: 12px;
  background: #fff;
  color: #1f2937;
  font: inherit;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
}
.lg-google:hover { background: #f3f4f6; }
.lg-google:disabled { opacity: 0.6; cursor: default; }

.lg-or {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 20px 0;
  color: #7a85ab;
  font-size: 13px;
}
.lg-or::before, .lg-or::after { content: ""; flex: 1; height: 1px; background: rgba(255, 255, 255, 0.12); }

.lg form label {
  display: block;
  margin-bottom: 14px;
  color: #c7d2fe;
  font-size: 13.5px;
  font-weight: 500;
}
.lg form input {
  display: block;
  width: 100%;
  margin-top: 6px;
  padding: 12px 14px;
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 12px;
  background: rgba(10, 13, 26, 0.6);
  color: #fff;
  font: inherit;
  font-size: 15px;
  outline: none;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.lg form input::placeholder { color: #6b7599; }
.lg form input:focus { border-color: #818cf8; box-shadow: 0 0 0 3px rgba(129, 140, 248, 0.25); }

.lg-pw { position: relative; }
.lg-pw input { padding-right: 64px; }
.lg-pw button {
  position: absolute;
  right: 8px;
  top: calc(50% + 3px);
  transform: translateY(-50%);
  padding: 6px 10px;
  border: 0;
  background: transparent;
  color: #a5b4fc;
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}

.lg-forgot {
  display: inline-block;
  margin: -4px 0 14px;
  padding: 0;
  border: 0;
  background: none;
  color: #a5b4fc;
  font: inherit;
  font-size: 13.5px;
  text-decoration: none;
  cursor: pointer;
}
.lg-forgot:hover { text-decoration: underline; }
.lg-forgot:disabled { opacity: 0.6; cursor: default; }

.lg-error, .lg-notice {
  margin: 0 0 14px;
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 13.5px;
  line-height: 1.5;
}
.lg-error { background: rgba(248, 113, 113, 0.14); color: #fca5a5; }
.lg-notice { background: rgba(129, 140, 248, 0.16); color: #c7d2fe; }

.lg-submit {
  width: 100%;
  padding: 13px;
  border: 0;
  border-radius: 12px;
  background: linear-gradient(135deg, #6366f1, #a855f7 60%, #ec4899);
  box-shadow: 0 10px 28px rgba(139, 92, 246, 0.4);
  color: #fff;
  font: inherit;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.15s, opacity 0.15s;
}
.lg-submit:hover { transform: translateY(-1px); }
.lg-submit:disabled { opacity: 0.6; cursor: default; transform: none; }

.lg-switch { margin: 20px 0 0; text-align: center; color: #9aa4c7; font-size: 14px; }
.lg-switch button {
  padding: 0;
  border: 0;
  background: none;
  color: #a5b4fc;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.lg-switch button:hover { text-decoration: underline; }

@media (max-width: 480px) { .lg-card { padding: 28px 20px; } }
@media (prefers-reduced-motion: reduce) { .lg::before { animation: none; } }
`;