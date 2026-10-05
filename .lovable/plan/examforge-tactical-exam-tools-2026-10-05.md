# ExamForge: tactical exam tools

## What will change

Replace passive streak/readiness dashboard content and the manual per-question review flow with a focused next-action screen and a persistent Mistake Graveyard. Add four connected exam tools:

1. **Exam Trap Radar + Cram Matrix:** Select a course and analyze its uploaded notes for likely exam angles, deceptive distractors, exceptions/numerical constraints, concise definitions, formulas/units, and important contrasts. Present predictions as source-grounded estimates, never guarantees. Save the generated brief and provide a compact print-ready one-page cram sheet.
2. **Mistake Graveyard:** Failed questions enter a persistent user-scoped target list. Timed practice records consecutive correct answers; a target is removed only after two correct answers in a row, and a miss resets its streak. Keep the original question and corrective feedback available while it remains targeted.
3. **Rapid-Fire CBT Blitz:** A dedicated 30-second-per-question CBT session with 1–4 / A–D keyboard controls, instant feedback, and hit/miss sound cues. Preserve the existing regular CBT timing and written exam behavior.
4. **Priority + Mark Scheme Hacker:** Preserve exhaustive CBT extraction and the existing 4–7 theory-question rule while classifying questions into high-yield anchor, supporting, and detail tiers. For theory questions, surface must-include scoring terms and a practical three-point answer structure after submission.

Keep the existing device-local, per-account study storage and auth boundary. Existing question banks remain reusable; new classification and marking fields will be optional when reading older saved banks. Do not reintroduce heatmaps, streak/score dashboard cards, credit gating, or a focus timer.

## Technical approach

- Extend `StudyState` with typed, persisted target and exam-brief records; centralize mastery transitions in small pure helpers with concrete tests.
- Add authenticated routes for the Graveyard, Blitz, and course-selected Radar/Cram workflow; link them from an action-oriented dashboard and course archive.
- Add the exam-brief server function using the project's server-side Lovable AI gateway workflow, preserving the assigned model and terminal-error behavior. Keep prompts/material processing server-side.
- Make the existing quiz completion path feed failed items to the Graveyard instead of navigating into the old manual question-by-question review screen.
- Add route-specific metadata, print-only styles for the cram sheet, and responsive keyboard-accessible controls.

## Verification

Run the mastery-rule tests, review the latest build log, and exercise the main flows in the preview: generate/view a course brief, complete a CBT and see missed questions persist, clear a target only after two consecutive timed correct responses, and use the blitz keyboard shortcuts and 30-second timer.
