import "./welcome.css";

const FEATURES = [
  {
    icon: "✦",
    title: "Gia sư AI",
    desc: "Hỏi bất cứ lúc nào, nhận giải thích dựa trên tài liệu bạn đang học.",
    href: "/chat",
    tone: "violet",
  },
  {
    icon: "▤",
    title: "Tóm tắt tài liệu",
    desc: "Nắm ý chính của giáo trình dài chỉ trong vài phút.",
    href: "/summary",
    tone: "blue",
  },
  {
    icon: "▧",
    title: "Flashcard nhắc ôn",
    desc: "Tạo thẻ ghi nhớ và ôn lại kiến thức theo lịch.",
    href: "/flashcards",
    tone: "pink",
  },
  {
    icon: "✓",
    title: "Quiz",
    desc: "Luyện trắc nghiệm được tạo riêng theo nội dung bài học.",
    href: "/quiz",
    tone: "amber",
  },
  {
    icon: "💬",
    title: "Diễn đàn học tập",
    desc: "Đặt câu hỏi, chia sẻ mẹo học và cùng bạn bè tiến bộ.",
    href: "/forum",
    tone: "blue",
  },
];

const STEPS = [
  { number: "01", title: "Thêm tài liệu", desc: "Tải PDF, DOCX, PPTX, TXT hoặc dán nội dung bài học." },
  { number: "02", title: "Học cùng AI", desc: "Tạo bản tóm tắt, flashcard và quiz từ nội dung của bạn." },
  { number: "03", title: "Ôn tập đều đặn", desc: "Theo dõi tiến độ, ôn thẻ đến hạn và duy trì streak mỗi ngày." },
];

const QUESTIONS = [
  {
    question: "StudentAI có miễn phí không?",
    answer: "Bạn có thể bắt đầu sử dụng miễn phí. Các tính năng AI có thể phụ thuộc vào hạn mức dịch vụ hiện tại.",
  },
  {
    question: "Tài liệu tải lên có riêng tư không?",
    answer:
      "Tài liệu được gắn với tài khoản để bạn quản lý. Nội dung được gửi đến Google Gemini khi bạn yêu cầu AI xử lý. Không tải lên thông tin nhạy cảm; quyền truy cập còn phụ thuộc vào cấu hình Firebase của ứng dụng.",
  },
  {
    question: "StudentAI hỗ trợ tệp nào và giới hạn ra sao?",
    answer:
      "Ứng dụng hiện hỗ trợ PDF, DOCX, PPTX và TXT. Mỗi tệp tối đa 25 MB; chưa có giới hạn theo số trang được công bố.",
  },
  {
    question: "Câu trả lời của AI có luôn chính xác không?",
    answer: "AI có thể nhầm lẫn hoặc bỏ sót ý. Hãy đối chiếu nội dung quan trọng với tài liệu gốc.",
  },
  {
    question: "Có thể học trên điện thoại không?",
    answer: "Có. Giao diện được thiết kế để dùng trên cả điện thoại, máy tính bảng và máy tính.",
  },
];

export default function Welcome({ onStart, onFeature }) {
  const handleStart = (event) => {
    if (onStart) {
      event.preventDefault();
      onStart();
    }
  };

  const handleFeature = (href) => (event) => {
    if (onFeature) {
      event.preventDefault();
      onFeature(href.slice(1));
    }
  };

  return (
    <div className="wl" id="top">
      <main>
        <section className="wl-hero" aria-labelledby="wl-title">
          <div className="wl-hero-copy">
            <span className="wl-badge"><span aria-hidden="true">✦</span> Bắt đầu miễn phí · Đăng nhập bằng Google</span>
            <h1 className="wl-title" id="wl-title">
              Học nhàn hơn,
              <br />
              <span>nhớ lâu hơn</span> cùng AI
            </h1>
            <p className="wl-sub">
              Tải giáo trình hoặc bài giảng lên. StudentAI tóm tắt ý chính, tạo flashcard và quiz, rồi giúp bạn ôn đúng lúc.
              Dành cho học sinh, sinh viên đang ôn thi.
            </p>
            <div className="wl-cta">
              <a href="/login" className="wl-btn wl-btn--primary" onClick={handleStart}>
                Dùng thử miễn phí <span aria-hidden="true">→</span>
              </a>
              <a href="#how-it-works" className="wl-btn wl-btn--ghost">
                Xem cách hoạt động
              </a>
            </div>
            <p className="wl-reassurance">
              <span aria-hidden="true">✓</span> Đăng nhập bằng Google, chưa đến 10 giây
            </p>
          </div>

          <div className="wl-preview" aria-label="Minh họa giao diện học tập StudentAI">
            <div className="wl-window">
              <div className="wl-window-bar">
                <span className="wl-window-dots" aria-hidden="true"><i /><i /><i /></span>
                <span className="wl-window-label">StudentAI · Không gian học tập</span>
                <span className="wl-window-avatar">A</span>
              </div>
              <div className="wl-app-layout">
                <aside className="wl-sidebar" aria-hidden="true">
                  <span className="wl-sidebar-brand">S<span>AI</span></span>
                  <span className="wl-side-item is-active">◫ <b>Thư viện</b></span>
                  <span className="wl-side-item">✦ <b>Gia sư AI</b></span>
                  <span className="wl-side-item">▧ <b>Flashcard</b></span>
                  <span className="wl-side-item">✓ <b>Quiz</b></span>
                  <span className="wl-sidebar-bottom">☼ <b>Tiến độ</b></span>
                </aside>
                <div className="wl-dashboard">
                  <div className="wl-preview-heading">
                    <div><small>THỨ HAI · PHIÊN HỌC CỦA BẠN</small><strong>Chào bạn, sẵn sàng học chưa?</strong></div>
                    <span className="wl-streak">🔥 3 ngày</span>
                  </div>
                  <div className="wl-preview-stats">
                    <div><small>THỜI GIAN HỌC</small><strong>45 <em>phút</em></strong><span>↑ Hôm nay</span></div>
                    <div><small>THẺ ĐẾN HẠN</small><strong>12 <em>thẻ</em></strong><span>Ôn để nhớ lâu</span></div>
                    <div><small>MỤC TIÊU</small><strong>75<em>%</em></strong><span>Tiếp tục nhé!</span></div>
                  </div>
                  <div className="wl-preview-content">
                    <div className="wl-preview-panel">
                      <div className="wl-panel-title"><strong>Tiếp tục học</strong><span>Tuần này</span></div>
                      <div className="wl-study-row"><span className="wl-study-icon">▤</span><span><b>Sinh học tế bào</b><small>Tóm tắt · 8 phút đọc</small></span><i>→</i></div>
                      <div className="wl-study-row"><span className="wl-study-icon is-pink">▧</span><span><b>Ôn flashcard</b><small>12 thẻ đang chờ bạn</small></span><i>→</i></div>
                      <div className="wl-chart" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /></div>
                    </div>
                    <div className="wl-preview-note">
                      <span className="wl-note-spark">✦</span>
                      <small>GỢI Ý TỪ STUDENTAI</small>
                      <strong>Ôn lại phần “Năng lượng tế bào”</strong>
                      <p>Bạn có 4 thẻ đến hạn trong chủ đề này.</p>
                      <span className="wl-note-link">Bắt đầu ôn tập <b>→</b></span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <p className="wl-preview-caption">Minh họa giao diện và dữ liệu ví dụ</p>
          </div>
        </section>

        <section className="wl-section wl-features" id="features" aria-labelledby="features-title">
          <div className="wl-section-heading">
            <span className="wl-eyebrow">MỘT NƠI CHO CẢ HÀNH TRÌNH HỌC</span>
            <h2 id="features-title">Ít học vẹt hơn. <span>Học chủ động hơn.</span></h2>
            <p>Công cụ học tập tập trung vào tài liệu và mục tiêu của chính bạn.</p>
          </div>
          <div className="wl-feature-grid">
            {FEATURES.map((feature) => (
              <a
                key={feature.href}
                href={feature.href}
                className="wl-card"
                onClick={handleFeature(feature.href)}
              >
                <span className={`wl-icon wl-icon--${feature.tone}`} aria-hidden="true">{feature.icon}</span>
                <h3>{feature.title}</h3>
                <p>{feature.desc}</p>
                <span className="wl-card-link">Khám phá <span aria-hidden="true">→</span></span>
              </a>
            ))}
          </div>
        </section>

        <section className="wl-section wl-process" id="how-it-works" aria-labelledby="process-title">
          <div className="wl-section-heading">
            <span className="wl-eyebrow">BẮT ĐẦU THẬT ĐƠN GIẢN</span>
            <h2 id="process-title">Từ tài liệu đến <span>buổi ôn tập</span></h2>
            <p>Ba bước để biến bài học thành một kế hoạch ôn tập dễ theo.</p>
          </div>
          <ol className="wl-step-grid">
            {STEPS.map((step) => (
              <li className="wl-step" key={step.number}>
                <span className="wl-step-number">{step.number}</span>
                <h3>{step.title}</h3>
                <p>{step.desc}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="wl-friends" aria-labelledby="friends-title">
          <div className="wl-friends-art" aria-hidden="true">
            <span>✦</span><span>✦</span><div>👩🏻‍🎓<b>👨🏻‍🎓</b></div>
            <i>STUDY ROOM</i>
          </div>
          <div className="wl-friends-copy">
            <span className="wl-eyebrow">HỌC CÙNG BẠN BÈ</span>
            <h2 id="friends-title">Có bạn học cùng,<br /><span>dễ giữ nhịp hơn.</span></h2>
            <p>Tạo Study Room, gửi liên kết cho bạn và cùng nhau bắt đầu một phiên học trực tiếp.</p>
            <a href="/login" className="wl-text-link" onClick={handleStart}>
              Tạo phòng học cùng bạn <span aria-hidden="true">→</span>
            </a>
          </div>
        </section>

        <section className="wl-section wl-faq" id="faq" aria-labelledby="faq-title">
          <div className="wl-section-heading">
            <span className="wl-eyebrow">GIẢI ĐÁP NHANH</span>
            <h2 id="faq-title">Bạn đang <span>băn khoăn?</span></h2>
          </div>
          <div className="wl-faq-list">
            {QUESTIONS.map((item, index) => (
              <details className="wl-faq-item" key={item.question} open={index === 0}>
                <summary>{item.question}<span aria-hidden="true">+</span></summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="wl-final-cta" aria-labelledby="final-cta-title">
          <span className="wl-cta-spark" aria-hidden="true">✦</span>
          <span className="wl-eyebrow">BẮT ĐẦU TỪ BÀI HỌC TIẾP THEO</span>
          <h2 id="final-cta-title">Sẵn sàng ôn thi <span>nhàn hơn?</span></h2>
          <p>Để StudentAI giúp bạn biến tài liệu thành một cách học có kế hoạch.</p>
          <a href="/login" className="wl-btn wl-btn--primary" onClick={handleStart}>
            Dùng thử miễn phí <span aria-hidden="true">→</span>
          </a>
        </section>
      </main>

      <footer className="wl-footer" id="contact">
        <a href="#top" className="wl-footer-logo">
          Student<span>AI</span>
        </a>
        <p>Học nhàn hơn, nhớ lâu hơn cùng AI.</p>
        <div className="wl-footer-links">
          <a href="#faq">Câu hỏi thường gặp</a>
          <span aria-label="Liên hệ nhóm phát triển">Liên hệ</span>
          <span aria-label="Chính sách bảo mật">Chính sách bảo mật</span>
          <span aria-label="Điều khoản sử dụng">Điều khoản</span>
        </div>
        <small>© {new Date().getFullYear()} StudentAI</small>
      </footer>
    </div>
  );
}
