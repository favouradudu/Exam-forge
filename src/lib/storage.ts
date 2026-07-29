import { useCallback, useEffect, useState } from "react";
import type { Chapter, Course, Quiz, StudyState } from "./types";

const KEY = "examforge.state.v1";

const empty: StudyState = {
  courses: [],
  chapters: [],
  quizzes: [],
  streak: { count: 0, lastDay: null },
  pomodoroSessions: 0,
};

function today() {
  return new Date().toISOString().slice(0, 10);
}

export function readState(): StudyState {
  if (typeof window === "undefined") return empty;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return empty;
    return { ...empty, ...(JSON.parse(raw) as StudyState) };
  } catch {
    return empty;
  }
}

function writeState(state: StudyState) {
  window.localStorage.setItem(KEY, JSON.stringify(state));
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

export interface WeakSpot {
  topic: string;
  missed: number;
  total: number;
  rate: number;
}

export function weaknessMap(state: StudyState): WeakSpot[] {
  const map = new Map<string, { missed: number; total: number }>();
  for (const quiz of state.quizzes) {
    for (const answer of quiz.answers ?? []) {
      const topic = answer.topic || "General";
      const entry = map.get(topic) ?? { missed: 0, total: 0 };
      entry.total += 1;
      if (!answer.correct) entry.missed += 1;
      map.set(topic, entry);
    }
  }
  return [...map.entries()]
    .map(([topic, v]) => ({ topic, ...v, rate: v.total ? v.missed / v.total : 0 }))
    .sort((a, b) => b.rate - a.rate || b.missed - a.missed);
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
