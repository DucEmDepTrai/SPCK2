const STOP_WORDS = new Set(
  "a an and are as at be by for from in is it of on or that the this to was were with va cua la la mot nhung cac trong tren duoi voi cho khi den tu tai ve duoc co la mot nhu thi se da dang".split(
    " ",
  ),
);
const CHUNK_SIZE = 1400;
const CHUNK_OVERLAP = 180;
// Tái sử dụng chỉ mục tìm kiếm khi cùng danh sách tài liệu còn được dùng trong chat.
const searchIndexCache = new WeakMap();

// Chuẩn hóa chữ tiếng Việt thành từ khóa để việc tìm kiếm ít phụ thuộc dấu/hoa thường.
function tokens(text) {
  return text
    .toLocaleLowerCase("vi")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .match(/[\p{L}\p{N}]+/gu)
    ?.filter((token) => token.length > 1 && !STOP_WORDS.has(token)) || [];
}

function makeChunks(sources, size = CHUNK_SIZE, overlap = CHUNK_OVERLAP) {
  // Chia từng tài liệu thành đoạn có phần chồng lấp để không mất ngữ cảnh ở ranh giới.
  return sources.flatMap((source, sourceIndex) => {
    if (!source.text) return [];
    const chunks = [];
    let start = 0;
    while (start < source.text.length) {
      let end = Math.min(start + size, source.text.length);
      if (end < source.text.length) {
        const boundary = source.text.lastIndexOf("\n", end);
        const space = source.text.lastIndexOf(" ", end);
        const split = Math.max(boundary, space);
        if (split > start + size * 0.65) end = split;
      }
      const text = source.text.slice(start, end).trim();
      if (text) {
        chunks.push({
          name: source.name || `Tài liệu ${sourceIndex + 1}`,
          sourceIndex,
          number: chunks.length + 1,
          text,
        });
      }
      if (end >= source.text.length) break;
      start = Math.max(start + 1, end - overlap);
    }
    return chunks;
  });
}

function searchIndexFor(sources) {
  const cached = searchIndexCache.get(sources);
  if (cached) return cached;

  const indexed = makeChunks(sources).map((chunk) => {
    const words = tokens(chunk.text);
    const frequencies = new Map();
    words.forEach((word) => frequencies.set(word, (frequencies.get(word) || 0) + 1));
    return { ...chunk, frequencies, length: words.length };
  });
  const documentFrequency = new Map();
  indexed.forEach((chunk) => {
    chunk.frequencies.forEach((_, term) => {
      documentFrequency.set(term, (documentFrequency.get(term) || 0) + 1);
    });
  });
  const averageLength = indexed.reduce((sum, chunk) => sum + chunk.length, 0) / indexed.length || 1;
  const index = { indexed, documentFrequency, averageLength };
  searchIndexCache.set(sources, index);
  return index;
}

function rankChunks(sources, query) {
  // Xếp hạng đoạn theo mức liên quan từ khóa (BM25) để chọn bằng chứng phù hợp.
  const { indexed, documentFrequency, averageLength } = searchIndexFor(sources);
  const queryTerms = [...new Set(tokens(query))];
  if (!queryTerms.length || !indexed.length) return indexed.map((chunk) => ({ ...chunk, score: 0 }));

  return indexed
    .map((chunk) => {
      const score = queryTerms.reduce((sum, term) => {
        const frequency = chunk.frequencies.get(term) || 0;
        if (!frequency) return sum;
        const frequencyInCorpus = documentFrequency.get(term);
        const inverseFrequency = Math.log(1 + (indexed.length - frequencyInCorpus + 0.5) / (frequencyInCorpus + 0.5));
        const lengthFactor = frequency + 1.2 * (1 - 0.75 + 0.75 * (chunk.length / averageLength));
        return sum + inverseFrequency * ((frequency * 2.2) / lengthFactor);
      }, 0);
      return { ...chunk, score };
    })
    .sort((left, right) => right.score - left.score)
    .map((chunk) => ({
      name: chunk.name,
      sourceIndex: chunk.sourceIndex,
      number: chunk.number,
      text: chunk.text,
      score: chunk.score,
    }));
}

function asEvidence(chunks) {
  // Gắn nhãn tên tài liệu và số đoạn để AI có thể dẫn nguồn trong câu trả lời.
  return chunks.map(({ name, number, text }) => ({
    name,
    text: `[${name}, đoạn ${number}]\n${text}`,
  }));
}

export function retrieveRelevantEvidence(sources, query, { maxChunks = 10, maxChars = 16000 } = {}) {
  // Dùng cho chat: chỉ đưa một số đoạn liên quan nhất vào yêu cầu gửi tới AI.
  const chunks = rankChunks(sources, query);
  if (!chunks.length) return sources;

  const selected = [];
  const perSource = new Map();
  let charCount = 0;
  for (const chunk of chunks) {
    const count = perSource.get(chunk.sourceIndex) || 0;
    if (count >= 2 || charCount + chunk.text.length > maxChars) continue;
    selected.push(chunk);
    perSource.set(chunk.sourceIndex, count + 1);
    charCount += chunk.text.length;
    if (selected.length >= maxChunks) break;
  }
  if (selected.every((chunk) => chunk.score === 0)) {
    selected.sort((left, right) => left.sourceIndex - right.sourceIndex || left.number - right.number);
  }
  return [
    ...asEvidence(selected),
    ...sources.filter((source) => !source.text),
  ];
}

export function buildContextualTutorQuery(history, message) {
  const recentQuestions = history
    .filter((item) => item?.role === "user" && typeof item.text === "string")
    .slice(-2)
    .map((item) => item.text.trim().slice(-500))
    .filter(Boolean);
  const currentQuestion = typeof message === "string" ? message.trim() : "";
  return [...recentQuestions, currentQuestion].filter(Boolean).join("\n");
}

export function retrieveCoverageEvidence(sources, query, { maxChunks = 100, maxChars = 150000 } = {}) {
  // Chọn đoạn rải đều qua các tài liệu, hữu ích khi cần bao quát một bộ nguồn lớn.
  const ranked = rankChunks(sources, query);
  if (!ranked.length) return sources;

  const bySource = new Map();
  ranked.forEach((chunk) => {
    const sourceChunks = bySource.get(chunk.sourceIndex) || [];
    sourceChunks.push(chunk);
    bySource.set(chunk.sourceIndex, sourceChunks);
  });
  const sourceIds = [...bySource.keys()];
  const maxPerSource = Math.max(1, Math.floor(maxChunks / sourceIds.length));
  const selected = [];
  let charCount = 0;

  for (let index = 0; index < maxPerSource; index += 1) {
    for (const sourceId of sourceIds) {
      const chunk = bySource.get(sourceId)[index];
      if (!chunk || selected.length >= maxChunks || charCount + chunk.text.length > maxChars) continue;
      selected.push(chunk);
      charCount += chunk.text.length;
    }
  }
  return [
    ...asEvidence(selected),
    ...sources.filter((source) => !source.text),
  ];
}

export function splitSourcesIntoBatches(sources, maxChars = 36000, maxSources = 20) {
  // Chia nguồn thành các lô theo giới hạn ký tự và số tài liệu trong mỗi lô.
  const chunks = makeChunks(sources, 6000, 0);
  const batches = [];
  let batch = [];
  let size = 0;
  let sourceIds = new Set();
  for (const chunk of chunks) {
    if (
      batch.length &&
      (size + chunk.text.length > maxChars ||
        (!sourceIds.has(chunk.sourceIndex) && sourceIds.size >= maxSources))
    ) {
      batches.push(asEvidence(batch));
      batch = [];
      size = 0;
      sourceIds = new Set();
    }
    batch.push(chunk);
    size += chunk.text.length;
    sourceIds.add(chunk.sourceIndex);
  }
  if (batch.length) batches.push(asEvidence(batch));
  return batches;
}

export function sourceTextLength(sources) {
  return sources.reduce((sum, source) => sum + (source.text?.length || 0), 0);
}

export async function mapWithConcurrency(items, concurrency, callback) {
  // Chạy một số tác vụ song song có giới hạn và giữ kết quả theo đúng thứ tự đầu vào.
  const results = new Array(items.length);
  let nextIndex = 0;
  let hasFailure = false;
  let failure;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (nextIndex < items.length && !hasFailure) {
      const index = nextIndex;
      nextIndex += 1;
      try {
        results[index] = await callback(items[index], index);
      } catch (error) {
        hasFailure = true;
        failure = error;
      }
    }
  });
  await Promise.all(workers);
  if (hasFailure) throw failure;
  return results;
}
