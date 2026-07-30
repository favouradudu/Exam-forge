import { useCallback, useEffect, useState } from "react";
import type { Chapter, Course, Quiz, StudyState } from "./types";

const BASE_KEY = "examforge.state.v1";
const USER_KEY = "examforge.user";
export const REMEMBER_KEY = "examforge.remember";

const empty: StudyState = {
  courses: [],
  chapters: [],
  quizzes: [],
  streak: { count: 0, lastDay: null },
  pomodoroSessions: 0,
};

let currentUser: string | null = null;

export function setStorageUser(userId: string | null) {
  currentUser = userId;
  if (typeof window !== "undefined") {
    if (userId) window.localStorage.setItem(USER_KEY, userId);
    else window.localStorage.removeItem(USER_KEY);
    window.dispatchEvent(new CustomEvent("examforge:update"));
  }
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
    return { ...empty, ...(JSON.parse(raw) as StudyState) };
  } catch {
    return empty;
  }
}

function writeState(state: StudyState) {
  const key = storageKey();
  if (!key) return;
  window.localStorage.setItem(key, JSON.stringify(state));
  window.dispatchEvent(new CustomEvent("examforge:update"));
}

/** Wipes every stored course, chapter, paper and stat for the signed-in user. */
export function resetAllData() {
  const key = storageKey();
  if (key) window.localStorage.removeItem(key);
  window.dispatchEvent(new CustomEvent("examforge:update"));
}

export function useStudyState() {
  const [state, setState] = useState<StudyState>(empty);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const sync = () => setState(readState());
    sync();
    setHydrated(true);
    window.addEventListener("examforge:update", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("examforge:update", sync);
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
  return touchStreak({ ...state, quizzes });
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
