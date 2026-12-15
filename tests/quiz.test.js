import assert from "node:assert/strict";
import test from "node:test";
import { shuffleQuizAnswers } from "../src/quiz.js";

test("shuffles quiz options without changing the correct answer or answer-position balance", () => {
  const questions = Array.from({ length: 8 }, (_, index) => ({
    q: `Question ${index + 1}`,
    options: ["Correct", "Wrong A", "Wrong B", "Wrong C"],
    answer: 0,
  }));

  const shuffled = shuffleQuizAnswers(questions);

  assert.equal(shuffled.length, questions.length);
  shuffled.forEach((question, index) => {
    assert.equal(question.options[question.answer], "Correct");
    assert.deepEqual([...question.options].sort(), [...questions[index].options].sort());
  });
  assert.deepEqual(
    shuffled.reduce((counts, question) => {
      counts[question.answer] += 1;
      return counts;
    }, [0, 0, 0, 0]),
    [2, 2, 2, 2],
  );
});
