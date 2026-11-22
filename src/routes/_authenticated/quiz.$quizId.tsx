import { createFileRoute, useNavigate, useParams, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  HelpCircle,
  ImagePlus,
  Loader2,
  RotateCcw,
  Sparkles,
  Timer,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { SpeakButton } from "@/components/SpeakButton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { gradeTheory, ingestMaterial } from "@/lib/exam.functions";
import { addGraveyardMistake, saveQuiz, uid, useStudyState } from "@/lib/storage";
import type { CBTQuestion, QuizAttemptAnswer, TheoryQuestion } from "@/lib/types";
import { cn } from "@/lib/utils";

const readAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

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
  const course = state.courses.find((c) => c.id === quiz?.courseId);
  const courseName = course?.name ?? "Engineering Exam";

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

  const handleSelfGrade = (awarded: number, feedbackNotes: string) => {
    if (!question || question.type !== "theory") return;
    const passing = awarded >= question.marks * 0.7;
    const selfAnswer: QuizAttemptAnswer = {
      questionId: question.id,
      topic: question.topic,
      correct: passing,
      awarded,
      outOf: question.marks,
      response:
        essay.trim() || `(Solved & graded on physical paper — ${awarded}/${question.marks} marks)`,
      feedback: feedbackNotes,
      missing: passing ? [] : question.keyPoints,
    };
    next(selfAnswer);
    if (passing) {
      toast.success(`Awarded ${awarded}/${question.marks} marks!`);
    } else {
      toast.info(`Awarded ${awarded}/${question.marks} marks — added to Graveyard for review`, {
        icon: "💀",
      });
    }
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
            courseName={courseName}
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
                feedback:
                  "Skipped for review. Study the model answer below and conquer it in the Graveyard.",
                missing: question.keyPoints,
              });
              toast.info("Sent to Mistake Graveyard for redemption", { icon: "💀" });
            }}
            onSelfGrade={handleSelfGrade}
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
                !answered &&
                  "border-border bg-secondary/40 hover:border-primary/50 hover:bg-primary/5",
                answered && isCorrect && "border-success/70 bg-success/15 text-success",
                answered &&
                  isPicked &&
                  !isCorrect &&
                  "border-destructive/70 bg-destructive/15 text-destructive",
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
  courseName,
  essay,
  setEssay,
  grading,
  result,
  onGrade,
  onSkip,
  onSelfGrade,
  onNext,
}: {
  question: TheoryQuestion;
  courseName: string;
  essay: string;
  setEssay: (v: string) => void;
  grading: boolean;
  result: QuizAttemptAnswer | null;
  onGrade: () => void;
  onSkip: () => void;
  onSelfGrade: (awarded: number, feedback: string) => void;
  onNext: () => void;
}) {
  const ingest = useServerFn(ingestMaterial);
  const parts = question.parts ?? [];
  const [partAnswers, setPartAnswers] = useState<Record<string, string>>({});

  // Pen & paper camera snap state
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [snappedImages, setSnappedImages] = useState<{ id: string; name: string; dataUrl: string }[]>([]);
  const [transcribing, setTranscribing] = useState(false);

  // Self-check rubric audit state
  const [selfCheckMode, setSelfCheckMode] = useState(false);
  const [selfMarks, setSelfMarks] = useState<number>(Math.round(question.marks * 0.7));

  useEffect(() => {
    if (!parts.length) return;
    setEssay(
      parts
        .map((p) => `(${p.label}) ${(partAnswers[p.label] ?? "").trim()}`)
        .join("\n\n"),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partAnswers]);

  const handleSnapImages = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
    if (!files.length) return;

    setTranscribing(true);
    try {
      const loaded = await Promise.all(
        files.map(async (f) => ({
          id: uid(),
          name: f.name,
          dataUrl: await readAsDataUrl(f),
        })),
      );

      setSnappedImages((prev) => [...prev, ...loaded]);

      toast.info("Transcribing notebook page with AI vision...");
      const res = await ingest({
        data: {
          courseName,
          images: loaded.map((item) => ({ name: item.name, dataUrl: item.dataUrl })),
        },
      });

      if (res?.extractedText) {
        setEssay((prev) =>
          prev.trim()
            ? `${prev.trim()}\n\n---\n[Handwritten Solution Page]:\n${res.extractedText}`
            : res.extractedText,
        );
        toast.success("Notebook solution transcribed into the answer field!");
      } else {
        toast.warning("Could not extract clear text. You can still type or self-grade.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Vision transcription failed");
    } finally {
      setTranscribing(false);
    }
  };

  return (
    <>
      {/* Tactical Exam Hall / Paper Notice & Quick Action Banner */}
      {!result && !selfCheckMode && (
        <div className="mt-5 rounded-xl border border-primary/30 bg-primary/5 p-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <p className="font-semibold text-sm text-foreground flex items-center gap-1.5">
                ✍️ Pen & Paper Exam Hall Simulation
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Solve this derivation or essay in your exercise book with pen, then snap your page or self-grade.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) void handleSnapImages(e.target.files);
                }}
              />

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5 border-primary/50 text-primary hover:bg-primary/10"
                disabled={transcribing || grading}
                onClick={() => cameraInputRef.current?.click()}
              >
                {transcribing ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" /> Transcribing...
                  </>
                ) : (
                  <>
                    <Camera className="size-3.5" /> Snap Notebook Page
                  </>
                )}
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="gap-1.5"
                onClick={() => setSelfCheckMode(true)}
              >
                <BookOpen className="size-3.5 text-primary" /> Grade on Paper
              </Button>
            </div>
          </div>

          {/* Snapped notebook thumbnails */}
          {snappedImages.length > 0 && (
            <div className="mt-3 flex items-center gap-2 overflow-x-auto pt-2 border-t border-border/40">
              <span className="text-[11px] text-muted-foreground shrink-0">Snapped pages:</span>
              {snappedImages.map((img) => (
                <div
                  key={img.id}
                  className="relative group size-12 rounded-md overflow-hidden border border-border shrink-0"
                >
                  <img src={img.dataUrl} alt={img.name} className="size-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setSnappedImages((prev) => prev.filter((p) => p.id !== img.id))}
                    className="absolute right-0.5 top-0.5 bg-background/90 rounded-full p-0.5 shadow"
                  >
                    <X className="size-2.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* INSTANT RUBRIC SELF-CHECK MODE (Zero-Credit Paper Audit) */}
      {!result && selfCheckMode && (
        <div className="mt-6 rounded-xl border border-primary/40 bg-card/60 p-5 space-y-4 animate-rise">
          <div className="flex items-center justify-between border-b border-border/60 pb-3">
            <div className="flex items-center gap-2">
              <BookOpen className="size-4 text-primary" />
              <h3 className="font-semibold text-sm">Paper Audit: Marking Scheme & Rubric</h3>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 text-xs text-muted-foreground"
              onClick={() => setSelfCheckMode(false)}
            >
              Return to Answer Field
            </Button>
          </div>

                    {/* Model Answer */}
          <div className="rounded-lg border border-primary/20 bg-primary/5 p-3.5">
            <p className="text-xs uppercase tracking-widest text-primary font-medium">Model Answer</p>
            <p className="mt-1.5 text-sm leading-relaxed text-foreground/90 whitespace-pre-wrap">
              {question.modelAnswer}
            </p>
            {parts.map((p) => (
              <div key={p.label} className="mt-2.5 pt-2 border-t border-primary/15 text-xs">
                <span className="font-mono text-primary font-bold">
                  ({p.label}) [{p.marks} marks]:
                </span>{" "}
                <span className="text-muted-foreground">{p.modelAnswer}</span>
              </div>
            ))}
          </div>

          {/* Marking Rubric */}
          {(question.rubric?.length ?? 0) > 0 && (
            <div className="rounded-lg border border-border bg-secondary/30 p-3.5">
              <p className="text-xs uppercase tracking-widest text-muted-foreground font-medium">
                Step-by-Step Marking Breakdown
              </p>
              <ul className="mt-2 space-y-2 text-xs">
                {question.rubric?.map((row) => (
                  <li key={row.criterion} className="flex items-start gap-2.5">
                    <span className="font-mono px-1.5 py-0.5 rounded bg-primary/10 text-primary font-bold shrink-0">
                      +{row.marks}
                    </span>
                    <div>
                      <span className="font-medium text-foreground">{row.criterion}</span>
                      <p className="text-muted-foreground mt-0.5">{row.descriptor}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Key Marking Terms */}
          {question.keyPoints?.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs uppercase tracking-widest text-muted-foreground">
                Examiner Red-Pen Keywords
              </p>
              <div className="flex flex-wrap gap-1.5">
                {question.keyPoints.map((pt) => (
                  <Badge key={pt} variant="outline" className="text-xs bg-secondary/50 font-normal">
                    {pt}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Interactive Self-Marking Bar */}
          <div className="border-t border-border/60 pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Audit your physical notebook:</span>
              <span className="font-mono text-base font-bold text-primary">
                {selfMarks} / {question.marks} Marks
              </span>
            </div>

            <Slider
              value={[selfMarks]}
              min={0}
              max={question.marks}
              step={0.5}
              onValueChange={([val]) => setSelfMarks(val)}
              className="py-1"
            />

            <div className="flex items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs flex-1"
                onClick={() => setSelfMarks(0)}
              >
                0 Marks (Missed)
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs flex-1"
                onClick={() => setSelfMarks(Math.round(question.marks / 2))}
              >
                Half ({Math.round(question.marks / 2)})
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs flex-1"
                onClick={() => setSelfMarks(question.marks)}
              >
                Full ({question.marks})
              </Button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <Button
                type="button"
                size="lg"
                className="flex-1 gap-2"
                onClick={() =>
                  onSelfGrade(
                    selfMarks,
                    `Self-graded against marking scheme: awarded ${selfMarks}/${question.marks} marks.`,
                  )
                }
              >
                <Check className="size-4" /> Confirm {selfMarks} Marks & Next
              </Button>

              <Button
                type="button"
                variant="outline"
                size="lg"
                className="gap-2 text-rose-400 border-rose-500/40 hover:bg-rose-500/10"
                onClick={onSkip}
              >
                <HelpCircle className="size-4" /> Banish to Graveyard
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Answer Field (shown when not in self-check mode, or during review) */}
      {!selfCheckMode && (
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
                    <Badge className="bg-primary/15 font-mono text-primary">
                      [{part.marks} Marks]
                    </Badge>
                  </div>
                  <Textarea
                    value={partAnswers[part.label] ?? ""}
                    onChange={(e) =>
                      setPartAnswers((prev) => ({ ...prev, [part.label]: e.target.value }))
                    }
                    disabled={!!result}
                    placeholder={`Answer part (${part.label}) or snap notebook page above…`}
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
              placeholder="Write your answer, or tap 'Snap Notebook Page' above to transcribe from your exercise book…"
              className="mt-6 min-h-[200px] resize-none"
            />
          )}
        </>
      )}

      {/* AI Grading Result View */}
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
                  {result.missing?.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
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

      {/* Bottom Actions */}
      {!selfCheckMode && (
        <div className="mt-6 flex flex-wrap gap-3">
          {!result ? (
            <>
              <Button
                size="lg"
                className="gap-2"
                disabled={grading || transcribing}
                onClick={onGrade}
              >
                {grading && <Loader2 className="size-4 animate-spin" />}
                {grading ? "Marking…" : "Submit for AI Marking"}
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="gap-2 text-rose-400 border-rose-500/40 hover:bg-rose-500/10"
                disabled={grading || transcribing}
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
      )}
    </>
  );
}
