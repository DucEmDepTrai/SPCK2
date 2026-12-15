import { useEffect, useMemo, useState } from "react";
import {
  reviewFlashcard,
  subscribeFlashcards,
  subscribeRecentQuizzes,
  subscribeRecentSummaries,
} from "../db";
import MathText from "./MathText";
import SummaryContent from "./SummaryContent";

function savedDate(value) {
  if (!value?.toDate) return "Vừa lưu";
  return value.toDate().toLocaleDateString("vi-VN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function reviewTime(card) {
  if (Number.isFinite(card.nextReviewAt)) return card.nextReviewAt;
  if (card.nextReviewAt?.toMillis) return card.nextReviewAt.toMillis();
  return 0;
}

function formatReviewDate(value) {
  return new Intl.DateTimeFormat("vi-VN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

// Lọc flashcard theo nội dung tìm kiếm rồi gom chúng thành từng bộ học.
function groupFlashcards(cards, search) {
  const groups = new Map();
  const queryText = search.trim().toLocaleLowerCase("vi");
  cards.forEach((card) => {
    const title =
      card.sourceTitle ||
      (card.source && !card.source.startsWith("[") ? card.source : "Flashcard đã lưu");
    const matches = !queryText || [title, card.front, card.back, card.source]
      .filter(Boolean)
      .some((value) => value.toLocaleLowerCase("vi").includes(queryText));
    if (!matches) return;
    const key = card.deckId || title;
    const group = groups.get(key) || { key, title, items: [] };
    group.items.push(card);
    groups.set(key, group);
  });
  return [...groups.values()].map((group) => ({
    ...group,
    items: group.items.sort((left, right) => (left.deckOrder ?? 0) - (right.deckOrder ?? 0)),
  }));
}

export default function StudyLibrary({ user, onBack }) {
  // Tải dữ liệu đã lưu theo tài khoản và quản lý bộ lọc/tìm kiếm trong thư viện.
  const [flashcards, setFlashcards] = useState([]);
  const [summaries, setSummaries] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [flashcardsLoaded, setFlashcardsLoaded] = useState(false);
  const [summariesLoaded, setSummariesLoaded] = useState(false);
  const [quizzesLoaded, setQuizzesLoaded] = useState(false);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [revealed, setRevealed] = useState(() => new Set());
  const [reviewingId, setReviewingId] = useState("");
  const [reviewNotice, setReviewNotice] = useState("");
  const [now, setNow] = useState(0);

  useEffect(() => {
    const refreshTime = () => setNow(Date.now());
    const initialTimer = window.setTimeout(refreshTime, 0);
    const interval = window.setInterval(refreshTime, 60_000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    // Đăng ký lắng nghe dữ liệu mới từ Firestore và hủy đăng ký khi rời trang.
    const unsubscribeFlashcards = subscribeFlashcards(
      user.uid,
      (items) => {
        setFlashcards(items);
        setFlashcardsLoaded(true);
      },
      (err) => {
        setError(err.message || "Không tải được flashcard đã lưu.");
        setFlashcardsLoaded(true);
      },
    );
    const unsubscribeSummaries = subscribeRecentSummaries(
      user.uid,
      (items) => {
        setSummaries(items);
        setSummariesLoaded(true);
      },
      (err) => {
        setError(err.message || "Không tải được ghi chú đã lưu.");
        setSummariesLoaded(true);
      },
    );
    const unsubscribeQuizzes = subscribeRecentQuizzes(
      user.uid,
      (items) => {
        setQuizzes(items);
        setQuizzesLoaded(true);
      },
      (err) => {
        setError(err.message || "Không tải được quiz đã lưu.");
        setQuizzesLoaded(true);
      },
    );
    return () => {
      unsubscribeFlashcards();
      unsubscribeSummaries();
      unsubscribeQuizzes();
    };
  }, [user.uid]);

  // Tính lại nhóm thẻ và ghi chú đã lọc khi dữ liệu hoặc từ khóa thay đổi.
  const groups = useMemo(() => groupFlashcards(flashcards, search), [flashcards, search]);
  const dueCards = useMemo(
    () => flashcards.filter((card) => reviewTime(card) <= now),
    [flashcards, now],
  );
  const queryText = search.trim().toLocaleLowerCase("vi");
  const filteredSummaries = useMemo(
    () =>
      summaries.filter(
        (item) =>
          !queryText ||
          [item.title, item.content]
            .filter(Boolean)
            .some((value) => value.toLocaleLowerCase("vi").includes(queryText)),
      ),
    [queryText, summaries],
  );
  const filteredQuizzes = useMemo(
    () =>
      quizzes.filter((quiz) => {
        const searchable = [
          quiz.title,
          ...(quiz.questions || []).flatMap((question) => [
            question.q,
            question.explain,
            question.source,
            ...(Array.isArray(question.options) ? question.options : []),
          ]),
        ].filter((value) => typeof value === "string");
        return !queryText || searchable.some((value) => value.toLocaleLowerCase("vi").includes(queryText));
      }),
    [queryText, quizzes],
  );
  const loading = !flashcardsLoaded || !summariesLoaded || !quizzesLoaded;

  function toggleAnswer(id) {
    setRevealed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function rateFlashcard(card, rating) {
    setReviewingId(card.id);
    try {
      const schedule = await reviewFlashcard(user.uid, card.id, rating);
      const interval = schedule.reviewIntervalDays < 1
        ? `${Math.max(1, Math.round(schedule.reviewIntervalDays * 24 * 60))} phút`
        : `${schedule.reviewIntervalDays} ngày`;
      setReviewNotice(
        `Đã lên lịch ôn lại sau ${interval} — ${formatReviewDate(schedule.nextReviewAt)}.`,
      );
      setRevealed((current) => {
        const next = new Set(current);
        next.delete(card.id);
        return next;
      });
      setError("");
    } catch (err) {
      setError(err.message || "Không lưu được lịch ôn flashcard.");
    } finally {
      setReviewingId("");
    }
  }

  return (
    <div className="lib">
      <style>{CSS}</style>
      <header className="lib-top">
        <button type="button" className="lib-back" onClick={onBack}>← Dashboard</button>
        <strong>Student<span>AI</span></strong>
        <span className="lib-account">{user.displayName || user.email}</span>
      </header>

      <main className="lib-main">
        <p className="lib-eyebrow">GÓC HỌC TẬP CỦA BẠN</p>
        <h1>Thư viện học tập</h1>
        <p className="lib-intro">Flashcard, ghi chú tóm tắt và bộ quiz được lưu để bạn xem lại bất cứ lúc nào.</p>

        {error && <p className="lib-error" role="alert">{error}</p>}

        <section className="lib-toolbar" aria-label="Lọc thư viện">
          <div className="lib-tabs" role="tablist" aria-label="Loại tài liệu">
            {[
              ["all", "Tất cả"],
              ["flashcards", "Flashcard"],
              ["quizzes", "Quiz"],
              ["notes", "Ghi chú"],
            ].map(([value, label]) => (
              <button
                type="button"
                role="tab"
                aria-selected={filter === value}
                className={filter === value ? "is-active" : ""}
                key={value}
                onClick={() => setFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="lib-search">
            <span className="lib-search-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></svg>
            </span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tìm trong thư viện…"
              aria-label="Tìm trong thư viện"
            />
          </label>
        </section>

        {(filter === "all" || filter === "flashcards") && !loading && (
          <section className="lib-review-section" aria-label="Flashcard đến hạn ôn">
            <div className="lib-section-heading">
              <div>
                <h2>Ôn tập ngắt quãng</h2>
                <p>{dueCards.length} thẻ cần ôn · lịch được điều chỉnh theo mức độ nhớ của bạn</p>
                {reviewNotice && <p className="lib-review-notice" role="status">{reviewNotice}</p>}
              </div>
            </div>
            {dueCards.length ? (
              <div className="lib-review-list">
                {dueCards.map((card, index) => {
                  const isRevealed = revealed.has(card.id);
                  return (
                    <article className="lib-review-card" key={card.id}>
                      <div className="lib-card-topline">
                        <span>ÔN TẬP {index + 1}</span>
                        {card.concept && <span className="lib-concept">{card.concept}</span>}
                      </div>
                      <h3><MathText inline>{card.front}</MathText></h3>
                      {isRevealed ? (
                        <>
                          <div className="lib-answer">
                            <strong>Đáp án</strong>
                            <p><MathText inline>{card.back}</MathText></p>
                          </div>
                          <p className="lib-review-prompt">Bạn nhớ nội dung này ở mức nào?</p>
                          <div className="lib-review-ratings">
                            {[
                              ["again", "Chưa nhớ"],
                              ["hard", "Khó"],
                              ["good", "Tốt"],
                              ["easy", "Dễ"],
                            ].map(([rating, label]) => (
                              <button
                                type="button"
                                key={rating}
                                disabled={reviewingId === card.id}
                                onClick={() => rateFlashcard(card, rating)}
                              >
                                {reviewingId === card.id ? "Đang lưu…" : label}
                              </button>
                            ))}
                          </div>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="lib-reveal"
                          aria-expanded={false}
                          onClick={() => toggleAnswer(card.id)}
                        >
                          Hiện đáp án
                        </button>
                      )}
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="lib-empty">Bạn đã ôn hết các thẻ đến hạn. Quay lại sau để tiếp tục nhé!</p>
            )}
          </section>
        )}

        {loading ? (
          <p className="lib-empty">Đang tải thư viện…</p>
        ) : (
          <div className="lib-content">
            {(filter === "all" || filter === "flashcards") && (
              <section className="lib-section">
                <div className="lib-section-heading">
                  <div>
                    <h2>Bộ flashcard</h2>
                    <p>{flashcards.length} thẻ đã lưu</p>
                  </div>
                </div>
                {groups.length ? (
                  <div className="lib-groups">
                    {groups.map((group) => (
                      <details className="lib-deck" key={group.key}>
                        <summary>
                          <span className="lib-deck-icon" aria-hidden="true">
                            <svg viewBox="0 0 24 24"><rect x="4" y="5" width="13" height="15" rx="2" /><path d="M8 3h10a2 2 0 0 1 2 2v12M8 9h5m-5 4h5" /></svg>
                          </span>
                          <span className="lib-deck-name">{group.title}</span>
                          <span className="lib-count">{group.items.length} thẻ</span>
                          <span className="lib-chevron" aria-hidden="true">⌄</span>
                        </summary>
                        <div className="lib-card-list">
                          {group.items.map((card, index) => {
                            const id = card.id || `${group.title}-${index}`;
                            const isRevealed = revealed.has(id);
                            return (
                              <article className="lib-card" key={id}>
                                <div className="lib-card-topline">
                                  <span>THẺ {index + 1}</span>
                                  {card.concept && <span className="lib-concept">{card.concept}</span>}
                                </div>
                                <h3><MathText inline>{card.front}</MathText></h3>
                                {isRevealed && (
                                  <div className="lib-answer">
                                    <strong>Đáp án</strong>
                                    <p><MathText inline>{card.back}</MathText></p>
                                    {card.source?.startsWith("[") && <small>Nguồn: {card.source}</small>}
                                  </div>
                                )}
                                <button
                                  type="button"
                                  className="lib-reveal"
                                  aria-expanded={isRevealed}
                                  onClick={() => toggleAnswer(id)}
                                >
                                  {isRevealed ? "Ẩn đáp án" : "Xem đáp án"}
                                </button>
                              </article>
                            );
                          })}
                        </div>
                      </details>
                    ))}
                  </div>
                ) : (
                  <p className="lib-empty">{search ? "Không tìm thấy flashcard phù hợp." : "Chưa có flashcard. Tạo một bộ ở mục Flashcard để lưu tại đây."}</p>
                )}
              </section>
            )}

            {(filter === "all" || filter === "quizzes") && (
              <section className="lib-section">
                <div className="lib-section-heading">
                  <div>
                    <h2>Bộ quiz</h2>
                    <p>{quizzes.length} bộ đã lưu</p>
                  </div>
                </div>
                {filteredQuizzes.length ? (
                  <div className="lib-notes">
                    {filteredQuizzes.map((quiz) => {
                      const questions = Array.isArray(quiz.questions) ? quiz.questions : [];
                      const total = quiz.total ?? questions.length;
                      return (
                        <details className="lib-note" key={quiz.id}>
                          <summary>
                            <span className="lib-note-icon" aria-hidden="true">📝</span>
                            <span className="lib-note-heading">
                              <strong>{quiz.title || "Quiz chưa có tiêu đề"}</strong>
                              <small>
                                {savedDate(quiz.createdAt)} · {total} câu
                                {typeof quiz.score === "number" ? ` · Điểm ${quiz.score}/${total}` : " · Chưa hoàn thành"}
                              </small>
                              <span><MathText inline>{questions[0]?.q || "Mở để xem bộ câu hỏi đã lưu."}</MathText></span>
                            </span>
                            <span className="lib-chevron" aria-hidden="true">⌄</span>
                          </summary>
                          {questions.length ? (
                            <div className="lib-quiz-content">
                              {questions.map((question, index) => (
                                <article className="lib-quiz-question" key={`${quiz.id}-${index}`}>
                                  <div className="lib-card-topline">
                                    <span>CÂU {index + 1}</span>
                                    {question.source && <span className="lib-concept">{question.source}</span>}
                                  </div>
                                  <h3><MathText inline>{question.q}</MathText></h3>
                                  <ol type="A">
                                    {(question.options || []).map((option, optionIndex) => (
                                      <li
                                        className={optionIndex === question.answer ? "is-correct" : ""}
                                        key={`${quiz.id}-${index}-${optionIndex}`}
                                      >
                                        <MathText inline>{option}</MathText>
                                      </li>
                                    ))}
                                  </ol>
                                  <p className="lib-quiz-answer">
                                    <strong>Đáp án:</strong>{" "}
                                    {String.fromCharCode(65 + question.answer)}.{" "}
                                    <MathText inline>{question.options?.[question.answer]}</MathText>
                                  </p>
                                  {question.explain && <p className="lib-quiz-explain"><MathText inline>{question.explain}</MathText></p>}
                                </article>
                              ))}
                            </div>
                          ) : (
                            <div className="lib-note-content">
                              Bản ghi cũ chỉ lưu điểm, chưa có nội dung câu hỏi để xem lại.
                            </div>
                          )}
                        </details>
                      );
                    })}
                  </div>
                ) : (
                  <p className="lib-empty">
                    {search ? "Không tìm thấy quiz phù hợp." : "Chưa có quiz. Tạo quiz ở mục Luyện đề để lưu tại đây."}
                  </p>
                )}
              </section>
            )}

            {(filter === "all" || filter === "notes") && (
              <section className="lib-section">
                <div className="lib-section-heading">
                  <div>
                    <h2>Ghi chú tóm tắt</h2>
                    <p>{summaries.length} ghi chú đã lưu</p>
                  </div>
                </div>
                {filteredSummaries.length ? (
                  <div className="lib-notes">
                    {filteredSummaries.map((note) => (
                      <details className="lib-note" key={note.id}>
                        <summary>
                          <span className="lib-note-icon" aria-hidden="true">
                            <svg viewBox="0 0 24 24"><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v5h5M9 12h6m-6 4h6" /></svg>
                          </span>
                          <span className="lib-note-heading">
                            <strong>{note.title || "Ghi chú chưa có tiêu đề"}</strong>
                            <small>{savedDate(note.createdAt)}</small>
                            <span>{(note.content || "").replace(/\s+/g, " ").slice(0, 180)}</span>
                          </span>
                          <span className="lib-chevron" aria-hidden="true">⌄</span>
                        </summary>
                        <div className="lib-note-content">
                          <SummaryContent content={note.content} compact />
                        </div>
                      </details>
                    ))}
                  </div>
                ) : (
                  <p className="lib-empty">{search ? "Không tìm thấy ghi chú phù hợp." : "Chưa có ghi chú. Tạo bản tóm tắt để lưu vào thư viện."}</p>
                )}
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

// CSS cho thư viện flashcard và ghi chú đã lưu.
const CSS = `
.lib { min-height:100vh; color:#f8f9ff; background:radial-gradient(ellipse at 50% -10%,#2a2f6b 0%,transparent 55%),#0a0d1a; font-family:system-ui,-apple-system,"Segoe UI",sans-serif; }
.lib *, .lib *::before, .lib *::after { box-sizing:border-box; }
.lib-top { max-width:1100px; margin:auto; padding:18px 20px; display:flex; align-items:center; justify-content:space-between; border-bottom:1px solid rgba(255,255,255,.08); }
.lib-top strong { font-size:20px; }.lib-top strong span { color:#a5b4fc; }.lib-account { max-width:35%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#aab3d6; font-size:13px; }
.lib-back,.lib button { border:1px solid rgba(255,255,255,.14); border-radius:11px; padding:9px 13px; color:#fff; background:rgba(255,255,255,.07); font:inherit; font-weight:600; cursor:pointer; }.lib button:hover { background:rgba(129,140,248,.2); }
.lib-main { width:min(1000px,100%); margin:auto; padding:48px 20px 72px; }.lib-eyebrow { margin:0 0 8px; color:#c4b5fd; font-size:12px; font-weight:700; letter-spacing:.14em; }.lib-main h1 { margin:0; font-size:clamp(28px,5vw,40px); }.lib-intro { margin:10px 0 26px; color:#aab3d6; line-height:1.6; }.lib-error,.lib-empty { padding:14px 16px; border:1px solid rgba(255,255,255,.1); border-radius:13px; color:#aab3d6; background:rgba(255,255,255,.04); }.lib-error { color:#fecaca; background:rgba(248,113,113,.12); }
.lib-toolbar { display:flex; align-items:center; justify-content:space-between; gap:16px; margin-bottom:24px; }.lib-tabs { display:flex; gap:7px; }.lib-tabs button { color:#aab3d6; }.lib-tabs button.is-active { color:#fff; border-color:rgba(165,180,252,.45); background:rgba(129,140,248,.2); }
.lib-search { position:relative; flex:0 1 320px; }.lib-search input { width:100%; padding:11px 14px 11px 40px; border:1px solid rgba(255,255,255,.13); border-radius:11px; outline:none; color:#fff; background:rgba(255,255,255,.05); font:inherit; }.lib-search input:focus { border-color:#818cf8; box-shadow:0 0 0 3px rgba(129,140,248,.15); }.lib-search input::placeholder { color:#7f89ad; }.lib-search-icon { position:absolute; left:13px; top:50%; width:18px; height:18px; color:#9ba6cb; transform:translateY(-50%); }.lib-search-icon svg,.lib svg { width:100%; height:100%; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
.lib-content { display:grid; gap:30px; }.lib-section-heading { display:flex; align-items:end; justify-content:space-between; margin-bottom:12px; }.lib-section-heading h2 { margin:0; font-size:19px; }.lib-section-heading p { margin:4px 0 0; color:#8792b7; font-size:13px; }
.lib-groups,.lib-notes { display:grid; gap:10px; }.lib-deck,.lib-note { overflow:hidden; border:1px solid rgba(255,255,255,.1); border-radius:15px; background:rgba(255,255,255,.045); }.lib-deck>summary,.lib-note>summary { display:flex; align-items:center; gap:13px; min-height:66px; padding:12px 16px; cursor:pointer; list-style:none; }.lib-deck>summary::-webkit-details-marker,.lib-note>summary::-webkit-details-marker { display:none; }.lib-deck[open]>summary,.lib-note[open]>summary { border-bottom:1px solid rgba(255,255,255,.08); }.lib-deck-icon,.lib-note-icon { flex:0 0 38px; width:38px; height:38px; display:grid; place-items:center; padding:9px; border-radius:11px; color:#c4b5fd; background:rgba(129,140,248,.15); }.lib-deck-name { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-weight:650; }.lib-count { color:#9ba6cb; font-size:13px; white-space:nowrap; }.lib-chevron { color:#8792b7; transition:transform .15s; }.lib-deck[open] .lib-chevron,.lib-note[open] .lib-chevron { transform:rotate(180deg); }
.lib-review-section { padding:20px; border:1px solid rgba(129,140,248,.2); border-radius:16px; background:rgba(129,140,248,.06); }.lib-review-notice { margin:8px 0 0!important; color:#bbf7d0!important; font-size:12px!important; line-height:1.5; }.lib-review-list { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; }.lib-review-card { min-width:0; padding:16px; border:1px solid rgba(255,255,255,.08); border-radius:12px; background:rgba(8,12,30,.42); }.lib-review-card h3 { margin:12px 0; font-size:15px; line-height:1.55; }.lib-review-prompt { margin:14px 0 8px; color:#aab3d6; font-size:12px; }.lib-review-ratings { display:flex; flex-wrap:wrap; gap:7px; }.lib-review-ratings button { padding:7px 9px; font-size:11px; }.lib-review-ratings button:first-child { color:#fecaca; }.lib-review-ratings button:last-child { color:#bbf7d0; }.lib-card-list { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; padding:14px; }.lib-card { padding:16px; border:1px solid rgba(255,255,255,.08); border-radius:12px; background:rgba(8,12,30,.42); }.lib-card-topline { display:flex; justify-content:space-between; gap:8px; color:#8490b7; font-size:10px; font-weight:700; letter-spacing:.1em; }.lib-concept { overflow:hidden; color:#c4b5fd; text-overflow:ellipsis; white-space:nowrap; letter-spacing:0; }.lib-card h3 { margin:12px 0; font-size:15px; line-height:1.55; }.lib-reveal { padding:7px 10px!important; color:#c7d2fe!important; font-size:12px!important; }.lib-answer { margin:0 0 12px; padding:12px; border-left:2px solid #818cf8; border-radius:0 8px 8px 0; background:rgba(129,140,248,.08); }.lib-answer strong { color:#c4b5fd; font-size:12px; }.lib-answer p { margin:6px 0; color:#e0e7ff; line-height:1.55; }.lib-answer small { color:#8792b7; line-height:1.4; }
.lib-quiz-content { display:grid; gap:10px; padding:14px; }.lib-quiz-question { padding:16px; border:1px solid rgba(255,255,255,.08); border-radius:12px; background:rgba(8,12,30,.42); }.lib-quiz-question h3 { margin:12px 0; font-size:15px; line-height:1.55; }.lib-quiz-question ol { margin:0 0 12px; padding-left:28px; color:#c7cde3; line-height:1.7; }.lib-quiz-question li { padding:2px 7px; border-radius:6px; }.lib-quiz-question li.is-correct { color:#bbf7d0; background:rgba(34,197,94,.12); font-weight:650; }.lib-quiz-answer,.lib-quiz-explain { margin:8px 0 0; color:#dce1f6; font-size:13px; line-height:1.6; }.lib-quiz-answer strong { color:#c4b5fd; }.lib-quiz-explain { color:#aab3d6; }
.lib-note>summary { align-items:flex-start; }.lib-note-icon { margin-top:1px; color:#f0abfc; background:rgba(192,132,252,.14); }.lib-note-heading { display:grid; flex:1; min-width:0; gap:5px; }.lib-note-heading strong { color:#f3f4ff; font-size:15px; }.lib-note-heading small { color:#8b96ba; font-size:11px; }.lib-note-heading span { overflow:hidden; color:#aab3d6; font-size:13px; line-height:1.5; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; }.lib-note-content { padding:18px 22px 22px; color:#dce1f6; line-height:1.75; overflow-wrap:anywhere; }.lib .math-text { color:inherit; }
@media(max-width:680px) { .lib-main { padding-top:34px; }.lib-toolbar { align-items:stretch; flex-direction:column; }.lib-search { flex-basis:auto; }.lib-card-list,.lib-review-list { grid-template-columns:1fr; }.lib-account { display:none; }.lib-note>summary { padding:12px; } }
@media(prefers-reduced-motion:reduce) { .lib-chevron { transition:none; } }
`;
