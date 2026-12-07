import { useCallback, useEffect, useState } from "react";
import type {
  Chapter,
  Course,
  ExamBrief,
  Explainer,
  GraveyardTarget,
  Question,
  QuestionBank,
  Quiz,
  StudyState,
} from "./types";
import {
  STUDY_STATE_EVENT,
  deleteCloudStudyState,
  mergeStudyStates,
  normalizeStudyState,
  readCloudStudyState,
  setStudySyncStatus,
  writeCloudStudyState,
} from "./study-sync";

const BASE_KEY = "examforge.state.v1";
const USER_KEY = "examforge.user";
export const REMEMBER_KEY = "examforge.remember";

const empty: StudyState = {
  courses: [],
  chapters: [],
  quizzes: [],
  banks: [],
  explainers: [],
  graveyard: [],
  examBriefs: [],
  streak: { count: 0, lastDay: null },
};

let currentUser: string | null = null;
let syncTimer: ReturnType<typeof setTimeout> | null = null;
let activeSync: Promise<void> = Promise.resolve();

function dispatchStateUpdate() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(STUDY_STATE_EVENT));
  }
}

function storeLocalState(state: StudyState, notify = true) {
  const key = storageKey();
  if (!key) return;
  window.localStorage.setItem(key, JSON.stringify(state));
  if (notify) dispatchStateUpdate();
}

function scheduleCloudSync(delay = 900) {
  const userId = currentUser;
  if (!userId || typeof window === "undefined") return;
  if (syncTimer) clearTimeout(syncTimer);
  setStudySyncStatus("pending");
  syncTimer = setTimeout(() => {
    syncTimer = null;
    activeSync = activeSync.catch(() => undefined).then(() => syncLocalStudyState(userId));
  }, delay);
}

async function syncLocalStudyState(userId: string) {
  if (currentUser !== userId) return;
  setStudySyncStatus("pending");
  try {
    const snapshot = readState();
    const saved = await writeCloudStudyState(userId, snapshot, false);
    if (currentUser !== userId) return;
    const latestLocal = readState();
    if (JSON.stringify(snapshot) !== JSON.stringify(latestLocal)) {
      scheduleCloudSync(0);
      return;
    }
    if (JSON.stringify(saved) !== JSON.stringify(snapshot)) storeLocalState(saved);
    setStudySyncStatus("synced");
  } catch {
    if (currentUser === userId) setStudySyncStatus("error");
  }
}

export function setStorageUser(userId: string | null) {
  if (currentUser !== userId && syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }
  currentUser = userId;
  if (typeof window !== "undefined") {
    if (userId) window.localStorage.setItem(USER_KEY, userId);
    else window.localStorage.removeItem(USER_KEY);
    setStudySyncStatus(userId ? "loading" : "local");
    dispatchStateUpdate();
  }
}

/** Loads cloud data and merges it with this phone's saved copy before opening the app. */
export async function initializeStudyStorage(userId: string) {
  setStorageUser(userId);
  setStudySyncStatus("loading");
  try {
    const local = readState();
    const cloud = await readCloudStudyState(userId);
    const merged = cloud ? mergeStudyStates(local, cloud) : normalizeStudyState(local);
    storeLocalState(merged);
    setStudySyncStatus("pending");
    const saved = await writeCloudStudyState(userId, merged, false);
    storeLocalState(saved);
    setStudySyncStatus("synced");
  } catch {
    // Keep this phone usable when offline; never replace local data after a cloud read fails.
    setStudySyncStatus("error");
  }
}

export function retryStudySync() {
  scheduleCloudSync(0);
}

function storageKey(): string | null {
  if (typeof window === "undefined") return null;
  const id = currentUser ?? window.localStorage.getItem(USER_KEY);
  return id ? `${BASE_KEY}.${id}` : null;
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

export function readState(): StudyState {
  const key = storageKey();
  if (!key) return empty;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return empty;
    return normalizeStudyState(JSON.parse(raw));
  } catch {
    return empty;
  }
}

function writeState(state: StudyState) {
  storeLocalState(state);
  scheduleCloudSync();
}

/** Wipes every stored course, chapter, paper and stat for the signed-in user. */
export async function resetAllData() {
  const key = storageKey();
  const userId = currentUser;
  if (userId) {
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = null;
    await activeSync.catch(() => undefined);
    setStudySyncStatus("pending");
    try {
      await deleteCloudStudyState(userId);
    } catch {
      setStudySyncStatus("error");
      throw new Error("Unable to clear the cloud copy.");
    }
  }
  if (key) window.localStorage.removeItem(key);
  dispatchStateUpdate();
  setStudySyncStatus(userId ? "synced" : "local");
}

export function useStudyState() {
  const [state, setState] = useState<StudyState>(empty);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const sync = () => setState(readState());
    sync();
    setHydrated(true);
    window.addEventListener(STUDY_STATE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(STUDY_STATE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const update = useCallback((fn: (prev: StudyState) => StudyState) => {
    const next = fn(readState());
    writeState(next);
    setState(next);
  }, []);

  return { state, hydrated, update };
}

export function touchStreak(state: StudyState): StudyState {
  const day = today();
  if (state.streak.lastDay === day) return state;
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const count = state.streak.lastDay === yesterday ? state.streak.count + 1 : 1;
  return { ...state, streak: { count, lastDay: day } };
}

export function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function upsertCourse(state: StudyState, name: string): [StudyState, Course] {
  const existing = state.courses.find((c) => c.name.toLowerCase() === name.trim().toLowerCase());
  if (existing) return [state, existing];
  const course: Course = { id: uid(), name: name.trim(), createdAt: Date.now(), archived: false };
  return [{ ...state, courses: [...state.courses, course] }, course];
}

export function addChapter(state: StudyState, chapter: Chapter): StudyState {
  let next: StudyState = { ...state, chapters: [...state.chapters, chapter] };
  if (chapter.isFinal) {
    next = {
      ...next,
      courses: next.courses.map((c) =>
        c.id === chapter.courseId ? { ...c, archived: true, archivedAt: Date.now() } : c,
      ),
    };
  }
  return touchStreak(next);
}

export function saveQuiz(state: StudyState, quiz: Quiz): StudyState {
  const quizzes = state.quizzes.some((q) => q.id === quiz.id)
    ? state.quizzes.map((q) => (q.id === quiz.id ? quiz : q))
    : [quiz, ...state.quizzes];
  const missed = (quiz.answers ?? [])
    .filter((answer) => !answer.correct)
    .flatMap((answer) => {
      const question = quiz.questions.find((candidate) => candidate.id === answer.questionId);
      if (!question) return [];
      const existing = state.graveyard?.find((target) => target.id === question.id);
      const target: GraveyardTarget = {
        id: question.id,
        question,
        consecutiveCorrect: existing ? 0 : 0,
        lastAttemptAt: Date.now(),
        sourceQuizId: quiz.id,
      };
      return [target];
    });
  const missedById = new Map(missed.map((target) => [target.id, target]));
  const graveyard = [
    ...missedById.values(),
    ...(state.graveyard ?? []).filter((target) => !missedById.has(target.id)),
  ];
  return touchStreak({ ...state, quizzes, graveyard });
}

/** Saves a self-marked Written Blitz round and applies its results to active Graveyard targets. */
export function completeWrittenBlitz(
  state: StudyState,
  quiz: Quiz,
  answers: NonNullable<Quiz["answers"]>,
): StudyState {
  let nextState = state;
  for (const answer of answers) {
    const activeTarget = nextState.graveyard.some(
      (target) => target.id === answer.questionId && !target.retired,
    );
    if (activeTarget) {
      nextState = recordGraveyardAttempt(nextState, answer.questionId, answer.correct);
    }
  }

  const scorePercent = Math.round(
    (answers.filter((answer) => answer.correct).length / Math.max(1, quiz.questions.length)) * 100,
  );
  return saveQuiz(nextState, {
    ...quiz,
    answers,
    completedAt: Date.now(),
    scorePercent,
  });
}

/** A Graveyard-only correct streak; ordinary paper scores never clear a target. */
export function recordGraveyardAttempt(
  state: StudyState,
  targetId: string,
  correct: boolean,
): StudyState {
  const target = (state.graveyard ?? []).find((entry) => entry.id === targetId);
  if (!target) return state;
  if (!correct) {
    return {
      ...state,
      graveyard: state.graveyard.map((entry) =>
        entry.id === targetId
          ? { ...entry, consecutiveCorrect: 0, lastAttemptAt: Date.now() }
          : entry,
      ),
    };
  }
  if (target.consecutiveCorrect + 1 >= 2) {
    // Tombstone retirement: preserves record so cloud sync won't resurrect it
    return {
      ...state,
      graveyard: state.graveyard.map((entry) =>
        entry.id === targetId
          ? { ...entry, consecutiveCorrect: 2, retired: true, retiredAt: Date.now(), lastAttemptAt: Date.now() }
          : entry,
      ),
    };
  }
  return {
    ...state,
    graveyard: state.graveyard.map((entry) =>
      entry.id === targetId
        ? { ...entry, consecutiveCorrect: entry.consecutiveCorrect + 1, lastAttemptAt: Date.now() }
        : entry,
    ),
  };
}

export function saveExamBrief(state: StudyState, brief: ExamBrief): StudyState {
  return {
    ...state,
    examBriefs: [brief, ...(state.examBriefs ?? []).filter((saved) => saved.courseId !== brief.courseId)],
  };
}

export function bankSignature(chapterIds: string[], variants: boolean) {
  return `${[...chapterIds].sort().join("|")}::${variants ? "variant" : "base"}`;
}

/** Returns a previously forged bank so an identical set is never regenerated. */
export function findBank(
  state: StudyState,
  courseId: string,
  mode: Quiz["mode"],
  signature: string,
): QuestionBank | undefined {
  return state.banks?.find(
    (b) => b.courseId === courseId && b.mode === mode && b.signature === signature,
  );
}

export function saveBank(
  state: StudyState,
  bank: Omit<QuestionBank, "id" | "createdAt"> & { questions: Question[] },
): [StudyState, QuestionBank] {
  const existing = findBank(state, bank.courseId, bank.mode, bank.signature);
  const next: QuestionBank = existing
    ? { ...existing, questions: bank.questions }
    : { ...bank, id: uid(), createdAt: Date.now() };
  const banks = existing
    ? (state.banks ?? []).map((b) => (b.id === existing.id ? next : b))
    : [next, ...(state.banks ?? [])];
  return [{ ...state, banks }, next];
}

export function addGraveyardMistake(
  state: StudyState,
  question: Question,
  sourceQuizId?: string,
): StudyState {
  const existing = (state.graveyard ?? []).find((target) => target.id === question.id);
  const target: GraveyardTarget = {
    id: question.id,
    question,
    consecutiveCorrect: existing ? 0 : 0,
    lastAttemptAt: Date.now(),
    sourceQuizId: sourceQuizId ?? "",
  };
  return {
    ...state,
    graveyard: [target, ...(state.graveyard ?? []).filter((t) => t.id !== question.id)],
  };
}

export function toggleGraveyardTarget(
  state: StudyState,
  question: Question,
  sourceQuizId?: string,
): StudyState {
  const exists = (state.graveyard ?? []).some((target) => target.id === question.id);
  if (exists) {
    return {
      ...state,
      graveyard: (state.graveyard ?? []).filter((target) => target.id !== question.id),
    };
  }
  const target: GraveyardTarget = {
    id: question.id,
    question,
    consecutiveCorrect: 0,
    lastAttemptAt: Date.now(),
    sourceQuizId: sourceQuizId ?? "",
  };
  return {
    ...state,
    graveyard: [target, ...(state.graveyard ?? [])],
  };
}

export function saveExplainer(state: StudyState, item: Explainer): StudyState {
  return touchStreak({ ...state, explainers: [item, ...(state.explainers ?? [])] });
}

export function removeExplainer(state: StudyState, id: string): StudyState {
  return { ...state, explainers: (state.explainers ?? []).filter((e) => e.id !== id) };
}

export function readinessScore(state: StudyState): number {
  const done = state.quizzes.filter((q) => q.completedAt);
  if (!done.length) return 0;
  const recent = done.slice(0, 8);
  const avg = recent.reduce((sum, q) => sum + (q.scorePercent ?? 0), 0) / recent.length;
  const coverage = Math.min(1, state.chapters.length / 6);
  const consistency = Math.min(1, state.streak.count / 7);
  return Math.round(avg * 0.65 + coverage * 100 * 0.2 + consistency * 100 * 0.15);
}

export function updateChapterContent(
  state: StudyState,
  chapterId: string,
  updates: { rawText: string; title?: string }
): StudyState {
  const chapter = state.chapters.find((c) => c.id === chapterId);
  if (!chapter) return state;

  const nextTitle = updates.title?.trim() ? updates.title.trim() : chapter.title;
  const updatedChapter: Chapter = {
    ...chapter,
    rawText: updates.rawText,
    title: nextTitle,
  };

  return {
    ...state,
    chapters: state.chapters.map((c) => (c.id === chapterId ? updatedChapter : c)),
    // Automatically invalidate cached question banks and exam briefs so newly added notes are re-mined
    banks: (state.banks ?? []).filter((b) => b.courseId !== chapter.courseId),
    examBriefs: (state.examBriefs ?? []).filter((b) => b.courseId !== chapter.courseId),
  };
}

export function deleteChapter(state: StudyState, chapterId: string): StudyState {
  const chapter = state.chapters.find((c) => c.id === chapterId);
  if (!chapter) return state;
  return {
    ...state,
    chapters: state.chapters.filter((c) => c.id !== chapterId),
    banks: (state.banks ?? []).filter((b) => b.courseId !== chapter.courseId),
    examBriefs: (state.examBriefs ?? []).filter((b) => b.courseId !== chapter.courseId),
  };
}
