import { createFileRoute, Link, useNavigate, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BookOpenCheck, Check, ChevronRight, KeyRound, PenLine, Timer, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { completeWrittenBlitz, useStudyState } from "@/lib/storage";
import type { QuizAttemptAnswer, TheoryQuestion } from "@/lib/types";
import { cn } from "@/lib/utils";

const RECALL_SECONDS = 45;

export const Route = createFileRoute("/_authenticated/written-blitz/$quizId")({
  head: () => ({
    meta: [
      { title: "Written Blitz — ExamForge" },
      {
        name: "description",
        content: "Practise written answers with quick recall, marking terms, and answer structure.",
      },
      { property: "og:title", content: "Written Blitz — ExamForge" },
      {
        property: "og:description",
        content: "Try a written answer from memory, then check its scoring points.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WrittenBlitz,
});

function WrittenBlitz() {
  const { quizId } = useParams({ from: "/_authenticated/written-blitz/$quizId" });
  const { state, hydrated, update } = useStudyState();
  const navigate = useNavigate();
  const quiz = state.quizzes.find((entry) => entry.id === quizId);
  const questions =
    quiz?.questions.filter((question): question is TheoryQuestion => question.type === "theory") ?? [];

  const [index, setIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(RECALL_SECONDS);
  const [guideShown, setGuideShown] = useState(false);
  const [marked, setMarked] = useState(false);
  const [answers, setAnswers] = useState<QuizAttemptAnswer[]>([]);
  const current = questions[index];

  useEffect(() => {
    if (!current || guideShown || secondsLeft <= 0) return;
    const timer = window.setTimeout(() => setSecondsLeft((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [current, guideShown, secondsLeft]);

  const markRecall = (correct: boolean) => {
    if (!current || !guideShown || marked) return;
    setAnswers((previous) => [
      ...previous,
      {
        questionId: current.id,
        topic: current.topic,
        correct,
        response: correct
          ? "Self-marked: recalled the key ideas and answer structure."
          : "Self-marked: missed important key ideas or structure.",
      },
    ]);
    setMarked(true);
  };

  const next = () => {
    if (!quiz || !marked) return;
    if (index + 1 < questions.length) {
      setIndex((value) => value + 1);
      setSecondsLeft(RECALL_SECONDS);
      setGuideShown(false);
      setMarked(false);
      return;
    }

    update((previous) => completeWrittenBlitz(previous, quiz, answers));
    navigate({ to: "/review/$quizId", params: { quizId: quiz.id } });
  };

  if (!hydrated) {
    return (
      <AppShell>
        <p className="text-center text-muted-foreground">Loading Written Blitz…</p>
      </AppShell>
    );
  }

  if (!quiz || questions.length === 0 || !current) {
    return (
      <AppShell>
        <div className="neon-panel p-8 text-center">
          <p>This written paper could not be found.</p>
          <Button asChild className="mt-4">
            <Link to="/courses">Back to archive</Link>
          </Button>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Badge className="gap-1 bg-accent/20 text-accent">
            <PenLine className="size-3" /> Written Blitz
          </Badge>
          <h1 className="mt-3 text-2xl font-bold">{quiz.title}</h1>
          <p className="text-sm text-muted-foreground">
            Question {index + 1} of {questions.length} · {current.marks} marks
          </p>
        </div>
        <div
          className={cn(
            "flex items-center gap-2 rounded-full border px-4 py-2 font-mono text-lg",
            secondsLeft <= 10 && !guideShown
              ? "border-destructive/60 text-destructive"
              : "border-primary/40 text-primary",
          )}
        >
          <Timer className="size-4" />
          0:{String(secondsLeft).padStart(2, "0")}
        </div>
      </div>

      <Progress value={((index + 1) / questions.length) * 100} className="mt-4 h-1.5" />

      <section className="neon-panel mt-6 p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="bg-accent/20 text-accent">{current.topic}</Badge>
          {current.priority && <Badge variant="outline">{current.priority}</Badge>}
        </div>

        <h2 className="mt-4 text-xl font-semibold leading-relaxed">{current.question}</h2>

        {!guideShown ? (
          <div className="mt-6 rounded-xl border border-primary/30 bg-primary/5 p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <BookOpenCheck className="mt-0.5 size-5 shrink-0 text-primary" />
              <div>
                <p className="font-medium">Answer from memory first</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Write a short answer skeleton on paper or explain it aloud. No typing needed. The
                  answer guide stays hidden until you check.
                </p>
              </div>
            </div>
            {secondsLeft === 0 && (
              <p className="mt-3 text-sm text-primary">Time is up. Check your recall when ready.</p>
            )}
            <Button className="mt-4 gap-2" onClick={() => setGuideShown(true)}>
              <KeyRound className="size-4" /> Show marking guide
            </Button>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {current.mustIncludeTerms && current.mustIncludeTerms.length > 0 ? (
              <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                  Must-include terms
                </p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {current.mustIncludeTerms.map((term) => (
                    <li
                      key={term}
                      className="rounded-full border border-primary/30 bg-background/70 px-3 py-1 text-sm"
                    >
                      {term}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {current.answerStructure && current.answerStructure.length > 0 ? (
              <div className="rounded-xl border border-border bg-secondary/30 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  A clear answer structure
                </p>
                <ol className="mt-3 space-y-2">
                  {current.answerStructure.map((step, stepIndex) => (
                    <li key={`${stepIndex}-${step}`} className="flex gap-3 text-sm">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/15 font-mono text-xs text-primary">
                        {stepIndex + 1}
                      </span>
                      <span className="pt-0.5">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}

            {current.keyPoints.length > 0 ? (
              <div className="rounded-xl border border-border bg-secondary/30 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Scoring points to check
                </p>
                <ul className="mt-2 space-y-2">
                  {current.keyPoints.map((point) => (
                    <li key={point} className="flex gap-2 text-sm">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {current.keyPoints.length === 0 &&
              (!current.mustIncludeTerms || current.mustIncludeTerms.length === 0) &&
              (!current.answerStructure || current.answerStructure.length === 0) && (
                <p className="rounded-xl border border-border bg-secondary/30 p-4 text-sm text-muted-foreground">
                  This saved question has no keyword list. Compare your attempt with the model answer
                  below before self-marking.
                </p>
              )}

            <details className="rounded-xl border border-border bg-background/50 p-4">
              <summary className="cursor-pointer font-medium">Read the full model answer</summary>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                {current.modelAnswer}
              </p>
            </details>

            {!marked ? (
              <div className="rounded-xl border border-border p-4">
                <p className="text-sm font-medium">Compare with what you wrote, then mark honestly:</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  This is your self-check; ExamForge does not automatically grade your handwriting.
                </p>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <Button onClick={() => markRecall(true)} className="gap-2">
                    <Check className="size-4" /> I recalled the key ideas
                  </Button>
                  <Button onClick={() => markRecall(false)} variant="outline" className="gap-2">
                    <X className="size-4" /> I missed important points
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex justify-end">
                <Button onClick={next} className="gap-2">
                  {index + 1 < questions.length ? "Next question" : "Finish & review"}
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            )}
          </div>
        )}
      </section>
    </AppShell>
  );
}