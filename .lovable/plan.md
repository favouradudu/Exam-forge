# ExamForge cross-phone study-data sync

## Goal
Make a student's ExamForge courses and progress available after signing into the same account on another phone, while retaining local-first use and preserving data already saved on the current phone.

## What will change
- Add a private, account-owned cloud record for each student's complete ExamForge study state, protected by authenticated access and row-level security.
- On sign-in, safely combine the phone's saved state with the cloud copy, then use the cloud copy to initialize other phones; merge collection entries by their existing IDs so data from either device is retained.
- Keep saves local immediately and sync changes to the cloud in the background, with visible sync status/errors so a user can tell whether the latest work reached the cloud.
- Keep sign-out and the existing reset action scoped to the signed-in user's data; reset will also clear that user's cloud copy after confirmation.
- Validate the initial migration of existing phone data, cross-device sign-in/load behavior, and cloud-write failure handling.

## Technical details
- Use the existing authenticated browser client and a single JSONB study-state row keyed by the signed-in user ID; do not expose data to anonymous users or another account.
- Apply schema changes through the Lovable Cloud migration workflow, including explicit authenticated/service-role grants and owner-only RLS policies.
- Add a focused sync module and update the existing storage and account UI rather than replacing ExamForge's current study flows.
