import assert from "node:assert/strict";
import test from "node:test";
import { extractStudyDocument, MAX_STUDY_FILE_BYTES } from "../src/documents.js";

function textFile(size) {
  return {
    name: "notes.txt",
    size,
    lastModified: 1,
    text: async () => "Nội dung tài liệu đủ để tạo ghi chú.",
  };
}

test("accepts a text document at the 25 MB per-file limit", async () => {
  const document = await extractStudyDocument(textFile(MAX_STUDY_FILE_BYTES));

  assert.equal(document.size, MAX_STUDY_FILE_BYTES);
  assert.equal(document.text, "Nội dung tài liệu đủ để tạo ghi chú.");
});

test("rejects a text document larger than the per-file limit", async () => {
  await assert.rejects(
    extractStudyDocument(textFile(MAX_STUDY_FILE_BYTES + 1)),
    /vượt quá giới hạn 25 MB/,
  );
});
