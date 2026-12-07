import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { flushStudySyncNow } from "@/lib/study-sync";
import { supabase } from "@/integrations/supabase/client";
import { readState } from "@/lib/storage";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  Flame,
  RotateCcw,
  Skull,
  Timer,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { ExplainQuestionButton, QuestionEli10Dialog } from "@/components/QuestionEli10Dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { recordGraveyardAttempt, useStudyState } from "@/lib/storage";
import type { CBTQuestion, GraveyardTarget, Question, TheoryQuestion } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/graveyard")({
  head: () => ({
    meta: [
      { title: "Mistake Graveyard — ExamForge" },
      {
        name: "description",
        content: "Master your persistent exam mistakes with 2 consecutive timed wins.",
      },
      { property: "og:title", content: "Mistake Graveyard — ExamForge" },
    ],
  }),
  component: GraveyardPage,
});

function GraveyardPage() {
  const { state, update } = useStudyState();
  const graveyard = state.graveyard ?? [];

  const [drillTargets, setDrillTargets] = useState<GraveyardTarget[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [drillActive, setDrillActive] = useState(false);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [answered, setAnswered] = useState(false);
  const [timeLeft, setTimeLeft] = useState(30);

  const [eliQuestion, setEliQuestion] = useState<Question | null>(null);
  const [eliCourseId, setEliCourseId] = useState<string | undefined>(undefined);
  const [eliOpen, setEliOpen] = useState(false);

  // Keep the current drill's question order stable even when a target is retired.
  const activeTarget: GraveyardTarget | undefined = drillTargets[currentIndex];

  // Pause timer when answered, inactive, or when ELI10 dialog is actively open
  useEffect(() => {
    if (!drillActive || answered || !activeTarget || eliOpen) return;
    const interval = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          handleAnswer(-1); // timeout = incorrect
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [drillActive, answered, activeTarget, eliOpen]);

  const handleStartDrill = () => {
    if (graveyard.length === 0) return;
    setDrillTargets(graveyard);
    setCurrentIndex(0);
    setSelectedOpt(null);
    setAnswered(false);
    setTimeLeft(30);
    setDrillActive(true);
  };

  const handleAnswer = (index: number) => {
    if (answered || !activeTarget) return;
    setSelectedOpt(index);
    setAnswered(true);

    const isCbt = "options" in activeTarget.question;
    const isCorrect = isCbt
      ? index === (activeTarget.question as CBTQuestion).correctIndex
      : index === 1; // For theory self-check

    setDrillTargets((targets) =>
      targets.map((target) =>
        target.id === activeTarget.id
          ? { ...target, consecutiveCorrect: isCorrect ? Math.min(target.consecutiveCorrect + 1, 2) : 0 }
          : target,
      ),
    );
    update((prev) => recordGraveyardAttempt(prev, activeTarget.id, isCorrect));

    if (isCorrect) {
      if (activeTarget.consecutiveCorrect + 1 >= 2) {
        toast.success("Mistake conquered! Target retired from Graveyard.", { icon: "🏆" });
      } else {
        toast.info("1 of 2 timed wins secured. One more to conquer!");
      }
    } else {
      toast.error("Streak reset to 0. Master this concept before testing again.");
    }
  };

 const graveyard = (state.graveyard ?? []).filter((t) => !t.retired);

const handleNext = async () => {
  setSelectedOpt(null);
  setAnswered(false);
  setTimeLeft(30);
  if (currentIndex + 1 < drillTargets.length) {
    setCurrentIndex((i) => i + 1);
  } else {
  setDrillActive(false);
  setDrillTargets([]);
  toast.success("Drill session complete!");

  const { data } = await supabase.auth.getUser();
  if (data.user?.id) {
    const freshState = readState();
    await flushStudySyncNow(data.user.id, freshState);
  }
}

  const courseName = state.courses.find((c) => c.id === eliCourseId)?.name ?? "Course";

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Skull className="size-6 text-rose-500" />
              <h1 className="text-2xl font-bold tracking-tight">Mistake Graveyard</h1>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Missed exam questions persist here until mastered with 2 consecutive timed wins.
            </p>
          </div>
          {graveyard.length > 0 && !drillActive && (
            <Button onClick={handleStartDrill} className="gap-2 bg-rose-600 hover:bg-rose-700">
              <Flame className="size-4" /> Start Rapid Drill ({graveyard.length} targets)
            </Button>
          )}
        </div>

        {graveyard.length === 0 && !drillActive ? (
          <Card className="border-dashed bg-secondary/20 p-12 text-center">
            <CheckCircle2 className="mx-auto size-12 text-emerald-400 mb-3" />
            <h3 className="text-lg font-semibold">Graveyard is Clean!</h3>
            <p className="text-sm text-muted-foreground max-w-sm mx-auto mt-1 mb-6">
              You have 0 lingering mistakes. Any questions you miss in CBT or Theory papers will appear here for targeted redemption.
            </p>
            <Button asChild variant="outline">
              <Link to="/courses">Browse Courses & Practice</Link>
            </Button>
          </Card>
        ) : !drillActive ? (
          <div className="grid gap-3 md:grid-cols-2">
            {graveyard.map((target) => {
              const isCbt = "options" in target.question;
              const sourceQuiz = state.quizzes.find((q) => q.id === target.sourceQuizId);
              return (
                <Card key={target.id} className="border-border/60 bg-card/60 p-4 space-y-2">
                  <div className="flex justify-between items-start gap-2">
                    <Badge variant="outline" className="text-[10px]">
                      {isCbt ? "CBT Question" : "Written Theory"}
                    </Badge>
                    <div className="flex items-center gap-2">
                      <ExplainQuestionButton
                        onClick={() => {
                          setEliQuestion(target.question);
                          setEliCourseId(sourceQuiz?.courseId);
                          setEliOpen(true);
                        }}
                      />
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-mono text-muted-foreground">Streak:</span>
                        <div className="flex gap-1">
                          <span className={`size-2.5 rounded-full ${target.consecutiveCorrect >= 1 ? "bg-emerald-400" : "bg-border"}`} />
                          <span className={`size-2.5 rounded-full ${target.consecutiveCorrect >= 2 ? "bg-emerald-400" : "bg-border"}`} />
                        </div>
                      </div>
                    </div>
                  </div>
                  <p className="text-sm font-medium line-clamp-3">{target.question.question}</p>
                  <p className="text-[11px] text-muted-foreground">
                    Topic: {target.question.topic || "General"}
                  </p>
                </Card>
              );
            })}
          </div>
        ) : (
          /* Active Drill Interface */
          activeTarget && (
            <div className="max-w-2xl mx-auto space-y-4">
              <div className="flex justify-between items-center">
                <Badge variant="secondary" className="gap-1.5">
                    Target {currentIndex + 1} of {drillTargets.length}
                </Badge>
                <div className="flex items-center gap-1 font-mono text-sm font-semibold text-rose-400">
                  <Timer className="size-4 animate-pulse" />
                  {timeLeft}s
                </div>
              </div>

              <Progress value={(timeLeft / 30) * 100} className="h-1.5" />

              <Card className="border-border/80 bg-card p-6 space-y-4">
                <div className="flex justify-between items-start">
                  <span className="text-xs uppercase font-mono text-muted-foreground">
                    Streak: {activeTarget.consecutiveCorrect} / 2 wins
                  </span>
                  <div className="flex items-center gap-2">
                    <ExplainQuestionButton
                      onClick={() => {
                        const sourceQuiz = state.quizzes.find((q) => q.id === activeTarget.sourceQuizId);
                        setEliQuestion(activeTarget.question);
                        setEliCourseId(sourceQuiz?.courseId);
                        setEliOpen(true);
                      }}
                    />
                    {"priority" in activeTarget.question && activeTarget.question.priority && (
                      <Badge variant="outline">{activeTarget.question.priority}</Badge>
                    )}
                  </div>
                </div>

                <h3 className="text-lg font-medium">{activeTarget.question.question}</h3>

                {"options" in activeTarget.question ? (
                  /* CBT Options */
                  <div className="grid gap-2 pt-2">
                    {(activeTarget.question as CBTQuestion).options.map((opt, idx) => {
                      const isCorrect = idx === (activeTarget.question as CBTQuestion).correctIndex;
                      const isSelected = selectedOpt === idx;
                      let btnClass = "border-border/60 bg-secondary/30 hover:bg-secondary/60";
                      if (answered) {
                        if (isCorrect) btnClass = "border-emerald-500 bg-emerald-500/20 text-emerald-300";
                        else if (isSelected) btnClass = "border-rose-500 bg-rose-500/20 text-rose-300";
                      }
                      return (
                        <button
                          key={`${activeTarget.id}-${idx}`}
                          disabled={answered}
                          onClick={() => handleAnswer(idx)}
                          className={`w-full text-left p-3 rounded-lg border text-sm transition-all flex items-center justify-between ${btnClass}`}
                        >
                          <span>{opt}</span>
                          {answered && isCorrect && <CheckCircle2 className="size-4 text-emerald-400 shrink-0" />}
                          {answered && isSelected && !isCorrect && <XCircle className="size-4 text-rose-400 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  /* Theory self-evaluation */
                  <div className="space-y-4 pt-2">
                    {!answered ? (
                      <div className="flex gap-3">
                        <Button onClick={() => handleAnswer(1)} className="flex-1 bg-emerald-600 hover:bg-emerald-700">
                          I can answer this fully
                        </Button>
                        <Button onClick={() => handleAnswer(0)} variant="outline" className="flex-1">
                          Need review
                        </Button>
                      </div>
                    ) : (
                      <div className="rounded-lg bg-secondary/40 p-4 text-xs space-y-2">
                        <p className="font-semibold text-foreground">Model Answer & Key Points:</p>
                        <p className="text-muted-foreground">{(activeTarget.question as TheoryQuestion).modelAnswer}</p>
                      </div>
                    )}
                  </div>
                )}

                {answered && (
                  <div className="pt-4 flex justify-end">
                    <Button onClick={handleNext} className="gap-2">
                      Next Target <ArrowRight className="size-4" />
                    </Button>
                  </div>
                )}
              </Card>
            </div>
          )
        )}
      </div>

      <QuestionEli10Dialog
        question={eliQuestion}
        courseId={eliCourseId}
        courseName={courseName}
        open={eliOpen}
        onOpenChange={setEliOpen}
      />
    </AppShell>
  );
                    }
                            
