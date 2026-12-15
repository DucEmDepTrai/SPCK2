export function shuffleQuizAnswers(questions) {
  if (questions.length < 2) return questions;
  const firstAnswerPosition = Math.floor(Math.random() * 4);
  return questions.map((question, questionIndex) => {
    const correctAnswer = question.options[question.answer];
    const distractors = question.options.filter((_, optionIndex) => optionIndex !== question.answer);
    for (let index = distractors.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [distractors[index], distractors[swapIndex]] = [distractors[swapIndex], distractors[index]];
    }
    const answer = (firstAnswerPosition + questionIndex) % question.options.length;
    const options = [...distractors];
    options.splice(answer, 0, correctAnswer);
    return { ...question, options, answer };
  });
}
