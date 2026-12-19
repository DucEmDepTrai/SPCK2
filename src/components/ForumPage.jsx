import { useMemo, useState } from "react";
import "./ForumPage.css";

const CATEGORIES = [
  { label: "Tất cả bài viết", icon: "✦" },
  { label: "Hỏi bài", icon: "💡" },
  { label: "Ôn thi", icon: "🎯" },
  { label: "Tài liệu", icon: "📚" },
  { label: "Kinh nghiệm", icon: "🌱" },
];

const INITIAL_POSTS = [
  {
    id: 1,
    category: "Hỏi bài",
    title: "Mọi người giải thích giúp mình câu này về định luật bảo toàn được không?",
    body: "Mình đang ôn Vật lý 10, chưa hiểu vì sao trong bài này động năng lại chuyển hết thành thế năng ở vị trí cao nhất. Có cách hình dung dễ nhớ không ạ?",
    author: "Minh Anh",
    grade: "Lớp 10",
    time: "8 phút trước",
    likes: 12,
    liked: false,
    comments: [
      { author: "Gia Huy", body: "Ở điểm cao nhất vận tốc bằng 0 nên động năng bằng 0, năng lượng chuyển thành thế năng nhé!" },
      { author: "Thảo Vy", body: "Bạn thử vẽ sơ đồ năng lượng ở từng vị trí sẽ dễ hình dung hơn." },
    ],
    badge: "Bạn học tích cực",
  },
  {
    id: 2,
    category: "Ôn thi",
    title: "Lập nhóm cùng ôn thi học kỳ môn Toán nhé!",
    body: "Mình dự định ôn mỗi ngày 30 phút, bắt đầu với hàm số và hình học. Bạn nào muốn cùng chia sẻ bài tập thì vào đây nha 🙌",
    author: "Tuấn Kiệt",
    grade: "Lớp 11",
    time: "24 phút trước",
    likes: 8,
    liked: false,
    comments: [{ author: "Ngọc Hà", body: "Mình tham gia với, phần hình không gian mình cần luyện thêm!" }],
    badge: "Chuỗi 7 ngày",
  },
  {
    id: 3,
    category: "Kinh nghiệm",
    title: "Cách mình học từ vựng tiếng Anh mà không bị quên",
    body: "Mỗi ngày mình chọn 5 từ, tự đặt câu liên quan đến cuộc sống của mình rồi ôn lại sau 1 ngày, 3 ngày và 1 tuần. Mọi người có mẹo nào khác không?",
    author: "Bảo Trân",
    grade: "Lớp 9",
    time: "1 giờ trước",
    likes: 21,
    liked: false,
    comments: [],
    badge: "Chia sẻ hữu ích",
  },
];

const LEADERS = [
  { name: "Thảo Vy", points: 1280, badge: "✨", initials: "TV" },
  { name: "Gia Huy", points: 1045, badge: "🌟", initials: "GH" },
  { name: "Minh Anh", points: 890, badge: "📘", initials: "MA" },
];

function initials(name = "") {
  return name.split(/\s+/).filter(Boolean).slice(-2).map((part) => part[0]).join("").toUpperCase() || "B";
}

export default function ForumPage({ user, onBack }) {
  const [posts, setPosts] = useState(INITIAL_POSTS);
  const [category, setCategory] = useState("Tất cả bài viết");
  const [sortBy, setSortBy] = useState("Mới nhất");
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState({ title: "", body: "", category: "Hỏi bài" });
  const [commentDrafts, setCommentDrafts] = useState({});
  const [showComposer, setShowComposer] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notice, setNotice] = useState("");

  const visiblePosts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("vi");
    const filtered = posts.filter((post) => {
      const matchesCategory = category === "Tất cả bài viết" || post.category === category;
      const matchesSearch = !query || `${post.title} ${post.body} ${post.author}`.toLocaleLowerCase("vi").includes(query);
      return matchesCategory && matchesSearch;
    });
    return sortBy === "Nhiều tương tác"
      ? [...filtered].sort((a, b) => b.likes + b.comments.length - a.likes - a.comments.length)
      : filtered;
  }, [category, posts, search, sortBy]);

  const displayName = user?.displayName || user?.name || "Bạn";

  const createPost = (event) => {
    event.preventDefault();
    const title = draft.title.trim();
    const body = draft.body.trim();
    if (!title || !body) return;
    setPosts((current) => [{
      id: Date.now(),
      category: draft.category,
      title,
      body,
      author: displayName,
      grade: "Thành viên mới",
      time: "Vừa xong",
      likes: 0,
      liked: false,
      comments: [],
      badge: "Thành viên mới",
    }, ...current]);
    setDraft({ title: "", body: "", category: "Hỏi bài" });
    setCategory("Tất cả bài viết");
    setSortBy("Mới nhất");
    setShowComposer(false);
    setNotice("Đã đăng bài! Cùng chờ các bạn ghé trả lời nhé.");
  };

  const toggleLike = (postId) => {
    setPosts((current) => current.map((post) => post.id === postId
      ? { ...post, liked: !post.liked, likes: post.likes + (post.liked ? -1 : 1) }
      : post));
  };

  const addComment = (event, postId) => {
    event.preventDefault();
    const body = (commentDrafts[postId] || "").trim();
    if (!body) return;
    setPosts((current) => current.map((post) => post.id === postId
      ? { ...post, comments: [...post.comments, { author: displayName, body }] }
      : post));
    setCommentDrafts((current) => ({ ...current, [postId]: "" }));
  };

  return (
    <main className="forum-page">
      <header className="forum-topbar">
        <div className="forum-topbar-inner">
          <a className="forum-brand" href="/" onClick={(event) => { event.preventDefault(); onBack(); }}>
            Student<span>AI</span><i> Cộng đồng</i>
          </a>
          <label className="forum-search">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tìm câu hỏi, chủ đề..."
              aria-label="Tìm trong diễn đàn"
            />
          </label>
          <div className="forum-top-actions">
            <button
              className="forum-notification-button"
              type="button"
              aria-label="Thông báo"
              aria-expanded={showNotifications}
              onClick={() => setShowNotifications((open) => !open)}
            >
              🔔<span className="forum-notification-dot" />
            </button>
            <span className="forum-user-avatar">{initials(displayName)}</span>
            <span className="forum-user-name">{displayName}</span>
          </div>
          {showNotifications && (
            <section className="forum-notification-popover" aria-label="Thông báo">
              <strong>Thông báo của bạn</strong>
              <p>🎉 Chào mừng đến với cộng đồng học tập!</p>
              <p>💬 Các câu hỏi mới đang chờ bạn cùng giải đáp.</p>
            </section>
          )}
        </div>
      </header>

      <div className="forum-layout">
        <aside className="forum-left-rail">
          <button type="button" className="forum-back-link" onClick={onBack}>← Trở về {user ? "không gian học" : "trang chủ"}</button>
          <div className="forum-community-card">
            <span className="forum-community-icon">✦</span>
            <div><strong>Góc học tập</strong><small>Cùng học, cùng tiến bộ</small></div>
          </div>
          <p className="forum-rail-label">KHÁM PHÁ</p>
          <nav className="forum-category-nav" aria-label="Danh mục diễn đàn">
            {CATEGORIES.map((item) => (
              <button
                type="button"
                key={item.label}
                className={category === item.label ? "is-active" : ""}
                onClick={() => setCategory(item.label)}
              >
                <span aria-hidden="true">{item.icon}</span>{item.label}
              </button>
            ))}
          </nav>
          <div className="forum-rail-prompt">
            <span aria-hidden="true">🌈</span>
            <strong>Mỗi câu hỏi đều đáng được lắng nghe.</strong>
            <p>Hãy cùng nhau tạo nên một nơi học tập tích cực và tử tế.</p>
          </div>
          <button type="button" className="forum-home-link" onClick={onBack}>← Về trang chủ StudentAI</button>
        </aside>

        <section className="forum-feed" aria-label="Bảng tin diễn đàn">
          <div className="forum-welcome-banner">
            <div>
              <span className="forum-eyebrow">CHÀO MỪNG ĐẾN VỚI GÓC HỌC TẬP</span>
              <h1>Hỏi điều bạn chưa rõ,<br /><span>chia sẻ điều bạn biết.</span></h1>
              <p>Một cộng đồng nhỏ để cùng nhau học tốt hơn mỗi ngày 💜</p>
            </div>
            <span className="forum-banner-art" aria-hidden="true">💬📚</span>
          </div>

          <button type="button" className="forum-composer-trigger" onClick={() => { setShowComposer(true); setNotice(""); }}>
            <span className="forum-user-avatar">{initials(displayName)}</span>
            <span>Bạn đang muốn hỏi hay chia sẻ điều gì?</span>
            <b>＋ Tạo bài viết</b>
          </button>

          {notice && <p className="forum-feedback" role="status">{notice}</p>}

          {showComposer && (
            <form className="forum-composer" onSubmit={createPost}>
              <div className="forum-composer-heading">
                <strong>Viết bài mới</strong>
                <button type="button" aria-label="Đóng" onClick={() => setShowComposer(false)}>×</button>
              </div>
              <label>
                Chủ đề
                <select value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))}>
                  {CATEGORIES.slice(1).map((item) => <option key={item.label}>{item.label}</option>)}
                </select>
              </label>
              <label>
                Tiêu đề
                <input
                  required
                  maxLength={100}
                  value={draft.title}
                  onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
                  placeholder="Tóm tắt câu hỏi của bạn..."
                />
              </label>
              <label>
                Nội dung
                <textarea
                  required
                  maxLength={600}
                  rows={4}
                  value={draft.body}
                  onChange={(event) => setDraft((current) => ({ ...current, body: event.target.value }))}
                  placeholder="Chia sẻ thêm một chút bối cảnh để mọi người giúp bạn nhé."
                />
              </label>
              <div className="forum-composer-footer">
                <span>🔒 Đừng chia sẻ thông tin cá nhân.</span>
                <button type="submit">Đăng bài <span aria-hidden="true">→</span></button>
              </div>
            </form>
          )}

          <div className="forum-feed-heading">
            <div><h2>Bài viết cộng đồng</h2><span>{visiblePosts.length} bài viết đang hiển thị</span></div>
            <label>
              <span className="sr-only">Sắp xếp bài viết</span>
              <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
                <option>Mới nhất</option>
                <option>Nhiều tương tác</option>
              </select>
            </label>
          </div>

          <div className="forum-post-list">
            {visiblePosts.map((post) => (
              <article className="forum-post" key={post.id}>
                <div className="forum-post-author">
                  <span className={`forum-user-avatar forum-avatar-${post.id % 3}`}>{initials(post.author)}</span>
                  <div><strong>{post.author} <span>{post.grade}</span></strong><small>{post.time} · <b>{post.category}</b></small></div>
                  <button type="button" className="forum-more-button" aria-label={`Tùy chọn bài viết của ${post.author}`}>···</button>
                </div>
                <h3>{post.title}</h3>
                <p className="forum-post-body">{post.body}</p>
                <div className="forum-post-badges"><span>🏅 {post.badge}</span></div>
                <div className="forum-post-actions">
                  <button type="button" className={post.liked ? "is-liked" : ""} onClick={() => toggleLike(post.id)} aria-pressed={post.liked}>
                    {post.liked ? "♥" : "♡"} <span>{post.likes} Thích</span>
                  </button>
                  <a href={`#comments-${post.id}`}>▢ <span>{post.comments.length} Bình luận</span></a>
                  <button type="button" onClick={() => setNotice("Đã sao chép liên kết bài viết.")}>↗ <span>Chia sẻ</span></button>
                </div>
                {post.comments.length > 0 && (
                  <div className="forum-comments" id={`comments-${post.id}`}>
                    {post.comments.map((comment, index) => (
                      <p key={`${post.id}-${index}`}><strong>{comment.author}</strong><span>{comment.body}</span></p>
                    ))}
                  </div>
                )}
                <form className="forum-comment-form" onSubmit={(event) => addComment(event, post.id)}>
                  <span className="forum-user-avatar forum-avatar-small">{initials(displayName)}</span>
                  <input
                    value={commentDrafts[post.id] || ""}
                    onChange={(event) => setCommentDrafts((current) => ({ ...current, [post.id]: event.target.value }))}
                    placeholder="Viết bình luận tử tế..."
                    aria-label={`Bình luận bài viết của ${post.author}`}
                    maxLength={280}
                  />
                  <button type="submit" disabled={!(commentDrafts[post.id] || "").trim()}>Gửi</button>
                </form>
              </article>
            ))}
            {visiblePosts.length === 0 && (
              <div className="forum-empty-state">
                <span aria-hidden="true">🔎</span>
                <strong>Chưa tìm thấy bài viết phù hợp</strong>
                <p>Thử từ khóa khác hoặc chọn một danh mục khác nhé.</p>
              </div>
            )}
          </div>
        </section>

        <aside className="forum-right-rail">
          <section className="forum-side-card forum-leaderboard">
            <div className="forum-side-heading"><div><span className="forum-eyebrow">TUẦN NÀY</span><h2>Gương mặt tích cực</h2></div><span>🏆</span></div>
            <p className="forum-side-description">Cùng ghi nhận những bạn luôn sẵn lòng giúp đỡ.</p>
            {LEADERS.map((person, index) => (
              <div className="forum-leader-row" key={person.name}>
                <span className={`forum-leader-rank rank-${index + 1}`}>{index + 1}</span>
                <span className="forum-user-avatar forum-avatar-small">{person.initials}</span>
                <div><strong>{person.name}</strong><small>{person.points.toLocaleString("vi-VN")} điểm tốt</small></div>
                <span>{person.badge}</span>
              </div>
            ))}
            <p className="forum-score-note">Điểm đến từ câu trả lời hữu ích và tương tác tích cực.</p>
          </section>

          <section className="forum-side-card forum-badges-card">
            <div className="forum-side-heading"><div><span className="forum-eyebrow">CỘT MỐC CỦA BẠN</span><h2>Huy hiệu vui</h2></div><span>🎖️</span></div>
            <div className="forum-badge-grid"><span title="Chào thành viên mới">🌱</span><span title="Câu trả lời hữu ích">💡</span><span title="Học đều mỗi ngày">🔥</span></div>
            <p>Bắt đầu bằng một lời cảm ơn hoặc câu trả lời thật dễ hiểu nhé!</p>
          </section>

          <section className="forum-kindness-card">
            <strong>💜 Góc an toàn</strong>
            <p>Không đăng thông tin riêng tư. Tôn trọng sự khác biệt và góp ý nhẹ nhàng.</p>
            <span>Cộng đồng học sinh · Cùng nhau tiến bộ</span>
          </section>
        </aside>
      </div>
      <footer className="forum-footer">StudentAI · Không gian học tập tích cực dành cho học sinh · Bản demo: nội dung chỉ lưu trong phiên hiện tại</footer>
    </main>
  );
}
