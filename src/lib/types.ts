export type Mode = "cbt" | "theory";

export interface CBTQuestion {
  id: string;
  type: "cbt";
  topic: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface TheoryPart {
  /** a, b, c, d */
  label: string;
  prompt: string;
  marks: number;
  modelAnswer: string;
  keyPoints: string[];
}

export interface RubricRow {
  criterion: string;
  marks: number;
  descriptor: string;
}

export interface TheoryQuestion {
  id: string;
  type: "theory";
  topic: string;
  question: string;
  marks: number;
  modelAnswer: string;
  keyPoints: string[];
  /** Optional sub-parts (a–d) for scenario-style questions. */
  parts?: TheoryPart[];
  /** Grading rubric breakdown. */
  rubric?: RubricRow[];
}


export type Question = CBTQuestion | TheoryQuestion;

export interface Chapter {
  id: string;
  courseId: string;
  title: string;
  sourceName: string;
  createdAt: number;
  isFinal: boolean;
  concepts: string[];
  definitions: { term: string; meaning: string }[];
  examThemes: string[];
  summary: string;
  rawText: string;
}

export interface Course {
  id: string;
  name: string;
  createdAt: number;
  archived: boolean;
  archivedAt?: number;
}

export interface QuizAttemptAnswer {
  questionId: string;
  topic: string;
  correct: boolean;
  awarded?: number;
  outOf?: number;
  response: string;
  feedback?: string;
  missing?: string[];
}

export interface Quiz {
  id: string;
  courseId: string;
  chapterIds: string[];
  title: string;
  mode: Mode;
  createdAt: number;
  questions: Question[];
  completedAt?: number;
  answers?: QuizAttemptAnswer[];
  scorePercent?: number;
}

export interface QuestionBank {
  id: string;
  courseId: string;
  mode: Mode;
  /** Signature of the chapters + variant setting the bank was forged from. */
  signature: string;
  createdAt: number;
  questions: Question[];
}

export interface Explainer {
  id: string;
  createdAt: number;
  topic: string;
  sourceName: string;
  title: string;
  hook: string;
  eli10: string;
  realWorld: { scene: string; link: string }[];
  steps: { title: string; detail: string }[];
  shortcuts: { trick: string; when: string; example: string }[];
  pitfalls: string[];
  memoryHook: string;
  funFact: string;
  checks: { q: string; a: string }[];
  lesson: { caption: string; say: string }[];
}

export interface StudyState {
  courses: Course[];
  chapters: Chapter[];
  quizzes: Quiz[];
  banks: QuestionBank[];
  explainers: Explainer[];
  streak: { count: number; lastDay: string | null };
}
