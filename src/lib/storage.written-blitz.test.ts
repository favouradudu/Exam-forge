import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { completeWrittenBlitz } from "./storage";
import type { StudyState, TheoryQuestion } from "./types";

const theoryQuestion: TheoryQuestion = {
  id: "written-q1",
  type: "theory",
  topic: "Reliability",
  question: "Define availability.",
  marks: 4,
  modelAnswer: "Availability is the proportion of time a system is operational.",
  keyPoints: ["Operational time", "Total time"],
  mustIncludeTerms: ["Uptime", "Downtime"],
  answerStructure: ["Define it", "Give the formula", "Interpret the result"],
};

const emptyState: StudyState = {
  courses: [],
  chapters: [],
  quizzes: [],
  banks: [],
  explainers: [],
  graveyard: [],
  examBriefs: [],
  streak: { count: 0, lastDay: null },
};

const quiz = {
  id: "written-quiz",
  courseId: "course-1",
  chapterIds: [],
  title: "Written practice",
  mode: "theory" as const,
  createdAt: 1,
  questions: [theoryQuestion],
};

describe("Written Blitz result handling", () => {
  it("saves a self-marked miss to the Graveyard", () => {
    const result = completeWrittenBlitz(emptyState, quiz, [
      {
        questionId: theoryQuestion.id,
        topic: theoryQuestion.topic,
        correct: false,
        response: "Self-marked: missed important key ideas or structure.",
      },
    ]);

    assert.equal(result.quizzes[0]?.scorePercent, 0);
    assert.equal(result.graveyard[0]?.id, theoryQuestion.id);
    assert.equal(result.graveyard[0]?.consecutiveCorrect, 0);
  });

  it("counts a self-marked correct answer as one Graveyard win, not two", () => {
    const state: StudyState = {
      ...emptyState,
      graveyard: [
        {
          id: theoryQuestion.id,
          question: theoryQuestion,
          consecutiveCorrect: 0,
          lastAttemptAt: 1,
          sourceQuizId: "previous-quiz",
        },
      ],
    };

    const result = completeWrittenBlitz(state, quiz, [
      {
        questionId: theoryQuestion.id,
        topic: theoryQuestion.topic,
        correct: true,
        response: "Self-marked: recalled the key ideas and answer structure.",
      },
    ]);

    assert.equal(result.graveyard[0]?.consecutiveCorrect, 1);
    assert.equal(Boolean(result.graveyard[0]?.retired), false);
  });
});
