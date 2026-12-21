# ExamForge

ExamForge turns lecture notes, PDF chapters and photographed pages into exam practice. You get CBT and written questions, AI marking for written answers, and a **Mistake Graveyard**: every question you miss stays there until you get it right twice in a row.

I built it for my own Software Engineering courses at SDU Ozoro. I wanted to practise recalling answers instead of rereading notes the night before.

**Live app:** https://examforge-ng.lovable.app

<img src="docs/examforge-mobile.png" alt="ExamForge landing page on a phone" width="300">

## What it does

- **Upload material:** PDFs, `.txt`/`.md` files, pasted notes or photos of pages, saved under a course.
- **CBT papers:** multiple choice with a timer. The right answer shows straight after you pick, and there's a quick Rapid CBT Blitz mode.
- **Written papers:** exam-style theory questions with mark allocations. An AI model marks your answer by meaning, not exact wording. Scoring under 70% of the marks counts as a miss.
- **Written Blitz:** you recall the answer first, then mark yourself against the key terms and answer structure.
- **Mistake Graveyard:** missed and skipped questions go here. A target clears only after two correct answers in a row, and a wrong answer resets it.
- **Extras:** ELI10 explanations, an Exam Radar and Cram Matrix for each course, and read-aloud for answers and summaries.
- **Accounts and sync:** study data is saved on your phone first, then synced to your account so it shows up on another device.

## Status

**Live and used by me. Not yet tested with other students.**

- The AI-generated questions and marking can be wrong. Check them against your notes and lecturer.
- Some features on the landing page (for example "no concept skipped") are goals, not measured results.
- I reported that failed written answers weren't reaching the Graveyard. The current code sends them there, and a unit test covers Written Blitz misses. I haven't re-checked the full written-paper flow on the live app yet.
- Open work is tracked in [`roadmap.md`](roadmap.md).

## Tech

TanStack Start (React 19, TypeScript), Tailwind CSS and Lovable Cloud (Supabase auth and database). AI runs on server functions through the Lovable AI gateway, with an optional direct Gemini key.

## Run it locally

You need Node.js 20.19 or newer (tested with Node 24).

```sh
git clone https://github.com/favouradudu/Exam-forge.git
cd Exam-forge
npm install      # use install, not `npm ci`: package-lock.json is out of sync with package.json
npm run dev
```

The committed `.env` holds only the public Supabase URL and publishable key. Generating and marking questions also needs server secrets that are not in the repo: `LOVABLE_API_KEY`, and optionally `GEMINI_API_KEY`. Without them the interface loads, but AI features fail.

## Tests

There's no `test` script yet. Run the existing unit tests with:

```sh
npx tsx --test src/lib/*.test.ts
```

There are 4 tests: Written Blitz results reaching the Graveyard, and merging study data across devices. They passed on 21 Dec 2026. `npm run build` also passed. There are no end-to-end tests or CI.

## Built with

Built mostly on a phone with [Lovable](https://lovable.dev). Changes pushed to `main` sync back to the Lovable project.
