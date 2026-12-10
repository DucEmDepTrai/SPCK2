import JSZip from "jszip";
import mammoth from "mammoth";

// Giới hạn kích thước đầu vào để tránh xử lý các tệp hoặc văn bản quá lớn.
export const MAX_STUDY_FILE_BYTES = 25 * 1024 * 1024;
const MAX_TEXT_CHARS = 300_000;
const TEXT_NAMESPACE = "http://schemas.openxmlformats.org/drawingml/2006/main";

function extension(name) {
  return name.toLowerCase().split(".").pop();
}

// Chuẩn hóa văn bản trích xuất và báo lỗi nếu tệp rỗng hoặc vượt giới hạn.
function limitText(text, name) {
  const cleaned = text.trim();
  if (!cleaned) throw new Error(`Không tìm thấy văn bản trong "${name}".`);
  if (cleaned.length > MAX_TEXT_CHARS) {
    throw new Error(`"${name}" có quá nhiều văn bản. Hãy chia nhỏ tài liệu (tối đa ${MAX_TEXT_CHARS.toLocaleString("vi-VN")} ký tự mỗi tệp).`);
  }
  return cleaned;
}

async function extractPowerPoint(file) {
  // PPTX là một tệp ZIP; đọc XML từng slide và ghép các đoạn chữ theo thứ tự.
  const archive = await JSZip.loadAsync(await file.arrayBuffer());
  const slideNames = Object.keys(archive.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((left, right) => {
      const leftNumber = Number(left.match(/slide(\d+)\.xml$/)[1]);
      const rightNumber = Number(right.match(/slide(\d+)\.xml$/)[1]);
      return leftNumber - rightNumber;
    });

  if (!slideNames.length) throw new Error(`Không tìm thấy nội dung slide trong "${file.name}".`);
  const slides = await Promise.all(
    slideNames.map(async (name, index) => {
      const xml = await archive.file(name).async("text");
      const document = new DOMParser().parseFromString(xml, "application/xml");
      if (document.querySelector("parsererror")) throw new Error(`Tệp "${file.name}" có slide XML không hợp lệ.`);
      const paragraphs = Array.from(document.getElementsByTagNameNS(TEXT_NAMESPACE, "p"));
      const content = paragraphs
        .map((paragraph) =>
          Array.from(paragraph.getElementsByTagNameNS(TEXT_NAMESPACE, "t"))
            .map((node) => node.textContent || "")
            .join(""),
        )
        .filter(Boolean)
        .join("\n");
      return content ? `Slide ${index + 1}\n${content}` : "";
    }),
  );
  return slides.filter(Boolean).join("\n\n");
}

async function extractPdf(file) {
  // PDF.js lấy lớp văn bản của từng trang; PDF scan cần OCR trước khi tải lên.
  const [pdfjsLib, worker] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjsLib.GlobalWorkerOptions.workerSrc = worker.default;
  const loadingTask = pdfjsLib.getDocument({ data: await file.arrayBuffer() });
  const pdf = await loadingTask.promise;
  try {
    const pages = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const text = content.items
        .map((item) => ("str" in item ? item.str : ""))
        .filter(Boolean)
        .join(" ");
      if (text) pages.push(`Trang ${pageNumber}\n${text}`);
    }
    return pages.join("\n\n");
  } finally {
    await pdf.destroy();
  }
}

export async function extractStudyDocument(file) {
  // Chọn bộ đọc theo phần mở rộng và trả về cùng một cấu trúc tài liệu cho ứng dụng.
  if (file.size > MAX_STUDY_FILE_BYTES) {
    throw new Error(`"${file.name}" vượt quá giới hạn 25 MB.`);
  }

  const type = extension(file.name);
  if (type === "pdf") {
    const text = await extractPdf(file);
    if (!text.trim()) {
      throw new Error(`Không tìm thấy văn bản trong "${file.name}". Nếu đây là PDF scan, hãy OCR tài liệu trước khi tải lên.`);
    }
    return {
      id: `${file.name}:${file.size}:${file.lastModified}`,
      name: file.name,
      size: file.size,
      text: limitText(text, file.name),
    };
  }

  let text;
  if (type === "txt") {
    text = await file.text();
  } else if (type === "docx") {
    const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    text = result.value;
  } else if (type === "pptx") {
    text = await extractPowerPoint(file);
  } else {
    throw new Error(`Định dạng "${file.name}" chưa được hỗ trợ. Hãy dùng PDF, DOCX, PPTX hoặc TXT.`);
  }

  return {
    id: `${file.name}:${file.size}:${file.lastModified}`,
    name: file.name,
    size: file.size,
    text: limitText(text, file.name),
  };
}

export const MAX_STUDY_FILES = 100;
export const MAX_STUDY_TOTAL_BYTES = 50 * 1024 * 1024;
export const MAX_STUDY_TOTAL_TEXT_CHARS = 2_000_000;

// Bản nháp và văn bản tài liệu có bản sao IndexedDB cục bộ.
const DRAFT_DB_NAME = "study-ai-drafts";
const DRAFT_STORE_NAME = "drafts";
const draftSaveQueues = new Map();

function openDraftDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DRAFT_DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(DRAFT_STORE_NAME)) {
        request.result.createObjectStore(DRAFT_STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Đọc hoặc ghi bản nháp riêng theo tài khoản và trang học (chat, summary, v.v.).
export async function loadStudyDraft(uid, page) {
  const db = await openDraftDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(DRAFT_STORE_NAME, "readonly");
    const request = transaction.objectStore(DRAFT_STORE_NAME).get(`${uid}:${page}`);
    request.onsuccess = () => {
      db.close();
      resolve(request.result || null);
    };
    request.onerror = () => {
      db.close();
      reject(request.error);
    };
    transaction.onabort = () => {
      db.close();
      reject(transaction.error || new Error("Không đọc được bản nháp đã lưu."));
    };
  });
}

export async function saveStudyDraft(uid, page, draft) {
  const key = `${uid}:${page}`;
  const savedDraft = {
    ...draft,
    updatedAt: Number.isFinite(draft.updatedAt) ? draft.updatedAt : Date.now(),
  };
  const previousSave = draftSaveQueues.get(key) || Promise.resolve();
  const save = previousSave.catch(() => undefined).then(async () => {
    const db = await openDraftDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(DRAFT_STORE_NAME, "readwrite");
      transaction.objectStore(DRAFT_STORE_NAME).put(savedDraft, key);
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
      transaction.onerror = () => {
        db.close();
        reject(transaction.error);
      };
      transaction.onabort = () => {
        db.close();
        reject(transaction.error || new Error("Không lưu được bản nháp trên thiết bị."));
      };
    });
  });
  draftSaveQueues.set(key, save);
  try {
    await save;
  } finally {
    if (draftSaveQueues.get(key) === save) draftSaveQueues.delete(key);
  }
}

export async function loadChatHistory(uid) {
  const draft = await loadStudyDraft(uid, "chat");
  return draft?.messages || [];
}

export async function saveChatHistory(uid, messages) {
  await saveStudyDraft(uid, "chat", {
    messages: messages.slice(-50),
  });
}
