const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_MASTERY = 0.5;

function clamp(value, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value));
}

function slug(value) {
  return String(value || "")
    .toLocaleLowerCase("vi")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 72);
}

export function conceptDocumentId(name, context = "") {
  const concept = slug(name);
  if (!concept) throw new Error("Tên khái niệm không hợp lệ.");
  return `${slug(context) || "general"}--${concept}`;
}

export function assertAcyclicPrerequisites(graph) {
  if (!graph || typeof graph !== "object" || Array.isArray(graph) || Object.keys(graph).length > 200) {
    throw new Error("Bản đồ kiến thức không hợp lệ.");
  }
  for (const [conceptId, prerequisiteIds] of Object.entries(graph)) {
    if (
      !conceptId ||
      conceptId.length > 160 ||
      !Array.isArray(prerequisiteIds) ||
      prerequisiteIds.length > 5 ||
      prerequisiteIds.some((id) =>
        typeof id !== "string" ||
        !id ||
        id.length > 160 ||
        id === conceptId,
      )
    ) {
      throw new Error("Quan hệ kiến thức nền không hợp lệ.");
    }
  }

  const visited = new Set();
  const active = new Set();
  const visit = (conceptId) => {
    if (active.has(conceptId)) throw new Error("Quan hệ kiến thức nền không thể tạo thành vòng lặp.");
    if (visited.has(conceptId)) return;
    active.add(conceptId);
    for (const prerequisiteId of graph[conceptId] || []) {
      if (Object.prototype.hasOwnProperty.call(graph, prerequisiteId)) visit(prerequisiteId);
    }
    active.delete(conceptId);
    visited.add(conceptId);
  };
  Object.keys(graph).forEach(visit);
  return graph;
}

export function effectiveMastery(progress, now = Date.now()) {
  const mastery = Number.isFinite(progress?.mastery)
    ? clamp(progress.mastery)
    : DEFAULT_MASTERY;
  const lastSeenAt = progress?.lastSeenAt;
  if (!Number.isFinite(lastSeenAt) || now <= lastSeenAt) return mastery;
  const days = (now - lastSeenAt) / DAY_MS;
  return clamp(mastery * (0.975 ** days));
}

export function applyConceptOutcome(
  progress,
  { correct, now = Date.now(), confidence = 1 } = {},
) {
  if (typeof correct !== "boolean" || !Number.isFinite(now)) {
    throw new Error("Kết quả học khái niệm không hợp lệ.");
  }
  const before = effectiveMastery(progress, now);
  const confidenceWeight = clamp(confidence, 0.25, 1.25);
  const incorrectMultiplier = confidenceWeight > 1
    ? 0.45
    : confidenceWeight < 0.5
      ? 0.75
      : 0.6;
  const mastery = correct
    ? before + 0.2 * (1 - before) * confidenceWeight
    : before * incorrectMultiplier;
  const correctCount = Number.isInteger(progress?.correct) ? progress.correct : 0;
  const wrongCount = Number.isInteger(progress?.wrong) ? progress.wrong : 0;
  const nextMastery = clamp(mastery);
  const reviewDays = nextMastery < 0.35
    ? 1
    : nextMastery < 0.6
      ? 2
      : nextMastery < 0.8
        ? 5
        : 14;

  return {
    mastery: nextMastery,
    correct: correctCount + (correct ? 1 : 0),
    wrong: wrongCount + (correct ? 0 : 1),
    attempts: correctCount + wrongCount + 1,
    lastSeenAt: now,
    nextReviewAt: now + reviewDays * DAY_MS,
  };
}

export function getWeakConcepts(concepts, now = Date.now(), limit = 5) {
  return concepts
    .map((concept) => ({
      ...concept,
      effectiveMastery: effectiveMastery(concept, now),
      attempts: Number.isInteger(concept.attempts)
        ? concept.attempts
        : (concept.correct || 0) + (concept.wrong || 0),
    }))
    .filter((concept) => concept.attempts > 0 && concept.effectiveMastery < 0.75)
    .sort((left, right) =>
      left.effectiveMastery - right.effectiveMastery ||
      (right.wrong || 0) - (left.wrong || 0),
    )
    .slice(0, limit)
    .map((concept) => ({
      ...concept,
      confidence: concept.attempts < 3 ? "early" : "established",
    }));
}

export function buildTodayPlan({
  dueCards = [],
  concepts = [],
  learningPath = [],
  conceptPrerequisites = {},
  now = Date.now(),
}) {
  const plan = [];
  const dueConceptIds = new Set(dueCards.map((card) => card.conceptId).filter(Boolean));

  if (dueCards.length) {
    const conceptNames = [...new Set(dueCards.map((card) => card.concept).filter(Boolean))];
    plan.push({
      id: "due-flashcards",
      title: `Ôn ${dueCards.length} flashcard đến hạn`,
      detail: conceptNames.length
        ? `Tập trung: ${conceptNames.slice(0, 2).join(", ")}${conceptNames.length > 2 ? "…" : ""}.`
        : "Ôn lại thẻ đã đến lịch để giữ kiến thức luôn mới.",
      minutes: Math.max(5, Math.min(20, dueCards.length * 2)),
      href: "/library",
      kind: "review",
    });
  }

  const weakConcepts = getWeakConcepts(concepts, now, 100)
    .filter((concept) => !dueConceptIds.has(concept.id));
  const weakConceptIds = new Set(weakConcepts.map((concept) => concept.id));
  const prerequisitesFor = (conceptId) =>
    Array.isArray(conceptPrerequisites?.[conceptId])
      ? conceptPrerequisites[conceptId]
      : [];
  const dependentConcept = weakConcepts.find((concept) =>
    prerequisitesFor(concept.id).some((id) => weakConceptIds.has(id)),
  );
  const weakFoundation = dependentConcept
    ? weakConcepts.find((concept) =>
        prerequisitesFor(dependentConcept.id).includes(concept.id),
      )
    : null;
  const weakConcept = weakFoundation || weakConcepts[0];
  if (weakConcept) {
    plan.push({
      id: `weak-${weakConcept.id}`,
      title: `Củng cố: ${weakConcept.name}`,
      detail: weakFoundation
        ? `Ôn nền tảng này trước khi quay lại "${dependentConcept.name}".`
        : weakConcept.confidence === "early"
          ? "Có vẻ cần ôn thêm; dữ liệu hiện còn ít."
          : `Đã trả lời sai ${weakConcept.wrong || 0} lần trong ${weakConcept.attempts} lượt.`,
      minutes: 5,
      href: "/quiz",
      kind: "weak-concept",
      conceptId: weakConcept.id,
    });
  }

  const nextStep = learningPath.find((step) => !step.completed);
  if (nextStep) {
    plan.push({
      id: `path-${nextStep.summaryId || "next"}-${nextStep.id || nextStep.title}`,
      title: nextStep.summaryId ? `Tiếp tục: ${nextStep.title}` : nextStep.title,
      detail: nextStep.detail || "Tiếp tục phần học tiếp theo trong lộ trình.",
      minutes: 10,
      href: nextStep.href || "/summary",
      kind: "learning-path",
      summaryId: nextStep.summaryId,
    });
  }

  return plan.slice(0, 3);
}
