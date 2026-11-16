import { createFileRoute, useNavigate, useParams, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ChevronRight, HelpCircle, Loader2, Timer, XCircle } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { SpeakButton } from "@/components/SpeakButton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { gradeTheory } from "@/lib/exam.functions";
import { addGraveyardMistake, saveQuiz, useStudyState } from "@/lib/storage";
import type { CBTQuestion, QuizAttemptAnswer, TheoryQuestion } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/quiz/$quizId")({
  head: () => ({
    meta: [
      { title: "Practice Paper — ExamForge" },
      {
        name: "description",
        content:
          "Sit an AI-generated CBT or written practice paper with instant colour feedback and semantic marking.",
      },
      { property: "og:title", content: "Practice Paper — ExamForge" },
      {
        property: "og:description",
        content: "Timed CBT drills and professionally phrased written exam questions with marks.",
      },
    ],
  }),
  component: QuizPage,
});

function QuizPage() {
  const { quizId } = useParams({ from: "/_authenticated/quiz/$quizId" });
  const { state, hydrated, update } = useStudyState();
  const navigate = useNavigate();
  const grade = useServerFn(gradeTheory);

  const quiz = state.quizzes.find((q) => q.id === quizId);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<QuizAttemptAnswer[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [essay, setEssay] = useState("");
  const [grading, setGrading] = useState(false);
  const [lastGrade, setLastGrade] = useState<QuizAttemptAnswer | null>(null);
  const [seconds, setSeconds] = useState(0);

  const isCbt = quiz?.mode === "cbt";
  const perQuestion = 60;

  useEffect(() => {
    if (!isCbt) return;
    setSeconds(perQuestion);
    const id = setInterval(() => setSeconds((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(id);
  }, [index, isCbt]);

  const question = quiz?.questions[index];

  const finish = (all: QuizAttemptAnswer[]) => {
    if (!quiz) return;
    const score = isCbt
      ? (all.filter((a) => a.correct).length / all.length) * 100
      : (all.reduce((s, a) => s + (a.awarded ?? 0), 0) /
          Math.max(
            1,
            all.reduce((s, a) => s + (a.outOf ?? 0), 0),
          )) *
        100;
    update((prev) =>
      saveQuiz(prev, {
        ...quiz,
        answers: all,
        completedAt: Date.now(),
        scorePercent: Math.round(score),
      }),
    );
    navigate({ to: "/review/$quizId", params: { quizId } });
  };

  const next = (answer: QuizAttemptAnswer) => {
    const all = [...answers, answer];
    setAnswers(all);
    setPicked(null);
    setEssay("");
    setLastGrade(null);

    // Immediately push any missed question to Graveyard so early exit doesn't lose it
    if (!answer.correct && question) {
      update((prev) => addGraveyardMistake(prev, question, quizId));
    }

    if (index + 1 >= (quiz?.questions.length ?? 0)) finish(all);
    else setIndex(index + 1);
  };

  const totalMarks = useMemo(
    () =>
      quiz?.questions.reduce((s, q) => s + (q.type === "theory" ? q.marks : 1), 0) ?? 0,
    [quiz],
  );

  if (!hydrated) {
    return (
      <AppShell>
        <Loader2 className="mx-auto mt-20 size-6 animate-spin text-primary" />
      </AppShell>
    );
  }

  if (!quiz || !question) {
    return (
      <AppShell>
        <div className="neon-panel p-10 text-center">
          <p>This paper could not be found.</p>
          <Button asChild className="mt-4">
            <Link to="/courses">Back to archive</Link>
          </Button>
        </div>
      </AppShell>
    );
  }

  const progress = (index / quiz.questions.length) * 100;

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{quiz.title}</h1>
          <p className="text-sm text-muted-foreground">
            Question {index + 1} of {quiz.questions.length} · {totalMarks} total marks
          </p>
        </div>
        {isCbt && (
          <div
            className={cn(
              "flex items-center gap-2 rounded-full border px-4 py-2 font-mono text-lg",
              seconds <= 10
                ? "border-destructive/60 text-destructive glow-destructive"
                : "border-primary/40 text-primary",
            )}
          >
            <Timer className="size-4" /> 0:{String(seconds).padStart(2, "0")}
          </div>
        )}
      </div>
      <Progress value={progress} className="mt-4 h-1.5" />

      <div key={question.id} className="neon-panel animate-rise mt-6 p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="bg-accent/20 text-accent">{question.topic}</Badge>
          {question.type === "theory" && (
            <Badge className="bg-primary/20 font-mono text-primary">
              [{question.marks} Marks]
            </Badge>
          )}
        </div>
        <h2 className="mt-4 text-xl font-semibold leading-relaxed">{question.question}</h2>
        <SpeakButton className="mt-3" label="Read question" text={question.question} />

        {question.type === "cbt" ? (
          <CbtBody
            question={question}
            picked={picked}
            onPick={setPicked}
            onNext={() =>
              next({
                questionId: question.id,
                topic: question.topic,
                correct: picked === question.correctIndex,
                response: picked !== null ? question.options[picked] : "",
              })
            }
          />
        ) : (
          <TheoryBody
            question={question}
            essay={essay}
            setEssay={setEssay}
            grading={grading}
            result={lastGrade}
            onGrade={async () => {
              setGrading(true);
              try {
                const r = await grade({
                  data: {
                    question: [
                      question.question,
                      ...(question.parts ?? []).map(
                        (p) => `(${p.label}) [${p.marks} marks] ${p.prompt}`,
                      ),
                    ].join("\n"),
                    marks: question.marks,
                    keyPoints: [
                      ...question.keyPoints,
                      ...(question.parts ?? []).flatMap((p) =>
                        p.keyPoints.map((k) => `(${p.label}) ${k}`),
                      ),
                      ...(question.rubric ?? []).map(
                        (r) => `RUBRIC ${r.criterion} [${r.marks}]: ${r.descriptor}`,
                      ),
                    ],
                    modelAnswer: [
                      question.modelAnswer,
                      ...(question.parts ?? []).map((p) => `(${p.label}) ${p.modelAnswer}`),
                    ].join("\n\n"),
                    answer: essay,
                  },
                });

                setLastGrade({
                  questionId: question.id,
                  topic: question.topic,
                  correct: r.awarded >= question.marks * 0.7,
                  awarded: r.awarded,
                  outOf: question.marks,
                  response: essay,
                  feedback: r.feedback,
                  missing: r.missing ?? [],
                });
              } catch (error) {
                toast.error(error instanceof Error ? error.message : "Grading failed");
              } finally {
                setGrading(false);
              }
            }}
            onSkip={() => {
              setLastGrade({
                questionId: question.id,
                topic: question.topic,
                correct: false,
                awarded: 0,
                outOf: question.marks,
                response: essay.trim() || "(Skipped — sent to Graveyard)",
                feedback: "Skipped for review. Study the model answer below and conquer it in the Graveyard.",
                missing: question.keyPoints,
              });
              toast.info("Sent to Mistake Graveyard for redemption", { icon: "💀" });
            }}
            onNext={() => lastGrade && next(lastGrade)}
          />
        )}
      </div>
    </AppShell>
  );
}

function CbtBody({
  question,
  picked,
  onPick,
  onNext,
}: {
  question: CBTQuestion;
  picked: number | null;
  onPick: (i: number) => void;
  onNext: () => void;
}) {
  const answered = picked !== null;
  return (
    <>
      <div className="mt-6 space-y-3">
        {question.options.map((option, i) => {
          const isCorrect = i === question.correctIndex;
          const isPicked = i === picked;
          return (
            <button
              key={option + i}
              type="button"
              disabled={answered}
              onClick={() => onPick(i)}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl border px-4 py-3.5 text-left transition-all duration-300",
                !answered && "border-border bg-secondary/40 hover:border-primary/50 hover:bg-primary/5",
                answered && isCorrect && "border-success/70 bg-success/15 text-success",
                answered && isPicked && !isCorrect && "border-destructive/70 bg-destructive/15 text-destructive",
                answered && !isPicked && !isCorrect && "opacity-40",
              )}
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-lg border font-mono text-xs">
                {String.fromCharCode(65 + i)}
              </span>
              <span className="flex-1 text-sm sm:text-base">{option}</span>
              {answered && isCorrect && <CheckCircle2 className="size-5 shrink-0 text-success" />}
              {answered && isPicked && !isCorrect && (
                <XCircle className="size-5 shrink-0 text-destructive" />
              )}
            </button>
          );
        })}
      </div>

      {answered && (
        <div className="animate-rise mt-6 rounded-xl border border-primary/30 bg-primary/5 p-4">
          <p className="text-xs uppercase tracking-widest text-primary">Explanation</p>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {question.explanation}
          </p>
          <SpeakButton
            className="mt-3"
            label="Listen"
            text={`Correct answer: ${question.options[question.correctIndex]}. ${question.explanation}`}
          />
        </div>
      )}

      <Button className="mt-6 gap-2" size="lg" disabled={!answered} onClick={onNext}>
        Next <ChevronRight className="size-4" />
      </Button>
    </>
  );
}

function TheoryBody({
  question,
  essay,
  setEssay,
  grading,
  result,
  onGrade,
  onSkip,
  onNext,
}: {
  question: TheoryQuestion;
  essay: string;
  setEssay: (v: string) => void;
  grading: boolean;
  result: QuizAttemptAnswer | null;
  onGrade: () => void;
  onSkip: () => void;
  onNext: () => void;
}) {
  const parts = question.parts ?? [];
  const [partAnswers, setPartAnswers] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!parts.length) return;
    setEssay(
      parts
        .map((p) => `(${p.label}) ${(partAnswers[p.label] ?? "").trim()}`)
        .join("\n\n"),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partAnswers]);

  return (
    <>
      {parts.length > 0 ? (
        <div className="mt-6 space-y-5">
          {parts.map((part) => (
            <div key={part.label} className="rounded-xl border border-border bg-secondary/30 p-4">
              <div className="flex flex-wrap items-start gap-2">
                <span className="grid size-6 shrink-0 place-items-center rounded-md border border-primary/50 font-mono text-xs text-primary">
                  {part.label}
                </span>
                <p className="flex-1 text-sm leading-relaxed">{part.prompt}</p>
                <Badge className="bg-primary/15 font-mono text-primary">[{part.marks} Marks]</Badge>
              </div>
              <Textarea
                value={partAnswers[part.label] ?? ""}
                onChange={(e) =>
                  setPartAnswers((prev) => ({ ...prev, [part.label]: e.target.value }))
                }
                disabled={!!result}
                placeholder={`Answer part (${part.label})…`}
                className="mt-3 min-h-[120px] resize-none"
              />
            </div>
          ))}
        </div>
      ) : (
        <Textarea
          value={essay}
          onChange={(e) => setEssay(e.target.value)}
          disabled={!!result}
          placeholder="Write your full answer in your own words…"
          className="mt-6 min-h-[200px] resize-none"
        />
      )}

      {result && (
        <div className="animate-rise mt-5 space-y-3">
          <div
            className={cn(
              "rounded-xl border p-4",
              (result.awarded ?? 0) >= question.marks * 0.7
                ? "border-success/50 bg-success/10 glow-success"
                : "border-warning/50 bg-warning/10",
            )}
          >
            <p className="font-mono text-2xl font-bold">
              {result.awarded} / {question.marks} marks
            </p>
            <p className="mt-2 text-sm text-muted-foreground">{result.feedback}</p>
            {(result.missing?.length ?? 0) > 0 && (
              <div className="mt-3">
                <p className="text-xs uppercase tracking-widest text-destructive">
                  Missing technical definitions
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                  {result.missing?.map((m) => <li key={m}>{m}</li>)}
                </ul>
              </div>
            )}
          </div>
          <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
            <p className="text-xs uppercase tracking-widest text-primary">Answer key</p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {question.modelAnswer}
            </p>
            {parts.map((part) => (
              <div key={part.label} className="mt-3 border-t border-primary/20 pt-3">
                <p className="font-mono text-xs text-primary">
                  ({part.label}) [{part.marks} marks]
                </p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {part.modelAnswer}
                </p>
              </div>
            ))}
            <SpeakButton className="mt-3" label="Listen" text={question.modelAnswer} />
          </div>
          {(question.rubric?.length ?? 0) > 0 && (
            <div className="rounded-xl border border-border bg-secondary/40 p-4">
              <p className="text-xs uppercase tracking-widest text-muted-foreground">
                Grading rubric
              </p>
              <ul className="mt-2 space-y-2 text-sm">
                {question.rubric?.map((row) => (
                  <li key={row.criterion} className="flex gap-3">
                    <span className="font-mono text-primary">{row.marks}</span>
                    <span>
                      <span className="font-medium">{row.criterion}</span>{" "}
                      <span className="text-muted-foreground">— {row.descriptor}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        {!result ? (
          <>
            <Button size="lg" className="gap-2" disabled={grading} onClick={onGrade}>
              {grading && <Loader2 className="size-4 animate-spin" />}
              {grading ? "Marking…" : "Submit for marking"}
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="gap-2 text-rose-400 border-rose-500/40 hover:bg-rose-500/10"
              disabled={grading}
              onClick={onSkip}
            >
              <HelpCircle className="size-4" /> I don't know / Reveal Model Answer
            </Button>
          </>
        ) : (
          <Button size="lg" className="gap-2" onClick={onNext}>
            Next <ChevronRight className="size-4" />
          </Button>
        )}
      </div>
    </>
  );
              }
                      
