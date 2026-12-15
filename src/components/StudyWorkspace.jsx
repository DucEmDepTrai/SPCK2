import { useEffect, useRef, useState } from "react";
import {
  createFlashcards,
  createQuiz,
  summarizeDocument,
  tutorChat,
} from "../gemini";
import {
  loadCloudStudyDraft,
  recordStudyMinute,
  recordQuizAnswer,
  reviewFlashcard,
  saveChatExchange,
  saveCloudStudyDraft,
  saveStudyItem,
  saveStudyItems,
  subscribeChatHistory,
  subscribeFlashcards,
  subscribeRecentSummaries,
  updateQuizResult,
} from "../db";
import {
  extractStudyDocument,
  loadStudyDraft,
  loadChatHistory,
  MAX_STUDY_FILE_BYTES,
  MAX_STUDY_FILES,
  MAX_STUDY_TOTAL_BYTES,
  MAX_STUDY_TOTAL_TEXT_CHARS,
  saveChatHistory,
  saveStudyDraft,
} from "../documents";
import { mapWithConcurrency, sourceTextLength } from "../knowledge";
import { conceptDocumentId } from "../learningProgress";
import MathText from "./MathText";
import SummaryContent from "./SummaryContent";

const TITLES = {
  chat: ["AI Chat gia sư", "💬"],
  summary: ["Tóm tắt tài liệu", "📄"],
  flashcards: ["Flashcard", "🗂️"],
  quiz: ["Quiz / Luyện đề", "📝"],
};

const CHAT_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_CHAT_IMAGES = 4;
const MAX_CHAT_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_CHAT_IMAGES_TOTAL_BYTES = 10 * 1024 * 1024;

function messageOf(error) {
  if (
    error?.code === "permission-denied" ||
    error?.code === "firestore/permission-denied" ||
    /permission denied on the service/i.test(error?.message || "")
  ) {
    return (
      "Firebase từ chối đồng bộ. Kiểm tra Firestore Rules đã publish ở đúng project và App Check " +
      "nếu đang bật bắt buộc; bản nháp cục bộ vẫn được giữ."
    );
  }
  return error?.message || "Có lỗi xảy ra. Vui lòng thử lại.";
}

function readImageAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error(`Không đọc được ảnh "${file.name}".`));
    };
    reader.onerror = () => reject(reader.error || new Error(`Không đọc được ảnh "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

export default function StudyWorkspace({
  page,
  user,
  weakConcepts = [],
  studyPreferences = null,
  onUpdateStudyPreferences,
  onBack,
}) {
  // Trạng thái nội dung đang soạn, tệp đính kèm, kết quả AI và trạng thái giao diện.
  const [text, setText] = useState("");
  const [documents, setDocuments] = useState([]);
  const [title, setTitle] = useState("");
  const [count, setCount] = useState(10);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [messages, setMessages] = useState([]);
  const [savedCards, setSavedCards] = useState([]);
  const [recentSummaries, setRecentSummaries] = useState([]);
  const [chatText, setChatText] = useState("");
  const [chatImages, setChatImages] = useState([]);
  const [explanationLevel, setExplanationLevel] = useState("normal");
  const [syncedExplanationKey, setSyncedExplanationKey] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [streamingMessage, setStreamingMessage] = useState(null);
  const [reviewedCards, setReviewedCards] = useState([]);
  const answeringQuestionRef = useRef("");
  const [uploading, setUploading] = useState(false);
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [draftStatus, setDraftStatus] = useState("Đang tải bản nháp…");
  const draftRef = useRef({ text, documents, title });
  const localSaveRevisionRef = useRef(0);
  const skipInitialDraftSaveRef = useRef(false);
  const cloudSaveTimerRef = useRef(null);
  const draftKeyRef = useRef(`${user.uid}:${page}`);
  const currentExplanationKey = studyPreferences?.explanationLevel
    ? `${user.uid}:${studyPreferences.explanationLevel}`
    : "";
  if (currentExplanationKey && currentExplanationKey !== syncedExplanationKey) {
    setSyncedExplanationKey(currentExplanationKey);
    setExplanationLevel(studyPreferences.explanationLevel);
  }

  useEffect(() => {
    draftRef.current = { text, documents, title };
  }, [text, documents, title]);

  useEffect(() => {
    // Chọn bản nháp mới hơn giữa thiết bị hiện tại và bản đồng bộ theo tài khoản.
    let active = true;
    const draftKey = `${user.uid}:${page}`;
    if (draftKeyRef.current !== draftKey) {
      draftKeyRef.current = draftKey;
      setDraftLoaded(false);
      setDraftStatus("Đang tải bản nháp…");
    }
    skipInitialDraftSaveRef.current = true;
    Promise.allSettled([
      loadStudyDraft(user.uid, page),
      loadCloudStudyDraft(user.uid, page),
    ]).then(([localResult, cloudResult]) => {
      if (!active) return;
      const localDraft = localResult.status === "fulfilled" ? localResult.value : null;
      const cloudDraft = cloudResult.status === "fulfilled" ? cloudResult.value : null;
      const warnings = [];
      if (localResult.status === "rejected") {
        warnings.push(`Không đọc được bản nháp trên thiết bị: ${messageOf(localResult.reason)}`);
      }
      if (cloudResult.status === "rejected") {
        warnings.push(`Không tải được bản nháp đám mây: ${messageOf(cloudResult.reason)}`);
      }

      const useCloudDraft =
        cloudDraft &&
        (!localDraft || (cloudDraft.updatedAt || 0) >= (localDraft.updatedAt || 0));
      const draft = useCloudDraft ? cloudDraft : localDraft;
      if (draft) {
        const restored = {
          text: draft.text || "",
          documents: draft.documents || [],
          title: draft.title || "",
          updatedAt: draft.updatedAt || Date.now(),
        };
        draftRef.current = restored;
        setText(restored.text);
        setDocuments(restored.documents);
        setTitle(restored.title);

        if (useCloudDraft) {
          saveStudyDraft(user.uid, page, restored).catch((err) => {
            if (active) setError(`Đã tải bản nháp nhưng chưa lưu được trên thiết bị: ${messageOf(err)}`);
          });
        } else {
          saveCloudStudyDraft(user.uid, page, restored).catch((err) => {
            if (active) setError(`Bản nháp vẫn còn trên thiết bị nhưng chưa đồng bộ được: ${messageOf(err)}`);
          });
        }
      }
      if (warnings.length) setError(warnings.join(" "));
      setDraftStatus(draft ? "Đã khôi phục bản nháp." : "Chưa có bản nháp cũ; nội dung mới sẽ tự lưu.");
      skipInitialDraftSaveRef.current = true;
      setDraftLoaded(true);
    }).catch((err) => {
      if (active) {
        setError(messageOf(err));
        setDraftStatus("Không tải được bản nháp.");
        skipInitialDraftSaveRef.current = true;
        setDraftLoaded(true);
      }
    });
    return () => {
      active = false;
    };
  }, [page, user.uid]);

  useEffect(() => {
    // Lưu cục bộ ngay; đồng bộ Firestore sau khi ngừng gõ để tránh ghi theo từng phím.
    if (!draftLoaded) return;
    if (skipInitialDraftSaveRef.current) {
      skipInitialDraftSaveRef.current = false;
      return;
    }
    const draft = { text, documents, title, updatedAt: Date.now() };
    draftRef.current = draft;
    const revision = ++localSaveRevisionRef.current;
    setDraftStatus("Đang lưu bản nháp trên thiết bị…");
    saveStudyDraft(user.uid, page, draft).then(
      () => {
        if (revision === localSaveRevisionRef.current) setDraftStatus("Đã lưu bản nháp trên thiết bị.");
      },
      (err) => {
        if (revision === localSaveRevisionRef.current) {
          setDraftStatus("Không lưu được bản nháp trên thiết bị.");
          setError(messageOf(err));
        }
      },
    );
    if (cloudSaveTimerRef.current) window.clearTimeout(cloudSaveTimerRef.current);
    cloudSaveTimerRef.current = window.setTimeout(() => {
      saveCloudStudyDraft(user.uid, page, draft).catch((err) => {
        setError(`Bản nháp vẫn còn trên thiết bị nhưng chưa đồng bộ được: ${messageOf(err)}`);
      });
    }, 900);
  }, [draftLoaded, documents, page, text, title, user.uid]);

  useEffect(() => {
    // Khi mở chat, ghép lịch sử cục bộ với lịch sử tài khoản từ Firestore.
    if (page !== "chat") return undefined;
    let active = true;
    loadChatHistory(user.uid)
      .then((localMessages) => {
        if (active && localMessages.length) setMessages(localMessages);
      })
      .catch((err) => setError(messageOf(err)));
    const unsubscribe = subscribeChatHistory(
      user.uid,
      (cloudMessages) => {
        if (!active) return;
        setMessages((localMessages) => {
          const merged = [...localMessages];
          for (const cloudMessage of cloudMessages) {
            if (!merged.some((item) =>
              item.role === cloudMessage.role &&
              item.text === cloudMessage.text
            )) {
              merged.push(cloudMessage);
            }
          }
          return merged.slice(-50);
        });
      },
      (err) => setError(messageOf(err)),
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [page, user.uid]);

  useEffect(() => {
    // Chỉ đăng ký lắng nghe dữ liệu của các màn hình đang mở và hủy khi rời màn hình.
    if (page !== "flashcards") return undefined;
    return subscribeFlashcards(user.uid, setSavedCards, (err) => setError(messageOf(err)));
  }, [page, user.uid]);

  useEffect(() => {
    if (page !== "summary") return undefined;
    return subscribeRecentSummaries(user.uid, setRecentSummaries, (err) => setError(messageOf(err)));
  }, [page, user.uid]);

  useEffect(() => {
    // Ghi nhận một phút học định kỳ khi người dùng đang ở một màn hình học.
    if (!TITLES[page]) return undefined;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      recordStudyMinute(user.uid).catch((err) => setError(messageOf(err)));
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [page, user.uid]);

  async function addDocuments(event) {
    // Kiểm tra số lượng/dung lượng, trích xuất các tệp song song rồi lưu bản nháp.
    if (!draftLoaded) {
      event.target.value = "";
      setError("Đang khôi phục tài liệu đã lưu. Vui lòng đợi một chút rồi thử lại.");
      return;
    }
    const selected = Array.from(event.target.files || []);
    event.target.value = "";
    if (!selected.length) return;

    const knownDocumentIds = new Set(documents.map((document) => document.id));
    const selectedDocumentIds = new Set();
    const uniqueFiles = selected.filter((file) => {
      const id = `${file.name}:${file.size}:${file.lastModified}`;
      if (knownDocumentIds.has(id) || selectedDocumentIds.has(id)) return false;
      selectedDocumentIds.add(id);
      return true;
    });
    if (!uniqueFiles.length) {
      setError("Các tệp này đã có trong danh sách tài liệu hoặc bị trùng trong lần chọn.");
      return;
    }
    if (documents.length + uniqueFiles.length > MAX_STUDY_FILES) {
      setError(`Mỗi lần học có thể dùng tối đa ${MAX_STUDY_FILES} tệp.`);
      return;
    }
    const totalBytes = documents.reduce((sum, document) => sum + document.size, 0) +
      uniqueFiles.reduce((sum, file) => sum + file.size, 0);
    if (totalBytes > MAX_STUDY_TOTAL_BYTES) {
      setError("Tổng dung lượng tài liệu tối đa là 50 MB.");
      return;
    }

    setUploading(true);
    setError("");
    try {
      const results = await mapWithConcurrency(uniqueFiles, 4, async (file) => {
        try {
          return { document: await extractStudyDocument(file) };
        } catch (err) {
          return { error: err.message || `Không đọc được tệp "${file.name}".` };
        }
      });
      const loaded = results.flatMap((result) => (result.document ? [result.document] : []));
      const failures = results.flatMap((result) => (result.error ? [result.error] : []));
      const allDocuments = [...documents, ...loaded];
      if (sourceTextLength(allDocuments) > MAX_STUDY_TOTAL_TEXT_CHARS) {
        setError(
          `Tổng nội dung văn bản vượt quá ${MAX_STUDY_TOTAL_TEXT_CHARS.toLocaleString("vi-VN")} ký tự. ` +
            "Hãy chia tài liệu thành các nhóm nhỏ hơn.",
        );
      } else if (loaded.length) {
        const nextTitle = title || loaded.map((document) => document.name).join(", ").slice(0, 100);
        const nextDraft = { ...draftRef.current, documents: allDocuments, title: nextTitle };
        draftRef.current = nextDraft;
        setDocuments(allDocuments);
        setTitle(nextTitle);
        try {
          await saveStudyDraft(user.uid, page, nextDraft);
          setDraftStatus("Đã lưu bản nháp trên thiết bị.");
        } catch (err) {
          failures.push(`Chưa lưu được tài liệu vào thiết bị: ${messageOf(err)}`);
        }
      }
      if (failures.length && sourceTextLength(allDocuments) <= MAX_STUDY_TOTAL_TEXT_CHARS) {
        setError(`${failures.join(" ")}${loaded.length ? ` Đã thêm ${loaded.length} tệp hợp lệ.` : ""}`);
      }
    } finally {
      setUploading(false);
    }
  }

  async function removeDocument(id) {
    // Gỡ một tài liệu khỏi phiên học và cập nhật bản nháp cục bộ.
    const nextDocuments = documents.filter((document) => document.id !== id);
    const nextDraft = { ...draftRef.current, documents: nextDocuments };
    draftRef.current = nextDraft;
    setDocuments(nextDocuments);
    setUploading(true);
    try {
      await saveStudyDraft(user.uid, page, nextDraft);
      setDraftStatus("Đã lưu bản nháp trên thiết bị.");
      setError("");
    } catch (err) {
      setError(`Đã gỡ tài liệu trong phiên này nhưng chưa lưu thay đổi: ${messageOf(err)}`);
    } finally {
      setUploading(false);
    }
  }

  // Kiểm tra giới hạn ảnh rồi tạo dữ liệu xem trước và inlineData cho Gemini.
  async function addChatImages(files) {
    const selected = Array.from(files || []);
    if (!selected.length) return;
    if (chatBusy) {
      setError("Đợi AI trả lời xong rồi mới thêm ảnh mới nhé.");
      return;
    }
    if (uploading) {
      setError("Đang xử lý tệp khác. Vui lòng đợi rồi thử lại.");
      return;
    }
    if (chatImages.length + selected.length > MAX_CHAT_IMAGES) {
      setError(`Mỗi tin nhắn có thể gửi tối đa ${MAX_CHAT_IMAGES} ảnh.`);
      return;
    }
    const unsupported = selected.find((file) => !CHAT_IMAGE_TYPES.has(file.type));
    if (unsupported) {
      setError(`Ảnh "${unsupported.name}" chưa được hỗ trợ. Hãy dùng JPG, PNG hoặc WebP.`);
      return;
    }
    const oversized = selected.find((file) => file.size > MAX_CHAT_IMAGE_BYTES);
    if (oversized) {
      setError(`Mỗi ảnh phải nhỏ hơn ${MAX_CHAT_IMAGE_BYTES / (1024 * 1024)} MB.`);
      return;
    }
    const currentBytes = chatImages.reduce((sum, image) => sum + image.size, 0);
    const selectedBytes = selected.reduce((sum, file) => sum + file.size, 0);
    if (currentBytes + selectedBytes > MAX_CHAT_IMAGES_TOTAL_BYTES) {
      setError(`Tổng dung lượng ảnh trong một tin nhắn không được vượt quá ${MAX_CHAT_IMAGES_TOTAL_BYTES / (1024 * 1024)} MB.`);
      return;
    }

    setUploading(true);
    setError("");
    try {
      const loaded = await Promise.all(
        selected.map(async (file, index) => {
          const preview = await readImageAsDataUrl(file);
          const data = preview.split(",", 2)[1];
          if (!data) throw new Error(`Ảnh "${file.name}" không có dữ liệu hợp lệ.`);
          return {
            id: `${Date.now()}-${index}-${file.size}`,
            name: file.name || `Ảnh ${index + 1}`,
            size: file.size,
            preview,
            inlineData: { mimeType: file.type, data },
          };
        }),
      );
      setChatImages((current) => [...current, ...loaded]);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setUploading(false);
    }
  }

  // Chặn thao tác dán ảnh mặc định và đưa ảnh clipboard vào danh sách chờ gửi.
  function pasteChatImages(event) {
    const images = Array.from(event.clipboardData?.items || [])
      .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
      .map((item) => item.getAsFile())
      .filter(Boolean);
    if (!images.length) return;
    event.preventDefault();
    addChatImages(images);
  }

  // Gỡ ảnh chưa gửi khỏi danh sách đính kèm.
  function removeChatImage(id) {
    setChatImages((current) => current.filter((image) => image.id !== id));
  }

  async function submitStudyAction(event, action) {
    // Dùng cùng bộ nguồn để tạo tóm tắt, flashcard hoặc quiz theo trang hiện tại.
    event.preventDefault();
    if (!draftLoaded) {
      setError("Đang khôi phục bản nháp đã lưu. Vui lòng đợi một chút rồi thử lại.");
      return;
    }
    if (text.trim().length < 20 && documents.length === 0) {
      setError("Hãy nhập nội dung bài học hoặc tải lên ít nhất một tệp.");
      return;
    }
    if (sourceTextLength([...documents, ...(text.trim() ? [{ text: text.trim() }] : [])]) > MAX_STUDY_TOTAL_TEXT_CHARS) {
      setError(`Tổng nội dung vượt quá ${MAX_STUDY_TOTAL_TEXT_CHARS.toLocaleString("vi-VN")} ký tự.`);
      return;
    }
    setError("");
    setBusy(true);
    try {
      const label = title.trim() || documents.map((document) => document.name).join(", ").slice(0, 100) || text.trim().slice(0, 48);
      const source = [
        ...(text.trim() ? [{ name: "Nội dung nhập", text: text.trim() }] : []),
        ...documents,
      ];
      if (action === "summary") {
        const summary = await summarizeDocument(source);
        setResult({ type: "summary", title: label, content: summary });
        try {
          const summaryId = await saveStudyItem(
            user.uid,
            "summaries",
            { title: label, content: summary },
            { icon: "📄", text: `Tóm tắt tài liệu "${label}"` },
          );
          setResult((current) =>
            current?.type === "summary" && current.content === summary
              ? { ...current, id: summaryId }
              : current,
          );
        } catch (saveError) {
          setError(`Đã tạo bản tóm tắt nhưng chưa lưu vào thư viện: ${messageOf(saveError)}`);
        }
      } else if (action === "flashcards") {
        const cards = (await createFlashcards(source, count)).map((card) => ({
          ...card,
          sourceTitle: label,
          conceptId: conceptDocumentId(card.concept, label),
        }));
        const deckId = `deck-${Date.now()}`;
        const localIds = cards.map((_, index) => `${deckId}-${index}`);
        setReviewedCards([]);
        setResult({
          type: "flashcards",
          cards: cards.map((card, index) => ({ ...card, id: localIds[index], saved: false })),
          index: 0,
          flipped: false,
        });
        try {
          const ids = await saveStudyItems(
            user.uid,
            "flashcards",
            cards.map((card, index) => ({
              ...card,
              sourceTitle: label,
              deckId,
              deckOrder: index,
              reviewCount: 0,
              reviewIntervalDays: 0,
              nextReviewAt: Date.now(),
            })),
            { icon: "🗂️", text: `Tạo ${cards.length} flashcard từ "${label}"` },
          );
          setResult((current) => {
            if (current?.type !== "flashcards") return current;
            return {
              ...current,
              cards: current.cards.map((card) => {
                const index = localIds.indexOf(card.id);
                return index === -1 ? card : { ...card, id: ids[index], saved: true };
              }),
            };
          });
        } catch (saveError) {
          setError(`Đã tạo flashcard nhưng chưa lưu vào thư viện: ${messageOf(saveError)}`);
        }
      } else if (action === "quiz" || action === "assessment") {
        const questions = (await createQuiz(source, action === "assessment" ? 5 : count, {
          weakConcepts: action === "assessment"
            ? []
            : weakConcepts.map(({ name, effectiveMastery, attempts }) => ({
                name,
                effectiveMastery,
                attempts,
              })),
          baselineAssessment: action === "assessment",
          learningStyle: studyPreferences?.learningStyle || "mixed",
        })).map((question) => ({
          ...question,
          sourceTitle: label,
          conceptId: conceptDocumentId(question.concept, label),
        }));
        const quizResult = {
          type: "quiz",
          title: action === "assessment" ? `Kiểm tra đầu vào · ${label}` : label,
          mode: action,
          questions,
          responses: Array(questions.length).fill(null),
          confidenceByQuestion: Array(questions.length).fill(0.75),
          runId: Date.now(),
          index: 0,
          selected: null,
          confidence: 0.75,
          score: 0,
          finished: false,
          quizId: null,
        };
        setResult(quizResult);
        try {
          const quizId = await saveStudyItem(
            user.uid,
            "quizzes",
            {
              title: quizResult.title,
              questions,
              total: questions.length,
              score: null,
              completed: false,
              mode: action,
            },
            {
              icon: "📝",
              text: `${action === "assessment" ? "Kiểm tra đầu vào" : "Tạo quiz"} ${questions.length} câu từ "${label}"`,
            },
          );
          setResult((current) =>
            current?.type === "quiz" && current.questions === questions
              ? { ...current, quizId }
              : current,
          );
        } catch (saveError) {
          setError(`Đã tạo quiz nhưng chưa lưu vào thư viện: ${messageOf(saveError)}`);
        }
      }
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  async function sendMessage(event) {
    // Gửi câu hỏi, tài liệu và ảnh; chỉ lưu tên ảnh trong lịch sử, không lưu dữ liệu ảnh.
    event.preventDefault();
    const prompt = chatText.trim();
    if ((!prompt && !chatImages.length) || chatBusy) return;
    if (!draftLoaded) {
      setError("Đang khôi phục tài liệu đã lưu. Vui lòng đợi một chút rồi thử lại.");
      return;
    }
    if (sourceTextLength(documents) > MAX_STUDY_TOTAL_TEXT_CHARS) {
      setError(`Tổng nội dung tài liệu vượt quá ${MAX_STUDY_TOTAL_TEXT_CHARS.toLocaleString("vi-VN")} ký tự.`);
      return;
    }
    const requestPrompt = prompt || "Hãy mô tả và phân tích nội dung của hình ảnh được đính kèm.";
    const displayPrompt = [
      prompt || "Hãy phân tích ảnh đính kèm.",
      ...chatImages.map((image) => `[Ảnh: ${image.name}]`),
    ].join("\n");
    const imageSources = chatImages.map(({ name, inlineData }) => ({ name, inlineData }));
    setError("");
    setChatText("");
    setChatBusy(true);
    setStreamingMessage({ question: displayPrompt, answer: "" });
    try {
      const answer = await tutorChat(
        requestPrompt,
        messages,
        [...documents, ...imageSources],
        (chunk, options = {}) => {
          setStreamingMessage((current) =>
            current
              ? { ...current, answer: options.reset ? chunk : current.answer + chunk }
              : current,
          );
        },
        {
          explanationLevel,
          learningStyle: studyPreferences?.learningStyle || "mixed",
          weakConcepts: weakConcepts.map((concept) => concept.name),
        },
      );
      setStreamingMessage(null);
      setChatImages([]);
      const now = Date.now();
      setMessages((current) => {
        const next = [
          ...current,
          { id: `sent-${now}`, role: "user", text: displayPrompt },
          { id: `reply-${now + 1}`, role: "assistant", text: answer },
        ].slice(-50);
        saveChatHistory(user.uid, next).catch((err) => {
          setError(`Tin nhắn đã hiển thị nhưng chưa lưu cục bộ được: ${messageOf(err)}`);
        });
        return next;
      });
      saveChatExchange(user.uid, displayPrompt, answer).catch((err) => {
        setError(`Tin nhắn đã hiển thị nhưng chưa lưu được: ${messageOf(err)}`);
      });
    } catch (err) {
      setError(messageOf(err));
      setChatText(prompt);
    } finally {
      setStreamingMessage(null);
      setChatBusy(false);
    }
  }

  async function changeExplanationLevel(level) {
    setExplanationLevel(level);
    if (!onUpdateStudyPreferences) return;
    try {
      await onUpdateStudyPreferences({ explanationLevel: level });
    } catch (saveError) {
      setError(`Đã đổi mức giải thích trong phiên này nhưng chưa lưu được: ${messageOf(saveError)}`);
    }
  }

  async function selectQuizAnswer(index) {
    const run = result;
    if (busy || run?.type !== "quiz" || run.selected !== null) return;
    const answerKey = `${run.quizId || run.runId}:${run.index}`;
    if (answeringQuestionRef.current === answerKey) return;
    answeringQuestionRef.current = answerKey;
    const question = run.questions[run.index];
    const responses = [...(run.responses || Array(run.questions.length).fill(null))];
    const confidenceByQuestion = [
      ...(run.confidenceByQuestion || Array(run.questions.length).fill(0.75)),
    ];
    confidenceByQuestion[run.index] = run.confidence;
    responses[run.index] = index;
    setResult({
      ...run,
      selected: index,
      responses,
      confidenceByQuestion,
      score: run.score + (index === question.answer ? 1 : 0),
    });
    if (!run.quizId) return;

    setBusy(true);
    setError("");
    try {
      await recordQuizAnswer(user.uid, run.quizId, run.index, index, run.confidence);
    } catch (err) {
      setError(`Đáp án đã ghi nhận trong phiên này nhưng chưa lưu được tiến độ khái niệm: ${messageOf(err)}`);
    } finally {
      setBusy(false);
    }
  }

  async function nextQuizQuestion() {
    // Chuyển câu tiếp theo; đến câu cuối thì lưu điểm và đánh dấu bài đã hoàn thành.
    const run = result;
    if (run.index + 1 < run.questions.length) {
      setResult({ ...run, index: run.index + 1, selected: null, confidence: 0.75 });
      return;
    }
    const score = run.score;
    setResult({ ...run, finished: true });
    setBusy(true);
    setError("");
    try {
      const activity = {
        icon: "📝",
        text: `Hoàn thành quiz "${run.title}" – ${score}/${run.questions.length}`,
      };
      if (run.quizId) {
        for (const [questionIndex, selectedIndex] of (run.responses || []).entries()) {
          if (selectedIndex === null) continue;
          try {
            await recordQuizAnswer(
              user.uid,
              run.quizId,
              questionIndex,
              selectedIndex,
              run.confidenceByQuestion?.[questionIndex] ?? 0.75,
            );
          } catch (progressError) {
            setError(`Quiz đang lưu tiến độ khái niệm: ${messageOf(progressError)}`);
          }
        }
        await updateQuizResult(user.uid, run.quizId, score, run.questions.length, activity);
      } else {
        const quizId = await saveStudyItem(
          user.uid,
          "quizzes",
          {
            title: run.title,
            questions: run.questions,
            score,
            total: run.questions.length,
            completed: true,
            mode: run.mode,
          },
          activity,
        );
        for (const [questionIndex, selectedIndex] of (run.responses || []).entries()) {
          if (selectedIndex === null) continue;
          try {
            await recordQuizAnswer(
              user.uid,
              quizId,
              questionIndex,
              selectedIndex,
              run.confidenceByQuestion?.[questionIndex] ?? 0.75,
            );
          } catch (progressError) {
            setError(`Quiz đã lưu nhưng chưa cập nhật được tiến độ khái niệm: ${messageOf(progressError)}`);
          }
        }
      }
    } catch (err) {
      setError(`Quiz đã hoàn thành nhưng chưa lưu được điểm: ${messageOf(err)}`);
    } finally {
      setBusy(false);
    }
  }

  const [heading, icon] = TITLES[page] || TITLES.chat;

  // Chọn giao diện chat hoặc biểu mẫu/kết quả tương ứng với chức năng đang mở.
  return (
    <div className="sw">
      <style>{CSS}</style>
      <header className="sw-top">
        <button type="button" className="sw-back" onClick={onBack}>← Dashboard</button>
        <strong>Student<span>AI</span></strong>
        <span className="sw-account">{user.displayName || user.email}</span>
      </header>
      <main className="sw-main">
        <p className="sw-eyebrow">{icon} HỌC CÙNG AI</p>
        <h1>{heading}</h1>
        <p className="sw-intro">Văn bản trích xuất và bản nháp được đồng bộ theo tài khoản; tệp gốc không được tải lên.</p>
        <p className="sw-draft-status" role="status">{draftStatus}</p>
        {error && <p className="sw-error" role="alert">{error}</p>}

        {page === "chat" ? (
          <section className="sw-card sw-chat">
            <div className="sw-chat-sources">
              <label className="sw-file">
                Tài liệu tham khảo (PDF, DOCX, PPTX, TXT)
                <input
                  type="file"
                  accept=".pdf,.docx,.pptx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/plain"
                  multiple
                  disabled={uploading || !draftLoaded}
                  onChange={addDocuments}
                />
              </label>
              <p className="sw-upload-hint">
                Tối đa {MAX_STUDY_FILES} tệp, {MAX_STUDY_FILE_BYTES / (1024 * 1024)} MB mỗi tệp, 50 MB tổng dung lượng và{" "}
                {MAX_STUDY_TOTAL_TEXT_CHARS.toLocaleString("vi-VN")} ký tự văn bản.
                {" "}Tài liệu được giữ trên thiết bị này; nhấn “Xóa” để gỡ khi không cần.
                {uploading ? " Đang xử lý và lưu tài liệu…" : ""}
              </p>
              {documents.length > 0 && (
                <ul className="sw-document-list">
                  {documents.map((document) => (
                    <li key={document.id}>
                      <span>{document.name}</span>
                      <button
                        type="button"
                        disabled={uploading || busy}
                        aria-label={`Xóa ${document.name}`}
                        onClick={() => removeDocument(document.id)}
                      >
                        Xóa
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="sw-messages" aria-live="polite">
              {messages.length === 0 && !chatBusy && (
                <p className="sw-empty">Xin chào! Hãy hỏi mình về bài học hoặc chủ đề bạn đang cần hiểu nhé.</p>
              )}
              {messages.map((message) => (
                <div key={message.id} className={`sw-message ${message.role === "user" ? "user" : ""}`}>
                  <span>{message.role === "user" ? "Bạn" : "Gia sư AI"}</span>
                  {message.role === "user"
                    ? <p className="sw-plain-text">{message.text}</p>
                    : <MathText>{message.text}</MathText>}
                </div>
              ))}
              {streamingMessage && (
                <>
                  <div className="sw-message user">
                    <span>Bạn</span>
                    <p className="sw-plain-text">{streamingMessage.question}</p>
                  </div>
                  <div className="sw-message">
                    <span>Gia sư AI</span>
                    <MathText>{streamingMessage.answer || "Gia sư đang suy nghĩ…"}</MathText>
                  </div>
                </>
              )}
            </div>
            <form className="sw-chat-form" onSubmit={sendMessage}>
              {chatImages.length > 0 && (
                <div className="sw-chat-image-previews" aria-label="Ảnh chờ gửi">
                  {chatImages.map((image) => (
                    <div className="sw-chat-image-preview" key={image.id}>
                      <img src={image.preview} alt={image.name} />
                      <span title={image.name}>{image.name}</span>
                      <button
                        type="button"
                        disabled={chatBusy || uploading}
                        aria-label={`Gỡ ảnh ${image.name}`}
                        onClick={() => removeChatImage(image.id)}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <label className="sw-chat-level">
                <span>Mức giải thích</span>
                <select
                  value={explanationLevel}
                  onChange={(event) => changeExplanationLevel(event.target.value)}
                  disabled={chatBusy}
                  aria-label="Chọn mức độ giải thích của gia sư AI"
                >
                  <option value="simple">Đơn giản</option>
                  <option value="normal">Vừa phải</option>
                  <option value="deep">Chuyên sâu</option>
                </select>
              </label>
              <textarea
                value={chatText}
                onChange={(event) => setChatText(event.target.value)}
                onPaste={pasteChatImages}
                placeholder="Nhập câu hỏi hoặc dán ảnh bằng Ctrl+V…"
                rows={2}
              />
              <div className="sw-chat-form-actions">
                <label className="sw-chat-image-button">
                  + Chọn ảnh
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    disabled={chatBusy || uploading}
                    onChange={(event) => {
                      addChatImages(event.target.files);
                      event.target.value = "";
                    }}
                  />
                </label>
                <button
                  type="submit"
                  disabled={chatBusy || uploading || !draftLoaded || (!chatText.trim() && !chatImages.length)}
                >
                  {chatBusy ? "Đang trả lời…" : "Gửi câu hỏi"}
                </button>
              </div>
              <small className="sw-chat-image-hint">
                Dán ảnh bằng Ctrl+V hoặc chọn JPG, PNG, WebP. Tối đa 4 ảnh, 5 MB mỗi ảnh và 10 MB tổng.
                {uploading ? " Đang đọc ảnh…" : ""}
              </small>
            </form>
          </section>
        ) : result?.type === "summary" ? (
          <section className="sw-card">
            <SummaryContent content={result.content} />
            <button type="button" className="sw-secondary" onClick={() => setResult(null)}>Tạo tóm tắt khác</button>
          </section>
        ) : result?.type === "flashcards" ? (
          <section className="sw-card sw-review">
            <p className="sw-counter">Thẻ {result.index + 1}/{result.cards.length}</p>
            <button
              type="button"
              className="sw-flashcard"
              onClick={() => setResult({ ...result, flipped: !result.flipped })}
              aria-label="Lật thẻ để xem đáp án"
            >
              <small>{result.flipped ? "ĐÁP ÁN" : "CÂU HỎI"}</small>
              {result.cards[result.index].concept && (
                <small className="sw-concept">{result.cards[result.index].concept}</small>
              )}
              <MathText inline className="sw-flashcard-text">
                {result.flipped ? result.cards[result.index].back : result.cards[result.index].front}
              </MathText>
              <span className="sw-flip-hint">Chạm để lật thẻ</span>
              {result.flipped && result.cards[result.index].source && (
                <small className="sw-citation">Nguồn: {result.cards[result.index].source}</small>
              )}
            </button>
            <div className="sw-actions">
              <button
                type="button"
                className="sw-secondary"
                disabled={
                  !result.flipped ||
                  result.cards[result.index].saved === false ||
                  reviewedCards.includes(result.cards[result.index].id)
                }
                onClick={async () => {
                  try {
                    const id = result.cards[result.index].id;
                    await reviewFlashcard(user.uid, id);
                    setReviewedCards((current) => [...current, id]);
                  } catch (err) {
                    setError(messageOf(err));
                  }
                }}
              >
                Đã ôn thẻ này
              </button>
              <button
                type="button"
                onClick={() =>
                  result.index + 1 < result.cards.length
                    ? setResult({ ...result, index: result.index + 1, flipped: false })
                    : setResult(null)
                }
              >
                {result.index + 1 < result.cards.length ? "Thẻ tiếp theo →" : "Hoàn thành"}
              </button>
            </div>
          </section>
        ) : result?.type === "quiz" ? (
          <section className="sw-card">
            {result.finished ? (
              <div className="sw-finished">
                <span>🎉</span>
                <h2>Điểm của bạn</h2>
                <strong>{((result.score / result.questions.length) * 10).toFixed(1)} / 10</strong>
                <p>Đúng {result.score}/{result.questions.length} câu. Bài quiz đã hoàn thành.</p>
                <button type="button" disabled={busy} onClick={() => setResult(null)}>
                  {busy ? "Đang lưu điểm…" : "Làm đề mới"}
                </button>
              </div>
            ) : (
              <>
                <p className="sw-counter">Câu {result.index + 1}/{result.questions.length}</p>
                <h2><MathText inline>{result.questions[result.index].q}</MathText></h2>
                <fieldset className="sw-confidence" disabled={result.selected !== null || busy}>
                  <legend>Trước khi chọn đáp án, bạn tự tin mức nào?</legend>
                  <div>
                    {[
                      { value: 0.35, label: "Chưa chắc" },
                      { value: 0.75, label: "Khá chắc" },
                      { value: 1.15, label: "Rất chắc" },
                    ].map((option) => (
                      <button
                        type="button"
                        key={option.value}
                        aria-pressed={result.confidence === option.value}
                        className={result.confidence === option.value ? "selected" : ""}
                        onClick={() =>
                          setResult((current) =>
                            current?.type === "quiz" && current.selected === null
                              ? { ...current, confidence: option.value }
                              : current,
                          )
                        }
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <div className="sw-options">
                  {result.questions[result.index].options.map((option, index) => (
                    <button
                      type="button"
                      key={`${result.index}-${index}`}
                      disabled={result.selected !== null}
                      className={
                        result.selected === null
                          ? ""
                          : index === result.questions[result.index].answer
                            ? "correct"
                            : index === result.selected
                              ? "incorrect"
                              : ""
                      }
                      onClick={() => selectQuizAnswer(index)}
                    >
                      {String.fromCharCode(65 + index)}. <MathText inline>{option}</MathText>
                    </button>
                  ))}
                </div>
                {result.selected !== null && (
                  <>
                    <p className="sw-confidence-note">
                      Đã ghi nhận mức tự tin để điều chỉnh lịch ôn và độ khó cho phù hợp.
                    </p>
                    <p className="sw-explain">
                      💡 <MathText inline>{result.questions[result.index].explain || "Hãy ghi nhớ ý chính của câu hỏi này."}</MathText>
                    </p>
                    {result.questions[result.index].source && (
                      <p className="sw-citation">Nguồn: {result.questions[result.index].source}</p>
                    )}
                    <button type="button" onClick={nextQuizQuestion} disabled={busy}>
                      {busy ? "Đang lưu…" : result.index + 1 === result.questions.length ? "Xem kết quả" : "Câu tiếp theo →"}
                    </button>
                  </>
                )}
              </>
            )}
          </section>
        ) : (
          <>
            <form className="sw-card sw-source" onSubmit={(event) => submitStudyAction(event, page)}>
              <label>
                Tên tài liệu / chủ đề
                <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ví dụ: Sinh học – Quang hợp" />
              </label>
              <label>
                Nội dung bài học
                <textarea value={text} onChange={(event) => setText(event.target.value)} placeholder="Dán nội dung bài học hoặc ghi chủ đề muốn học…" rows={9} />
              </label>
              <div className="sw-form-row">
                <label className="sw-file">
                  Thêm tài liệu (PDF, DOCX, PPTX, TXT)
                  <input
                    type="file"
                    accept=".pdf,.docx,.pptx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/plain"
                    multiple
                    disabled={uploading || !draftLoaded}
                    onChange={addDocuments}
                  />
                </label>
                {(page === "flashcards" || page === "quiz") && (
                  <label>
                    {page === "flashcards" ? "Số thẻ" : "Số câu"}
                    <select value={count} onChange={(event) => setCount(Number(event.target.value))}>
                      {[5, 10, 15, 20].map((number) => <option key={number} value={number}>{number}</option>)}
                    </select>
                  </label>
                )}
              </div>
              <p className="sw-upload-hint">
                Tối đa {MAX_STUDY_FILES} tệp, {MAX_STUDY_FILE_BYTES / (1024 * 1024)} MB mỗi tệp, 50 MB tổng dung lượng và{" "}
                {MAX_STUDY_TOTAL_TEXT_CHARS.toLocaleString("vi-VN")} ký tự văn bản.
                {" "}Tài liệu được giữ trên thiết bị này; nhấn “Xóa” để gỡ khi không cần.
                {uploading ? " Đang xử lý và lưu tài liệu…" : ""}
              </p>
              {documents.length > 0 && (
                <ul className="sw-document-list">
                  {documents.map((document) => (
                    <li key={document.id}>
                      <span>📄 {document.name} · {(document.size / (1024 * 1024)).toFixed(2)} MB</span>
                      <button
                        type="button"
                        disabled={uploading || busy}
                        aria-label={`Xóa ${document.name}`}
                        onClick={() => removeDocument(document.id)}
                      >
                        Xóa
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {page === "summary" && (
                <button
                  type="button"
                  className="sw-secondary"
                  disabled={busy || uploading || !draftLoaded}
                  onClick={(event) => submitStudyAction(event, "assessment")}
                >
                  Kiểm tra đầu vào (5 câu)
                </button>
              )}
              <button type="submit" disabled={busy || uploading || !draftLoaded}>{busy ? "AI đang xử lý…" : page === "summary" ? "Tóm tắt tài liệu" : page === "flashcards" ? "Tạo flashcard" : "Tạo đề luyện tập"}</button>
            </form>
            {page === "flashcards" && savedCards.length > 0 && (
              <section className="sw-card sw-saved">
                <h2>Thẻ đã lưu</h2>
                <ul>
                  {savedCards.map((card) => (
                    <li key={card.id}>
                      <span>{card.front}</span>
                      <button type="button" onClick={() => setResult({ type: "flashcards", cards: [card], index: 0, flipped: false })}>
                        Ôn thẻ
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {page === "summary" && recentSummaries.length > 0 && (
              <section className="sw-card sw-saved">
                <h2>Tóm tắt đã lưu</h2>
                <ul>
                  {recentSummaries.map((summary) => (
                    <li key={summary.id}>
                      <span>{summary.title}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setResult({
                            type: "summary",
                            id: summary.id,
                            title: summary.title,
                            content: summary.content,
                          })
                        }
                      >
                        Xem lại
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}

// CSS giao diện của workspace được đặt cùng component để đóng gói kiểu hiển thị.
const CSS = `
.sw { min-height:100vh; color:#f8f9ff; background:radial-gradient(ellipse at 50% -10%,#2a2f6b 0%,transparent 55%),#0a0d1a; font-family:system-ui,-apple-system,"Segoe UI",sans-serif; }
.sw *, .sw *::before, .sw *::after { box-sizing:border-box; }
.sw-top { max-width:1100px; margin:auto; padding:18px 20px; display:flex; align-items:center; justify-content:space-between; border-bottom:1px solid rgba(255,255,255,.08); }
.sw-top strong { font-size:20px; }.sw-top strong span { color:#a5b4fc; }.sw-account { max-width:35%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#aab3d6; font-size:13px; }
.sw-back,.sw button { border:1px solid rgba(255,255,255,.14); border-radius:12px; padding:10px 15px; color:#fff; background:rgba(255,255,255,.08); font:inherit; font-weight:600; cursor:pointer; }
.sw button:hover:not(:disabled) { background:rgba(129,140,248,.26); }.sw button:disabled { opacity:.5; cursor:not-allowed; }
.sw-main { width:min(820px,100%); margin:auto; padding:54px 20px 70px; }.sw-eyebrow { margin:0 0 10px; color:#c4b5fd; font-size:13px; font-weight:700; letter-spacing:.12em; }.sw-main h1 { margin:0; font-size:clamp(28px,5vw,40px); }.sw-intro { margin:10px 0 26px; color:#aab3d6; }
.sw-card { padding:24px; border:1px solid rgba(255,255,255,.12); border-radius:20px; background:rgba(255,255,255,.055); box-shadow:0 20px 60px rgba(0,0,0,.18); }.sw-error { padding:12px 14px; border-radius:10px; color:#fecaca; background:rgba(248,113,113,.14); }.sw-source label { display:grid; gap:8px; margin-bottom:18px; color:#d5daf4; font-size:14px; }
.sw input:not([type=file]),.sw textarea,.sw select { width:100%; padding:12px 14px; border:1px solid rgba(255,255,255,.14); border-radius:11px; outline:none; background:#101428; color:#fff; font:inherit; }.sw textarea { resize:vertical; line-height:1.55; }.sw input:focus,.sw textarea:focus,.sw select:focus { border-color:#818cf8; box-shadow:0 0 0 3px rgba(129,140,248,.17); }.sw input::placeholder,.sw textarea::placeholder { color:#7580a7; }
.sw-form-row { display:flex; align-items:end; justify-content:space-between; gap:18px; }.sw-form-row label { min-width:140px; }.sw-form-row .sw-file { flex:1; }.sw-file input { display:block; max-width:100%; margin-top:8px; color:#aab3d6; }.sw-source > button,.sw-finished button { border:0; background:linear-gradient(120deg,#6366f1,#a855f7 65%,#ec4899); }.sw-upload-hint { margin:0 0 16px; color:#8994b8; font-size:12px; }.sw-document-list { list-style:none; margin:0 0 18px; padding:0; }.sw-document-list li { display:flex; justify-content:space-between; align-items:center; gap:12px; padding:8px 10px; border:1px solid rgba(255,255,255,.09); border-radius:9px; color:#cbd2ef; font-size:13px; }.sw-document-list li+li { margin-top:7px; }.sw-document-list li span { overflow-wrap:anywhere; }.sw-document-list button { flex-shrink:0; padding:4px 10px; color:#fca5a5; }
.sw-chat { display:flex; flex-direction:column; height:min(68vh,680px); min-height:400px; padding:0; overflow:hidden; }.sw-chat-sources { flex-shrink:0; max-height:220px; overflow:auto; padding:16px 18px 0; border-bottom:1px solid rgba(255,255,255,.1); }.sw-chat-sources .sw-file { display:block; color:#d5daf4; font-size:14px; }.sw-chat-sources .sw-upload-hint { margin-top:10px; }.sw-chat-sources .sw-document-list { margin-bottom:14px; }.sw-messages { flex:1; overflow:auto; padding:22px; }.sw-empty,.sw-thinking { color:#9ba6cb; text-align:center; }.sw-message { width:fit-content; max-width:85%; margin:0 0 14px; padding:12px 15px; border:1px solid rgba(255,255,255,.08); border-radius:15px 15px 15px 4px; background:rgba(255,255,255,.07); }.sw-message.user { margin-left:auto; border-radius:15px 15px 4px 15px; background:rgba(99,102,241,.24); }.sw-message > span { color:#a5b4fc; font-size:12px; font-weight:700; }.sw-message p { margin:5px 0 0; line-height:1.6; }.sw-message .sw-plain-text { white-space:pre-wrap; }.sw-chat-form { display:flex; align-items:end; gap:12px; padding:14px; border-top:1px solid rgba(255,255,255,.1); }.sw-chat-form textarea { flex:1; }.sw-chat-form button { min-height:46px; }
.sw-result { margin:18px 0 24px; color:#e1e5fa; white-space:pre-wrap; line-height:1.75; }.sw-secondary { margin-right:10px; }.sw-review { text-align:center; }.sw-counter { color:#aab3d6; }.sw-flashcard { display:flex; flex-direction:column; align-items:center; justify-content:center; width:100%; min-height:260px; gap:18px; padding:32px!important; background:linear-gradient(140deg,rgba(99,102,241,.25),rgba(168,85,247,.16))!important; }.sw-flashcard small { color:#c4b5fd; letter-spacing:.15em; }.sw-flashcard .sw-concept { letter-spacing:0; color:#a5b4fc; font-size:12px; }.sw-flashcard .sw-flashcard-text { color:#f8f9ff; font-size:clamp(20px,4vw,30px); line-height:1.45; }.sw-flashcard .sw-flashcard-text strong { color:#e0e7ff; }.sw-flashcard .sw-flip-hint { color:#aab3d6; font-size:13px; }.sw-citation { display:block; color:#9ba6cb; font-size:12px; line-height:1.45; }.sw-actions { display:flex; justify-content:center; gap:10px; margin-top:20px; }.sw-options { display:grid; gap:10px; margin:22px 0; }.sw-options button { text-align:left; }.sw-options button.correct { border-color:#34d399; background:rgba(16,185,129,.2); }.sw-options button.incorrect { border-color:#f87171; background:rgba(239,68,68,.18); }.sw-explain { color:#cbd5e1; line-height:1.55; }.sw-finished { text-align:center; }.sw-finished>span { font-size:38px; }.sw-finished h2 { margin:8px 0; }.sw-finished strong { display:block; margin:14px; font-size:42px; color:#c4b5fd; }.sw-finished p { color:#aab3d6; }
.sw-saved { margin-top:18px; }.sw-saved ul { list-style:none; margin:0; padding:0; }.sw-saved li { display:flex; align-items:center; justify-content:space-between; gap:16px; padding:12px 0; border-top:1px solid rgba(255,255,255,.08); }.sw-saved li span { line-height:1.5; }
@media(max-width:600px) { .sw-main { padding-top:36px; }.sw-card { padding:18px; }.sw-account { display:none; }.sw-form-row { align-items:stretch; flex-direction:column; }.sw-form-row label { width:100%; }.sw-chat { min-height:360px; }.sw-chat-form { align-items:stretch; flex-direction:column; }.sw-actions { flex-direction:column; }.sw-message { max-width:95%; } }
@media(prefers-reduced-motion:reduce) { .sw * { scroll-behavior:auto!important; } }
.sw-message .math-text:not(.math-text-inline) { margin-top:5px; }
.sw-options .math-text-inline { color:inherit; }
.sw-explain .math-text-inline { color:inherit; }
.sw-chat-form { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:end; gap:10px 12px; }
.sw-chat-form textarea { min-height:46px; }
.sw-chat-form-actions { display:flex; align-items:center; gap:10px; }
.sw-chat-form-actions button { min-height:46px; }
.sw-chat-level { grid-column:1/-1; display:flex; align-items:center; gap:10px; color:#c7d2fe; font-size:12px; font-weight:600; }
.sw-chat-level select { width:auto; min-width:138px; padding:8px 11px; border:1px solid rgba(255,255,255,.14); border-radius:9px; color:#e7e8f5; background:#101428; font:inherit; }
.sw-chat-level select:focus { outline:2px solid rgba(129,140,248,.45); border-color:#818cf8; }
.sw-chat-form textarea { grid-column:1; }
.sw-chat-form-actions { grid-column:2; }
.sw-chat-image-hint { grid-column:1/-1; }
.sw-chat-image-button { position:relative; display:inline-flex; align-items:center; justify-content:center; min-height:46px; padding:0 12px; border:1px solid rgba(255,255,255,.14); border-radius:12px; color:#d5daf4; background:rgba(255,255,255,.06); font-size:13px; font-weight:600; cursor:pointer; }
.sw-chat-image-button:hover { background:rgba(129,140,248,.2); }
.sw-chat-image-button input { position:absolute; width:1px; height:1px; opacity:0; }
.sw-chat-image-previews,.sw-chat-image-hint { grid-column:1/-1; }
.sw-chat-image-previews { display:flex; flex-wrap:wrap; gap:8px; }
.sw-chat-image-preview { position:relative; display:flex; align-items:center; gap:8px; max-width:220px; padding:5px 30px 5px 5px; border:1px solid rgba(255,255,255,.12); border-radius:10px; background:rgba(255,255,255,.05); }
.sw-chat-image-preview img { width:48px; height:48px; border-radius:6px; object-fit:cover; }
.sw-chat-image-preview span { overflow:hidden; color:#cbd2ef; font-size:12px; text-overflow:ellipsis; white-space:nowrap; }
.sw-chat-image-preview button { position:absolute; top:4px; right:4px; min-width:22px; min-height:22px; padding:0; }
.sw-chat-image-hint { color:#8994b8; font-size:11px; }
.sw-draft-status { margin:-17px 0 22px; color:#8792b7; font-size:12px; }
@media(max-width:600px) { .sw-chat-form { grid-template-columns:1fr; }.sw-chat-form-actions { grid-column:1; justify-content:space-between; }.sw-chat-form textarea,.sw-chat-image-hint { grid-column:1; } }
.sw-confidence { margin:18px 0 0; padding:10px 12px 12px; border:1px solid rgba(255,255,255,.1); border-radius:12px; }
.sw-confidence legend { padding:0 6px; color:#c7d2fe; font-size:12px; }
.sw-confidence > div { display:flex; flex-wrap:wrap; gap:8px; }
.sw-confidence button { padding:7px 10px; font-size:12px; }
.sw-confidence button.selected { border-color:#a78bfa; background:rgba(139,92,246,.25); }
.sw-confidence-note { margin:10px 0; color:#a5b4fc; font-size:11px; }
`;
