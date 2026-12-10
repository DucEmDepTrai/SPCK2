export function parseCornellEntries(lines) {
  const entries = [];
  let current = null;

  for (const line of lines) {
    const cue = line.match(/^#{3,6}\s+(?:Gợi ý|Câu hỏi|Từ khóa):\s*(.+)$/i);
    if (cue) {
      current = { cue: cue[1], notes: [] };
      entries.push(current);
    } else if (current) {
      current.notes.push(line);
    }
  }

  return entries.filter((entry) => entry.notes.some((line) => line.trim()));
}
