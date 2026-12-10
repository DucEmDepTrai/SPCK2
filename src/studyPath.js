const NON_STUDY_HEADINGS =
  /^(?:tổng quan(?: nhanh)?|tóm tắt(?: nhanh| cuối)?|ý chính|từ khóa(?: cần nhớ)?|thuật ngữ|câu hỏi(?: tự kiểm tra)?|tự kiểm tra|ghi nhớ(?: cuối cùng)?|kết luận|key terms|review questions)$/i;

function cleanText(value) {
  return value
    .replace(/^#{1,6}\s*/, "")
    .replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "")
    .replace(/\*\*/g, "")
    .replace(/`/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function makeStep(section, index) {
  const detail = cleanText(section.lines.find((line) => cleanText(line)) || "");
  return {
    id: `section-${index + 1}`,
    title: section.title,
    detail: detail.slice(0, 180) || "Ôn lại ý chính và tự kiểm tra kiến thức của phần này.",
  };
}

export function extractStudyPathSections(content) {
  const lines = String(content || "").split(/\r?\n/);
  const sections = [];
  let current;

  for (const line of lines) {
    const heading = line.match(/^#{2,3}\s+(.+?)\s*$/);
    if (heading) {
      current = { title: cleanText(heading[1]), lines: [] };
      sections.push(current);
    } else if (current) {
      current.lines.push(line);
    }
  }

  const numberedSections = sections.filter((section) => {
    const title = section.title;
    return /^(?:(?:phần|chặng)\s+)?\d+\s*[:.)\-–—]\s*.+$/i.test(title);
  });
  const studySections = numberedSections.length
    ? numberedSections
    : sections.filter((section) => !NON_STUDY_HEADINGS.test(section.title));

  if (studySections.length) return studySections.map(makeStep);

  const firstText = lines.find((line) => cleanText(line));
  if (!firstText) return [];
  return [
    {
      id: "section-1",
      title: "Ôn lại toàn bộ nội dung",
      detail: cleanText(firstText).slice(0, 180),
    },
  ];
}
