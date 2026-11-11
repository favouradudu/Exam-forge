import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import {
  ArrowRight,
  Download,
  FileText,
  Filter,
  Flame,
  Layers,
  Loader2,
  Printer,
  RotateCcw,
  Skull,
  Target,
  Zap,
} from "lucide-react";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ExplainQuestionButton, QuestionEli10Dialog } from "@/components/QuestionEli10Dialog";
import { SpeakButton } from "@/components/SpeakButton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { downloadText, printQuizAsPdf, quizToAnki, quizToMarkdown, slug } from "@/lib/export";
import { useStudyState } from "@/lib/storage";
import type { Question } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/review/$quizId")({
  head: () => ({
    meta: [
      { title: "Tactical Paper Review — ExamForge" },
      {
        name: "description",
        content:
          "Target your exam slip-ups, listen to correct model answers, and drill unmastered questions in the Mistake Graveyard.",
      },
      { property: "og:title", content: "Tactical Paper Review — ExamForge" },
      {
        property: "og:description",
        content: "Zero passive review. Convert every mistake into active timed mastery.",
      },
    ],
  }),
  component: Review,
});

function Review() {
  const { quizId } = useParams({ from: "/_authenticated/review/$quizId" });
  const { state, hydrated } = useStudyState();
  const [onlyMissed, setOnlyMissed] = useState(false);
  const [eliQuestion, setEliQuestion] = useState<Question | null>(null);
  const [eliOpen, setEliOpen] = useState(false);

  const quiz = state.quizzes.find((q) => q.id === quizId);

  if (!hydrated) {
    return (
      <AppShell>
        <Loader2 className="mx-auto mt-20 size-6 animate-spin text-primary" />
      </AppShell>
    );
  }

  if (!quiz || !quiz.answers) {
    return (
      <AppShell>
        <div className="neon-panel p-10 text-center">
          <p>No completed attempt found for this paper.</p>
          <Button asChild className="mt-4">
            <Link to="/courses">Back to archive</Link>
          </Button>
        </div>
      </AppShell>
    );
  }

  const wrong = quiz.answers.filter((a) => !a.correct);
  const displayedQuestions = onlyMissed
    ? quiz.questions.filter((q) => wrong.some((w) => w.questionId === q.id))
    : quiz.questions;

  const cramText = quiz.questions
    .filter((q) => wrong.some((w) => w.questionId === q.id))
    .map((q) =>
      q.type === "cbt"
        ? `${q.question}. The correct answer is ${q.options[q.correctIndex]}. ${q.explanation}`
        : `${q.question}. Model answer: ${q.modelAnswer}`,
    )
    .join(" ");

  const courseName = state.courses.find((c) => c.id === quiz.courseId)?.name ?? "Course";

  return (
    <AppShell>
      {/* Header bar */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold font-display">{quiz.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {quiz.answers.length - wrong.length} of {quiz.answers.length} correct
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-2">
                <Download className="size-4" /> Export
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => printQuizAsPdf(quiz)}>
                <Printer className="size-4" /> Print / Save as PDF
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() =>
                  downloadText(`${slug(quiz.title)}.md`, quizToMarkdown(quiz), "text/markdown")
                }
              >
                <FileText className="size-4" /> Markdown
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() =>
                  downloadText(`${slug(quiz.title)}-anki.csv`, quizToAnki(quiz), "text/csv")
                }
              >
                <Layers className="size-4" /> Anki flashcards (CSV)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {quiz.mode === "cbt" && (
            <Button asChild size="sm" className="gap-1.5 font-bold">
              <Link to="/blitz/$quizId" params={{ quizId: quiz.id }}>
                <Flame className="size-4" /> Re-test in 30s Blitz
              </Link>
            </Button>
          )}

          <Button asChild variant="outline" size="sm" className="gap-2">
            <Link to="/courses">
              <RotateCcw className="size-4" /> New paper
            </Link>
          </Button>
        </div>
      </div>

      {/* Immediate Graveyard Action Banner if mistakes exist */}
      {wrong.length > 0 ? (
        <div className="mt-6 rounded-2xl border border-destructive/60 bg-destructive/10 p-6 glow-destructive animate-rise">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-destructive font-bold text-lg">
                <Skull className="size-5" />
                <span>{wrong.length} Failed Questions Moved to Mistake Graveyard</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Passive reading creates an illusion of competence. Destroy these blind spots under timed exam pressure right now.
              </p>
            </div>
            <Button asChild variant="destructive" size="lg" className="shrink-0 gap-2 font-bold">
              <Link to="/graveyard">
                <Skull className="size-4" /> Kill Mistakes in Graveyard <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-6 rounded-2xl border border-success/40 bg-success/10 p-4 flex items-center gap-3 text-success">
          <Zap className="size-5 shrink-0" />
          <p className="text-sm font-semibold">
            Flawless attempt! 100% score recorded. No blind spots detected on this paper.
          </p>
        </div>
      )}

      {/* Score and Audio Cram */}
      <div className="neon-panel mt-6 p-6">
        <div className="flex items-end gap-3">
          <p className="font-display text-5xl font-bold neon-text">{quiz.scorePercent}%</p>
          <Badge className="mb-2 gap-1 bg-secondary text-foreground">
            <Target className="size-3" /> {quiz.mode === "cbt" ? "CBT" : "Written"}
          </Badge>
        </div>
        <Progress value={quiz.scorePercent} className="mt-4 h-2" />
        {cramText && (
          <SpeakButton className="mt-4" label="Audio cram missed answers" text={cramText} />
        )}
      </div>

      {/* Filter Bar */}
      <div className="mt-8 flex items-center justify-between">
        <h2 className="text-lg font-bold font-display">Question Breakdown</h2>
        {wrong.length > 0 && (
          <Button
            variant={onlyMissed ? "secondary" : "outline"}
            size="sm"
            className="gap-2 text-xs"
            onClick={() => setOnlyMissed((prev) => !prev)}
          >
            <Filter className="size-3.5" />
            {onlyMissed ? "Showing: Missed Only" : "Filter: Missed Only"}
          </Button>
        )}
      </div>

      {/* Question Cards */}
      <div className="mt-4 space-y-4">
        {displayedQuestions.map((question, i) => {
          const answer = quiz.answers?.find((a) => a.questionId === question.id);
          if (!answer) return null;
          return (
            <article
              key={question.id}
              className={cn(
                "neon-panel animate-rise p-6",
                answer.correct ? "border-success/40" : "border-destructive/50",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-muted-foreground">Q{i + 1}</span>
                  <Badge className="bg-accent/20 text-accent">{question.topic}</Badge>

                  {question.priority === "anchor" && (
                    <Badge variant="outline" className="border-primary/50 text-primary bg-primary/10 text-xs">
                      High Yield (Anchor)
                    </Badge>
                  )}
                  {question.priority === "detail" && (
                    <Badge variant="outline" className="border-destructive/50 text-destructive bg-destructive/10 text-xs">
                      Exam Trap / Detail
                    </Badge>
                  )}
                  {question.priority === "supporting" && (
                    <Badge variant="outline" className="border-accent/50 text-accent bg-accent/10 text-xs">
                      Supporting
                    </Badge>
                  )}

                  {question.type === "theory" && (
                    <Badge className="bg-primary/20 font-mono text-primary">
                      {answer.awarded}/{question.marks} Marks
                    </Badge>
                  )}
                  <Badge
                    className={cn(
                      answer.correct
                        ? "bg-success/20 text-success"
                        : "bg-destructive/20 text-destructive",
                    )}
                  >
                    {answer.correct ? "Correct" : "Needs review"}
                  </Badge>
                </div>

                <ExplainQuestionButton
                  onClick={() => {
                    setEliQuestion(question);
                    setEliOpen(true);
                  }}
                />
              </div>

              <h3 className="mt-3 font-semibold leading-relaxed">{question.question}</h3>

              {question.type === "cbt" ? (
                <div className="mt-4 space-y-2">
                  {question.options.map((option, oi) => (
                    <div
                      key={option + oi}
                      className={cn(
                        "rounded-lg border px-3 py-2 text-sm",
                        oi === question.correctIndex
                          ? "border-success/60 bg-success/10 text-success"
                          : option === answer.response
                            ? "border-destructive/60 bg-destructive/10 text-destructive"
                            : "border-border/60 text-muted-foreground",
                      )}
                    >
                      {option}
                    </div>
                  ))}
                  <p className="pt-2 text-sm text-muted-foreground">{question.explanation}</p>
                  <SpeakButton
                    className="mt-2"
                    label="Listen"
                    text={`${question.question}. Correct answer: ${question.options[question.correctIndex]}. ${question.explanation}`}
                  />
                </div>
              ) : (
                <div className="mt-4 space-y-3 text-sm">
                  <div className="rounded-lg border border-border bg-secondary/40 p-3">
                    <p className="text-xs uppercase tracking-widest text-muted-foreground">
                      Your answer
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-muted-foreground">
                      {answer.response || "—"}
                    </p>
                  </div>
                  {answer.feedback && (
                    <p className="text-muted-foreground">{answer.feedback}</p>
                  )}
                  {(answer.missing?.length ?? 0) > 0 && (
                    <div>
                      <p className="text-xs uppercase tracking-widest text-destructive">
                        Missing definitions
                      </p>
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-muted-foreground">
                        {answer.missing?.map((m) => (
                          <li key={m}>{m}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
                    <p className="text-xs uppercase tracking-widest text-primary">Answer key</p>
                    <p className="mt-1 whitespace-pre-wrap text-muted-foreground">
                      {question.modelAnswer}
                    </p>
                    {question.parts?.map((part) => (
                      <div key={part.label} className="mt-2 border-t border-primary/20 pt-2">
                        <p className="font-mono text-xs text-primary">
                          ({part.label}) [{part.marks} marks] {part.prompt}
                        </p>
                        <p className="mt-1 whitespace-pre-wrap text-muted-foreground">
                          {part.modelAnswer}
                        </p>
                      </div>
                    ))}
                  </div>
                  {(question.rubric?.length ?? 0) > 0 && (
                    <div className="rounded-lg border border-border bg-secondary/40 p-3">
                      <p className="text-xs uppercase tracking-widest text-muted-foreground">
                        Grading rubric
                      </p>
                      <ul className="mt-1.5 space-y-1.5">
                        {question.rubric?.map((row) => (
                          <li key={row.criterion} className="flex gap-2">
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
                  <SpeakButton label="Listen" text={question.modelAnswer} />
                </div>
              )}
            </article>
          );
        })}
      </div>

      <QuestionEli10Dialog
        question={eliQuestion}
        courseId={quiz.courseId}
        courseName={courseName}
        open={eliOpen}
        onOpenChange={setEliOpen}
      />
    </AppShell>
  );
        }
                        
