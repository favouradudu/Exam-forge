import { supabase } from "@/integrations/supabase/client";
import type { StudyState } from "@/lib/types";
import type { GraveyardTarget, StudyState } from "@/lib/types";

export type StudySyncStatus = "local" | "loading" | "pending" | "synced" | "error";

export const STUDY_STATE_EVENT = "examforge:update";
export const STUDY_SYNC_EVENT = "examforge:sync";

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

let syncStatus: StudySyncStatus = "local";

export function getStudySyncStatus(): StudySyncStatus {
  return syncStatus;
}

export function setStudySyncStatus(status: StudySyncStatus) {
  syncStatus = status;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(STUDY_SYNC_EVENT));
  }
}

export function normalizeStudyState(value: unknown): StudyState {
  if (!value || typeof value !== "object" || Array.isArray(value)) return emptyState;

  const saved = value as Partial<StudyState>;
  return {
    courses: Array.isArray(saved.courses) ? saved.courses : [],
    chapters: Array.isArray(saved.chapters) ? saved.chapters : [],
    quizzes: Array.isArray(saved.quizzes) ? saved.quizzes : [],
    banks: Array.isArray(saved.banks) ? saved.banks : [],
    explainers: Array.isArray(saved.explainers) ? saved.explainers : [],
    graveyard: Array.isArray(saved.graveyard) ? saved.graveyard : [],
    examBriefs: Array.isArray(saved.examBriefs) ? saved.examBriefs : [],
    streak:
      saved.streak && typeof saved.streak.count === "number"
        ? saved.streak
        : emptyState.streak,
  };
}

function mergeById<T>(localItems: T[], cloudItems: T[], getId: (item: T) => string): T[] {
  const merged = new Map<string, T>();
  for (const item of cloudItems) merged.set(getId(item), item);
  for (const item of localItems) merged.set(getId(item), item);
  return [...merged.values()];
}

function mergeGraveyard(localItems: GraveyardTarget[], cloudItems: GraveyardTarget[]): GraveyardTarget[] {
  const merged = new Map<string, GraveyardTarget>();
  const allItems = [...cloudItems, ...localItems];

  for (const item of allItems) {
    const existing = merged.get(item.id);
    if (!existing) {
      merged.set(item.id, item);
      continue;
    }

    const retiredAt = Math.max(existing.retiredAt ?? 0, item.retiredAt ?? 0) || undefined;
    const lastAttemptAt = Math.max(existing.lastAttemptAt, item.lastAttemptAt);
    const consecutiveCorrect = Math.max(existing.consecutiveCorrect, item.consecutiveCorrect);

    // Stays retired only if the retirement occurred on or after the latest attempt
    const hasTombstone = Boolean(existing.retired || item.retired);
    const isRetired = hasTombstone && (retiredAt !== undefined && retiredAt >= lastAttemptAt);

    merged.set(item.id, {
      ...item,
      consecutiveCorrect: isRetired ? Math.max(consecutiveCorrect, 2) : consecutiveCorrect,
      lastAttemptAt,
      retired: isRetired,
      retiredAt,
    });
  }
  return [...merged.values()];
}

export function mergeStudyStates(local: StudyState, cloud: StudyState): StudyState {
  const localDay = local.streak.lastDay ?? "";
  const cloudDay = cloud.streak.lastDay ?? "";
  const streak =
    localDay > cloudDay
      ? local.streak
      : cloudDay > localDay
        ? cloud.streak
        : { ...local.streak, count: Math.max(local.streak.count, cloud.streak.count) };

  return {
    courses: mergeById(local.courses, cloud.courses, (item) => item.id),
    chapters: mergeById(local.chapters, cloud.chapters, (item) => item.id),
    quizzes: mergeById(local.quizzes, cloud.quizzes, (item) => item.id),
    banks: mergeById(local.banks, cloud.banks, (item) => item.id),
    explainers: mergeById(local.explainers, cloud.explainers, (item) => item.id),
    graveyard: mergeGraveyard(local.graveyard ?? [], cloud.graveyard ?? []),
    examBriefs: mergeById(local.examBriefs, cloud.examBriefs, (item) => item.courseId),
    streak,
  };
}

export async function flushStudySyncNow(userId: string, state: StudyState): Promise<void> {
  await writeCloudStudyState(userId, state, false);
}

export async function deleteCloudStudyState(userId: string) {
  const { error } = await supabase.from("examforge_user_state").delete().eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function readCloudStudyState(userId: string): Promise<StudyState | null> {
  const { data, error } = await supabase
    .from("examforge_user_state")
    .select("state")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data ? normalizeStudyState(data.state) : null;
}

export async function writeCloudStudyState(
  userId: string,
  state: StudyState,
  mergeWithCloud = true,
): Promise<StudyState> {
  let next = state;
  if (mergeWithCloud) {
    const cloud = await readCloudStudyState(userId);
    if (cloud) next = mergeStudyStates(state, cloud);
  }

  const { error } = await supabase.from("examforge_user_state").upsert({
    user_id: userId,
    state: next as unknown as import("@/integrations/supabase/types").Json,
    updated_at: new Date().toISOString(),
  });

  if (error) throw new Error(error.message);
  return next;
}

export { emptyState as EMPTY_STUDY_STATE };
