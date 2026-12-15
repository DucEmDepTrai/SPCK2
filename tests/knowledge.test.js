import assert from "node:assert/strict";
import test from "node:test";
import { buildContextualTutorQuery } from "../src/knowledge.js";

test("builds a follow-up retrieval query from the two latest user questions", () => {
  const query = buildContextualTutorQuery(
    [
      { role: "user", text: "Giải thích định luật Newton thứ hai." },
      { role: "assistant", text: "Định luật mô tả quan hệ lực và gia tốc." },
      { role: "user", text: "Nêu trường hợp thứ hai." },
      { role: "assistant", text: "Bạn muốn hỏi trong ví dụ nào?" },
    ],
    "Giải thích lại đơn giản hơn.",
  );

  assert.equal(
    query,
    "Giải thích định luật Newton thứ hai.\nNêu trường hợp thứ hai.\nGiải thích lại đơn giản hơn.",
  );
});
