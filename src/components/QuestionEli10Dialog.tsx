import { useServerFn } from "@tanstack/react-start";
import { Eye, EyeOff, Lightbulb, Loader2, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { explainSimply } from "@/lib/exam.functions";
import { saveExplainer, uid, useStudyState } from "@/lib/storage";
import type { Explainer, FeynmanCheckData, Question } from "@/lib/types";

interface QuestionEli10DialogProps {
  question: Question | null;
  courseId?: string;
  courseName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function questionContext(question: Question) {
  if ("options" in question) {
    const options = question.options.map((option, index) => `${index + 1}. ${option}`).join("\n");
    return [
      `Question: ${question.question}`,
      `Options:\n${options}`,
      `Correct answer: ${question.options[question.correctIndex] ?? "Not provided"}`,
      `Explanation: ${question.explanation || "Not provided"}`,
    ].join("\n\n");
  }

  const parts = question.parts?.length
    ? `\n\nParts:\n${question.parts.map((part) => `(${part.label}) ${part.prompt}\nModel answer: ${part.modelAnswer}`).join("\n\n")}`
    : "";
  const rubric = question.rubric?.length
    ? `\n\nMarking rubric:\n${question.rubric.map((row) => `${row.criterion} (${row.marks} marks): ${row.descriptor}`).join("\n")}`
    : "";

  return [
    `Written question (${question.marks} marks): ${question.question}`,
    `Model answer: ${question.modelAnswer}`,
    question.keyPoints.length ? `Key points: ${question.keyPoints.join("; ")}` : "",
    parts,
    rubric,
  ]
    .filter(Boolean)
    .join("\n\n");
}

function makeExplainer(
  result: Awaited<ReturnType<ReturnType<typeof useServerFn<typeof explainSimply>>>>,
  question: Question,
  courseId: string | undefined,
  courseName: string,
): Explainer {
  return {
    id: uid(),
    createdAt: Date.now(),
    topic: question.topic || result.title || "Class confusion",
    sourceName: `${courseName} · Question explanation`,
    courseId,
    title: result.title ?? "Made simple",
    hook: result.hook ?? "",
    eli10: result.eli10 ?? "",
    realWorld: result.realWorld ?? [],
    engineeringMachine: result.engineeringMachine,
    markingKeywords: result.markingKeywords ?? [],
    feynmanCheck: result.feynmanCheck,
    steps: result.steps ?? [],
    shortcuts: result.shortcuts ?? [],
    pitfalls: result.pitfalls ?? [],
    memoryHook: result.memoryHook ?? "",
    funFact: result.funFact ?? "",
    checks: result.checks ?? [],
    lesson: result.lesson ?? [],
  };
}

export function ExplainQuestionButton({ onClick }: { onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label="Explain this question with ELI10"
      title="Explain this question with ELI10"
      onClick={onClick}
    >
      <Lightbulb className="size-4" />
    </Button>
  );
}

export function FeynmanReversalCheck({ check }: { check?: FeynmanCheckData }) {
  const [answer, setAnswer] = useState("");
  const [revealed, setRevealed] = useState(false);

  if (!check) return null;

  return (
    <section className="space-y-3 rounded-lg border border-primary/30 bg-primary/5 p-4">
      <h3 className="flex items-center gap-2 font-semibold">
        <Lightbulb className="size-4 text-primary" /> Feynman Reversal
      </h3>
      <p className="text-sm font-medium leading-relaxed">
        In your own words: why does {check.concept} fail if {check.condition} is missing?
      </p>
      <Textarea
        value={answer}
        onChange={(event) => setAnswer(event.target.value)}
        placeholder="Explain the cause in one or two sentences…"
        aria-label="Your Feynman explanation"
        className="min-h-24 resize-y bg-background/70"
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="gap-2"
        aria-expanded={revealed}
        onClick={() => setRevealed((value) => !value)}
      >
        {revealed ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        {revealed ? "Hide model explanation" : "Reveal model explanation"}
      </Button>
      {revealed && (
        <p className="border-t border-border/60 pt-3 text-sm leading-relaxed text-muted-foreground">
          {check.answer}
        </p>
      )}
    </section>
  );
}

export function QuestionEli10Dialog({
  question,
  courseId,
  courseName,
  open,
  onOpenChange,
}: QuestionEli10DialogProps) {
  const explain = useServerFn(explainSimply);
  const { update } = useStudyState();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Explainer | null>(null);

  const run = async () => {
    if (!question) return;
    setBusy(true);
    setResult(null);
    try {
      const response = await explain({
        data: {
          topic: `${courseName} · ${question.topic || "Question"}`,
          text: questionContext(question),
        },
      });
      const item = makeExplainer(response, question, courseId, courseName);
      update((previous) => saveExplainer(previous, item));
      setResult(item);
      toast.success(`ELI10 saved under ${courseName}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not explain this question.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setResult(null);
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 pr-8">
            <Lightbulb className="size-5 text-primary" /> ELI10 this question
          </DialogTitle>
          <DialogDescription>
            {courseName} · {question?.topic || "Question"}. The full question and answer context will be explained and saved to this course.
          </DialogDescription>
        </DialogHeader>

        {question && (
          <div className="space-y-4">
            <div className="rounded-lg border border-border bg-secondary/30 p-3">
              <p className="text-sm font-medium">{question.question}</p>
            </div>
            <Button type="button" onClick={() => void run()} disabled={busy} className="gap-2">
              {busy ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Building explanation…
                </>
              ) : (
                <>
                  <Sparkles className="size-4" /> Explain with the 3-tier bridge
                </>
              )}
            </Button>

            {result && (
              <div className="space-y-4 border-t border-border pt-4">
                <div>
                  <p className="text-xs font-semibold uppercase text-primary">Tier 1 · Intuition</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">{result.eli10}</p>
                </div>
                {result.engineeringMachine && (
                  <div>
                    <p className="text-xs font-semibold uppercase text-emerald-500">Tier 2 · Engineering machine</p>
                    <p className="mt-1 text-sm font-medium">{result.engineeringMachine.system}</p>
                    <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                      {result.engineeringMachine.howItWorks}
                    </p>
                    {result.engineeringMachine.stateTrace && result.engineeringMachine.stateTrace.length > 0 && (
                      <ol className="mt-2 space-y-2">
                        {result.engineeringMachine.stateTrace.map((step, index) => (
                          <li key={`${step.step}-${index}`} className="rounded-md border border-border bg-secondary/30 p-3 text-xs">
                            <p className="font-semibold">Step {step.step}: {step.operation}</p>
                            <p className="mt-1 text-muted-foreground">Before: {step.initialState}</p>
                            <p className="text-muted-foreground">After: {step.finalState}</p>
                            {step.note && <p className="mt-1 text-muted-foreground">{step.note}</p>}
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}
                {result.markingKeywords && result.markingKeywords.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold uppercase text-amber-500">Tier 3 · Marking keywords</p>
                    <ul className="mt-2 space-y-2">
                      {result.markingKeywords.map((keyword, index) => (
                        <li key={`${keyword.keyword}-${index}`} className="rounded-md border border-border p-3 text-sm">
                          <p className="font-semibold">{keyword.keyword}: {keyword.definition}</p>
                          <p className="mt-1 text-xs text-muted-foreground">{keyword.markingRationale}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <FeynmanReversalCheck check={result.feynmanCheck} />
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}