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
  Share2,
  Skull,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { ExplainQuestionButton, QuestionEli10Dialog } from "@/components/QuestionEli10Dialog";
import { SpeakButton } from "@/components/SpeakButton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import { exportQuizAsAnkiDeck, exportQuizAsMarkdown, printQuizAsPdf } from "@/lib/export";
import { toggleGraveyardTarget, useStudyState } from "@/lib/storage";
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
  component: ReviewPage,
});

function ReviewPage() {
  const { quizId } = useParams({ from: "/_authenticated/review/$quizId" });
  const { state, hydrated, update } = useStudyState();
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
          <p>This review is not available yet.</p>
          <Button asChild className="mt-4">
            <Link to="/courses">Back to courses</Link>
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
                onSelect={() => {
                  exportQuizAsMarkdown(quiz);
                  toast.success("Markdown exported");
                }}
              >
                <FileText className="size-4" /> Export Markdown
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => {
                  exportQuizAsAnkiDeck(quiz);
                  toast.success("Anki deck exported (TSV)");
                }}
              >
                <Layers className="size-4" /> Export Anki Deck
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={async () => {
              const url = window.location.href;
              if (navigator.share) {
                try {
                  await navigator.share({
                    title: quiz.title,
                    text: `I scored ${quiz.scorePercent ?? 0}% on ${quiz.title} on ExamForge.`,
                    url,
                  });
                } catch {
                  /* user cancelled */
                }
              } else {
                await navigator.clipboard.writeText(url);
                toast.success("Link copied to clipboard");
              }
            }}
          >
            <Share2 className="size-4" /> Share
          </Button>

          <Button asChild size="sm" className="gap-2">
            <Link to="/courses">
              <RotateCcw className="size-4" /> Finish Review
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
        <div className="mt-6 rounded-2xl border border-success/40 bg-success/10 p-6 glow-success animate-rise flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-success">Clean Sheet: 100% Score</h2>
            <p className="text-sm text-muted-foreground">
              Zero mistakes recorded. Try sitting a Blitz session to test your speed recall.
            </p>
          </div>
          <Button asChild variant="outline" className="gap-2 border-success/50 text-success">
            <Link to="/blitz/$quizId" params={{ quizId: quiz.id }}>
              <Flame className="size-4" /> Try Blitz Mode
            </Link>
          </Button>
        </div>
      )}

      {/* Score and Audio Cram */}
      <div className="neon-panel mt-6 p-6">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">Exam Performance</p>
          <span className="font-mono text-3xl font-bold text-primary">
            {quiz.scorePercent ?? 0}%
          </span>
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
          const inGraveyard = (state.graveyard ?? []).some((t) => t.id === question.id);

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

                <div className="flex items-center gap-2">
                  <Button
                    variant={inGraveyard ? "destructive" : "outline"}
                    size="sm"
                    className="h-8 gap-1.5 text-xs font-mono"
                    onClick={() => {
                      update((prev) => toggleGraveyardTarget(prev, question, quiz.id));
                      toast(inGraveyard ? "Retired from Graveyard" : "Moved to Graveyard", {
                        icon: inGraveyard ? "🗑️" : "💀",
                      });
                    }}
                  >
                    <Skull className="size-3.5" />
                    {inGraveyard ? "In Graveyard" : "Send to Graveyard"}
                  </Button>
                  <ExplainQuestionButton
                    onClick={() => {
                      setEliQuestion(question);
                      setEliOpen(true);
                    }}
                  />
                </div>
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
                          : answer.response === option
                            ? "border-destructive/60 bg-destructive/10 text-destructive"
                            : "border-border/40 text-muted-foreground",
                      )}
                    >
                      <span className="font-mono font-bold mr-2">
                        {String.fromCharCode(65 + oi)}.
                      </span>
                      {option}
                      {oi === question.correctIndex && " (Correct)"}
                      {answer.response === option && oi !== question.correctIndex && " (Your pick)"}
                    </div>
                  ))}
                  <p className="mt-3 text-xs text-muted-foreground border-t border-border/40 pt-2">
                    <strong className="text-foreground">Explanation:</strong>{" "}
                    {question.explanation}
                  </p>
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  <div className="rounded-xl border border-border bg-secondary/30 p-4">
                    <p className="text-xs uppercase tracking-widest text-muted-foreground">
                      Your answer
                    </p>
                    <p className="mt-1 text-sm whitespace-pre-wrap">{answer.response}</p>
                  </div>
                  <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
                    <p className="text-xs uppercase tracking-widest text-primary">Model answer</p>
                    <p className="mt-1 text-sm leading-relaxed whitespace-pre-wrap">
                      {question.modelAnswer}
                    </p>
                  </div>
                  {answer.feedback && (
                    <div className="rounded-xl border border-border bg-secondary/40 p-4">
                      <p className="text-xs uppercase tracking-widest text-muted-foreground">
                        Examiner feedback
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">{answer.feedback}</p>
                    </div>
                  )}
                  {(answer.missing?.length ?? 0) > 0 && (
                    <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4">
                      <p className="text-xs uppercase tracking-widest text-destructive">
                        Missing scoring keywords
                      </p>
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                        {answer.missing?.map((m) => <li key={m}>{m}</li>)}
                      </ul>
                    </div>
                  )}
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
                
