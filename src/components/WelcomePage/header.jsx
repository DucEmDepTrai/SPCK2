import { useState } from "react";
import "./header.css";

const LINKS = [
  { href: "#features", label: "Tính năng" },
  { href: "#how-it-works", label: "Cách hoạt động" },
  { href: "#faq", label: "Câu hỏi thường gặp" },
];

export default function Header({ onLogin, onStart }) {
  const [open, setOpen] = useState(false);

  const closeMenu = () => setOpen(false);

  return (
    <header className="header">
      <div className="header-inner">
        <a href="/" className="header-logo" onClick={closeMenu} aria-label="StudentAI, trang chủ">
          Student<span>AI</span>
        </a>

        <div className={`header-menu${open ? " open" : ""}`} id="primary-navigation">
          <nav className="header-nav" aria-label="Điều hướng chính">
            {LINKS.map((link) => (
              <a key={link.href} href={link.href} onClick={closeMenu}>
                {link.label}
              </a>
            ))}
          </nav>
          <div className="header-actions">
            <button type="button" className="header-login" onClick={() => { closeMenu(); onLogin(); }}>
              Đăng nhập
            </button>
            <button type="button" className="header-cta" onClick={() => { closeMenu(); onStart(); }}>
              Dùng thử miễn phí
            </button>
          </div>
        </div>

        <button
          className="header-toggle"
          type="button"
          onClick={() => setOpen((current) => !current)}
          aria-label={open ? "Đóng menu" : "Mở menu"}
          aria-expanded={open}
          aria-controls="primary-navigation"
        >
          <span aria-hidden="true">{open ? "✕" : "☰"}</span>
        </button>
      </div>
    </header>
  );
}
