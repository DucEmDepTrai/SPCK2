import assert from "node:assert/strict";
import test from "node:test";
import { extractStudyPathSections } from "../src/studyPath.js";

test("extracts numbered lesson parts and useful review details", () => {
  const sections = extractStudyPathSections(
    "# Quang hợp\n" +
      "## Tổng quan nhanh\nThực vật chuyển hóa năng lượng ánh sáng.\n" +
      "## Phần 1: Pha sáng\n- Tạo ATP và giải phóng oxygen.\n" +
      "## Phần 2: Chu trình Calvin\n- Dùng CO2 để tạo đường.\n" +
      "## Tóm tắt cuối\nQuang hợp chuyển hóa năng lượng ánh sáng.",
  );

  assert.deepEqual(
    sections.map(({ id, title, detail }) => ({ id, title, detail })),
    [
      {
        id: "section-1",
        title: "Phần 1: Pha sáng",
        detail: "Tạo ATP và giải phóng oxygen.",
      },
      {
        id: "section-2",
        title: "Phần 2: Chu trình Calvin",
        detail: "Dùng CO2 để tạo đường.",
      },
    ],
  );
});

test("uses topic headings when older summaries lack numbered parts", () => {
  const sections = extractStudyPathSections(
    "## Tổng quan\nMột đoạn mở đầu.\n## Khái niệm con trỏ\nĐịa chỉ bộ nhớ.\n## Từ khóa\npointer",
  );

  assert.equal(sections.length, 1);
  assert.equal(sections[0].title, "Khái niệm con trỏ");
});

test("falls back to a single review step for plain-text summaries", () => {
  const sections = extractStudyPathSections("Ôn lại địa chỉ và giá trị mà con trỏ lưu trữ.");

  assert.equal(sections.length, 1);
  assert.equal(sections[0].id, "section-1");
  assert.equal(sections[0].detail, "Ôn lại địa chỉ và giá trị mà con trỏ lưu trữ.");
});
