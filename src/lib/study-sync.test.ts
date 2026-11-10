import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mergeStudyStates } from "./study-sync";
import type { StudyState } from "./types";

const state = (courseId: string): StudyState => ({
  courses: [{ id: courseId, name: courseId, createdAt: 1, archived: false }],
  chapters: [],
  quizzes: [],
  banks: [],
  explainers: [],
  graveyard: [],
  examBriefs: [],
  streak: { count: 0, lastDay: null },
});

describe("cross-device study state merge", () => {
  it("keeps courses saved on either phone", () => {
    const merged = mergeStudyStates(state("phone-course"), state("cloud-course"));

    assert.deepEqual(
      merged.courses.map((course) => course.id).sort(),
      ["cloud-course", "phone-course"],
    );
  });

  it("prefers the current phone's copy when both devices contain the same record", () => {
    const local = state("same-id");
    const cloud = state("same-id");
    local.courses[0].name = "Current phone version";
    cloud.courses[0].name = "Older cloud version";

    assert.equal(mergeStudyStates(local, cloud).courses[0]?.name, "Current phone version");
  });
});