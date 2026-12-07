export type Mode = "cbt" | "theory";
export type QuestionPriority = "anchor" | "supporting" | "detail";

export interface CBTQuestion {
  id: string;
  type: "cbt";
  topic: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  priority?: QuestionPriority;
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
  priority?: QuestionPriority;
  /** Essential scoring terms shown after the student submits an answer. */
  mustIncludeTerms?: string[];
  /** A concise three-move structure for constructing a full-credit response. */
  answerStructure?: string[];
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

export interface GraveyardTarget {
  id: string;
  question: Question;
  consecutiveCorrect: number;
  lastAttemptAt: number;
  sourceQuizId: string;
  retired?: boolean;
  retiredAt?: number;
}

export interface ExamBrief {
  courseId: string;
  courseName: string;
  createdAt: number;
  likelyQuestions: { question: string; rationale: string; evidence: string }[];
  traps: { trap: string; correction: string; distinction: string }[];
  exceptions: string[];
  definitions: { term: string; definition: string }[];
  formulas: { name: string; expression: string; units: string; shortcut: string }[];
  contrasts: { left: string; right: string; difference: string }[];
}

export interface StateTraceStep {
  step: number;
  initialState: string; // e.g. "ptr = 0x1000, *ptr = 10" or "R1=[2, 4], R2=[1, 3]"
  operation: string;    // e.g. "ptr++, *ptr = 99" or "R2 ← R2 - 0.5 * R1"
  finalState: string;   // e.g. "ptr = 0x1004, *ptr = 99" or "R1=[2, 4], R2=[0, 1]"
  note?: string;        // e.g. "Pointer arithmetic increments by 4 bytes (sizeof int)"
}

export interface ExplainerTier2 {
  system: string;
  howItWorks: string;
  trace: string[];
  stateTrace?: StateTraceStep[];
}

export interface ExplainerKeyword {
  keyword: string;
  definition: string;
  markingRationale: string;
}

export interface FeynmanCheckData {
  concept: string;
  condition: string;
  answer: string;
}

export interface Explainer {
  id: string;
  createdAt: number;
  topic: string;
  sourceName: string;
  courseId?: string;
  title: string;
  hook: string;
  eli10: string;
  realWorld: { scene: string; link: string }[];
  engineeringMachine?: ExplainerTier2;
  markingKeywords?: ExplainerKeyword[];
  feynmanCheck?: FeynmanCheckData;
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
  graveyard: GraveyardTarget[];
  examBriefs: ExamBrief[];
  streak: { count: number; lastDay: string | null };
}
