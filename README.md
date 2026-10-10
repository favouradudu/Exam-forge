# ExamForge

Build a fully functional, highly polished, futuristic web application called "ExamForge" designed for university students to master both CBT and written (pen-and-paper) exams with absolute thoroughness. 



The app must have a stunning dark-mode UI with sleek neon accents, smooth animations, and a responsive layout. Implement the following core modules and features:



1. Dashboard:

   - Display overall study streaks, completed practice tests, and a dynamic student readiness score.

   - Quick navigation to start a new quiz, upload materials, or review past performance.



2. Smart Material Ingestion:

   - Provide a clean upload interface where users can upload PDF chapters or text documents (optimized for batches of 20-50 pages for maximum accuracy).

   - Include a large text-paste area for lecture notes so the AI can immediately parse the text into core concepts, key definitions, and exam themes.



3. Exhaustive Chapter Breakdown & Quiz Engine:

   - Instead of random or superficial questions, the AI must systematically scan the uploaded text paragraph-by-paragraph and subheading-by-subheading. 

   - It must generate sequential, comprehensive question banks covering every definition, theory, process, and edge-case without missing a single detail.



4. Dual-Mode Testing (CBT & Written):

   - CBT Mode: Fast-paced multiple-choice question interface with a countdown timer and detailed explanations.

   - Pen-and-Paper / Theory Mode: Structural or essay question prompts configured to interact with the professional exam-style engine.



5. Local Persistence & Review:

   - Allow users to save generated quizzes, review incorrect answers, and track their improvement over time using local storage.



6. Instant Interactive CBT Feedback:

   - In CBT Mode, when a user clicks or ticks an option, the selected choice instantly turns green if correct, or red if incorrect. 

   - If a wrong answer is chosen, the true correct answer must simultaneously glow or shine green so the user can see and learn the right answer immediately.



7. Semantic & Flexible AI Grader (Theory Mode):

   - In Theory/Written Mode, the AI grader must use semantic similarity and check for core conceptual keywords rather than exact verbatim matching. If the user explains the concept correctly using their own words or valid synonyms, award full marks based on the question's mark allocation, and highlight any missing technical definitions.



8. Audio Cram & Read-Aloud Mode:

   - Integrate a text-to-speech playback button on quiz review screens and key summaries. 

   - Allow users to listen to definitions, key concepts, and correct answers out loud, making it easy to do final audio reviews right before walking into the exam hall.



9. Weakness Heatmap & Analytics:

   - Track every missed question and group them by sub-topic. Display a visual heat map on the dashboard highlighting weak spots in red so the user knows exactly what to review next.



10. Built-in Pomodoro Focus Timer:

    - Integrate a focused study timer (25 minutes of testing, 5 minutes of rest) directly into the dashboard to prevent cognitive burnout during all-night cram sessions.



11. Authentic Exam-Style Question & Mark Allocation Engine:

    - In Theory/Written Mode, all questions must be phrased as raw, professional university exam papers (e.g., "Define...", "State two properties...", "Calculate...", "Explain the mechanism of..."). 

    - Strictly forbid meta-language or lazy filler text (such as "from the text", "as outlined in Chapter 3", or "according to your notes"). 

    - Every single theory question must include a clear, explicit mark allocation (e.g., [5 Marks], [10 Marks]) matching its weight and depth.



12. Multi-Course Chapter Accumulator & Archive:

    - Allow users to assign uploaded pages, notes, and chapters to a specific Course Name.

    - Include an explicit "Final Chapter / Last Chapter" checkbox or toggle during upload. 

    - Once marked as the final chapter, the app aggregates all accumulated chapters, questions, and notes into a permanent, categorized "Course Archive" structure, keeping multiple courses and their associated assets cleanly separated and organized.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://exam-forge-ai-83.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/604fd8a1-3a09-4dab-a0fe-8ffe8e475a87).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
