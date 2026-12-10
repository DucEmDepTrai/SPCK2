import assert from "node:assert/strict";
import test from "node:test";
import { parseCornellEntries } from "../src/cornellNotes.js";

test("pairs Cornell cues with their notes and ignores an unanswered cue", () => {
  const entries = parseCornellEntries([
    "### Gợi ý: Con trỏ là gì?",
    "- Biến lưu địa chỉ của một vùng nhớ.",
    "### Câu hỏi: Toán tử nào lấy địa chỉ?",
    "- Toán tử `&` trả về địa chỉ của biến.",
    "### Từ khóa: Chưa có ghi chép",
  ]);

  assert.deepEqual(entries, [
    {
      cue: "Con trỏ là gì?",
      notes: ["- Biến lưu địa chỉ của một vùng nhớ."],
    },
    {
      cue: "Toán tử nào lấy địa chỉ?",
      notes: ["- Toán tử `&` trả về địa chỉ của biến."],
    },
  ]);
});
