import { createFileRoute, Link, useNavigate, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CheckCircle2, ChevronRight, Flame, Timer, XCircle } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { recordGraveyardAttempt, saveQuiz, useStudyState } from "@/lib/storage";
import type { CBTQuestion, QuizAttemptAnswer } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/blitz/$quizId")({
  head: () => ({
    meta: [
      { title: "Rapid CBT Blitz — ExamForge" },
      { name: "description", content: "Run a 30-second rapid CBT practice round." },
      { property: "og:title", content: "Rapid CBT Blitz — ExamForge" },
      { property: "og:description", content: "Timed multiple-choice practice with instant feedback." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Blitz,
});

function Blitz() {
  const { quizId } = useParams({ from: "/_authenticated/blitz/$quizId" });
  const { state, hydrated, update } = useStudyState();
  const navigate = useNavigate();
  const quiz = state.quizzes.find((entry) => entry.id === quizId);
  const questions = quiz?.questions.filter((question): question is CBTQuestion => question.type === "cbt") ?? [];
  const [index, setIndex] = useState(0);
  const [seconds, setSeconds] = useState(30);
  const [picked, setPicked] = useState<number | null>(null);
  const [answered, setAnswered] = useState(false);
  const [answers, setAnswers] = useState<QuizAttemptAnswer[]>([]);

  const current = questions[index];

  useEffect(() => {
    if (!current || answered) return;
    if (seconds <= 0) {
      setPicked(-1);
      setAnswered(true);
      setAnswers((previous) => [...previous, {
        questionId: current.id,
        topic: current.topic,
        correct: false,
        response: "Timed out",
      }]);
      return;
    }
    const timer = window.setTimeout(() => setSeconds((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [answered, current, seconds]);

  const submit = (choice: number) => {
    if (!current || answered) return;
    const correct = choice === current.correctIndex;
    setPicked(choice);
    setAnswered(true);
    setAnswers((previous) => [...previous, {
      questionId: current.id,
      topic: current.topic,
      correct,
      response: choice >= 0 ? current.options[choice] ?? "" : "Timed out",
    }]);
    if (typeof window !== "undefined" && "AudioContext" in window) {
      try {
        const audio = new AudioContext();
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        oscillator.type = "sine";
        oscillator.frequency.value = correct ? 740 : 220;
        gain.gain.value = 0.06;
        oscillator.connect(gain);
        gain.connect(audio.destination);
        oscillator.start();
        oscillator.stop(audio.currentTime + 0.12);
        oscillator.onended = () => void audio.close();
      } catch {
        // Audio is optional; answering never depends on it.
      }
    }
  };

  const next = () => {
    if (!quiz || !answered) return;
    if (index + 1 < questions.length) {
      setIndex((value) => value + 1);
      setSeconds(30);
      setPicked(null);
      setAnswered(false);
      return;
    }
    const completedAnswers = answers;
    const scorePercent = Math.round((completedAnswers.filter((answer) => answer.correct).length / Math.max(1, questions.length)) * 100);
    update((previous) => {
      let nextState = previous;
      for (const answer of completedAnswers) {
        if (previous.graveyard?.some((target) => target.id === answer.questionId)) {
          nextState = recordGraveyardAttempt(nextState, answer.questionId, answer.correct);
        }
      }
      return saveQuiz(nextState, { ...quiz, answers: completedAnswers, completedAt: Date.now(), scorePercent });
    });
    navigate({ to: "/review/$quizId", params: { quizId: quiz.id } });
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Enter" && answered) {
        event.preventDefault();
        next();
      } else if (!answered && current) {
        const choice = Number(event.key) - 1;
        const letterChoice = event.key.toLowerCase().charCodeAt(0) - 97;
        const indexChoice = choice >= 0 && choice < current.options.length ? choice : letterChoice;
        if (indexChoice >= 0 && indexChoice < current.options.length) submit(indexChoice);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [answered, current, index, seconds]);

  if (!hydrated) return <AppShell><p className="text-center text-muted-foreground">Loading blitz…</p></AppShell>;
  if (!quiz || !questions.length || !current) {
    return <AppShell><div className="neon-panel p-8 text-center"><p>This CBT paper could not be found.</p><Button asChild className="mt-4"><Link to="/courses">Back to archive</Link></Button></div></AppShell>;
  }

  return (
    <AppShell>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><Badge className="gap-1 bg-accent/20 text-accent"><Flame className="size-3" /> Rapid CBT Blitz</Badge><h1 className="mt-3 text-2xl font-bold">{quiz.title}</h1><p className="text-sm text-muted-foreground">Question {index + 1} of {questions.length}</p></div>
        <div className={cn("flex items-center gap-2 rounded-full border px-4 py-2 font-mono text-lg", seconds <= 8 ? "border-destructive/60 text-destructive" : "border-primary/40 text-primary")}><Timer className="size-4" />0:{String(seconds).padStart(2, "0")}</div>
      </div>
      <Progress value={(index / questions.length) * 100} className="mt-4 h-1.5" />
      <section className="neon-panel mt-6 p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2"><Badge className="bg-accent/20 text-accent">{current.topic}</Badge>{current.priority && <Badge variant="outline">{current.priority}</Badge>}</div>
        <h2 className="mt-4 text-xl font-semibold leading-relaxed">{current.question}</h2>
        <div className="mt-6 space-y-3">
          {current.options.map((option, optionIndex) => {
            const isCorrect = optionIndex === current.correctIndex;
            const isPicked = optionIndex === picked;
            return <Button key={`${option}-${optionIndex}`} variant="outline" disabled={answered} onClick={() => submit(optionIndex)} className={cn("h-auto min-h-12 w-full justify-start gap-3 whitespace-normal px-4 py-3 text-left", answered && isCorrect && "border-success/70 bg-success/15 text-success", answered && isPicked && !isCorrect && "border-destructive/70 bg-destructive/15 text-destructive")}>
              <span className="grid size-7 shrink-0 place-items-center rounded border border-current font-mono text-xs">{String.fromCharCode(65 + optionIndex)}</span><span className="flex-1">{option}</span>{answered && isCorrect && <CheckCircle2 className="size-5" />}{answered && isPicked && !isCorrect && <XCircle className="size-5" />}
            </Button>;
          })}
        </div>
        {answered && <div className="mt-5 rounded border border-primary/30 bg-primary/5 p-4"><p className="text-xs uppercase text-primary">{picked === current.correctIndex ? "Correct" : "Review"}</p><p className="mt-2 text-sm text-muted-foreground">{current.explanation}</p></div>}
        <Button className="mt-6 gap-2" disabled={!answered} onClick={next}>Next <ChevronRight className="size-4" /></Button>
      </section>
    </AppShell>
  );
}