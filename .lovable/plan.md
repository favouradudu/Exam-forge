# Inline ELI10 from review and Graveyard

## What will change
- Add a small lightbulb action to each review question and each Graveyard target, including the active drill question.
- Open ELI10 in a dialog without leaving the current study page; include the full question context (CBT options, correct answer and explanation, or theory model answer/rubric) and save the generated explanation tagged to its course.
- Add a generated Feynman reversal prompt to ELI10, with an answer field and a separate reveal control so the model answer stays hidden until requested.

## Technical notes
- Reuse one question-to-ELI10 dialog component across both pages and the existing `explainSimply` server function.
- Keep course tagging on the saved explainer and rely on the existing local-first, account-synced study state.
- Extend the explanation schema compatibly so existing saved explainers continue to display.
