import { useState } from "react";
import "./header.css";

const LINKS = [
  { href: "/", label: "Tổng quan" },
  { href: "/chat", label: "AI Chat" },
  { href: "/summary", label: "Tóm tắt" },
  { href: "/flashcards", label: "Flashcard" },
  { href: "/quiz", label: "Quiz" },
];

// Thanh điều hướng landing page; onFeature để App đổi trang mà không tải lại web.
export default function Header({ onFeature }) {
  const [open, setOpen] = useState(false);

  return (
    <header className="header">
      <div className="header-inner">
        <a href="/" className="header-logo">
          Student<span>AI</span>
        </a>

        <nav className={open ? "header-nav open" : "header-nav"}>
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={(event) => {
                if (link.href !== "/" && onFeature) {
                  event.preventDefault();
                  setOpen(false);
                  onFeature(link.href.slice(1));
                }
              }}
            >
              {link.label}
            </a>
          ))}
        </nav>

        <button className="header-btn" onClick={() => setOpen(!open)} aria-label="Mở menu">
          {open ? "✕" : "☰"}
        </button>
      </div>
    </header>
  );
}