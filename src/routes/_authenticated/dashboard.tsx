import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowRight,
  Brain,
  CheckCircle2,
  Flame,
  Library,
  Sparkles,
  Upload,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Pomodoro } from "@/components/Pomodoro";
import { ResetAllData } from "@/components/ResetAllData";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { readinessScore, useStudyState } from "@/lib/storage";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Study Dashboard — ExamForge" },
      {
        name: "description",
        content:
          "Track your study streak, completed practice papers and exam readiness score in one futuristic dashboard.",
      },
      { property: "og:title", content: "Study Dashboard — ExamForge" },
      {
        property: "og:description",
        content: "Streaks, readiness score, focus timer and recent paper performance at a glance.",
      },
    ],
  }),
  component: Dashboard,
});

function Stat({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Flame;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="neon-panel animate-rise p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs uppercase tracking-widest text-muted-foreground">{label}</span>
        <Icon className="size-4 text-primary" />
      </div>
      <p className="mt-3 font-display text-3xl font-bold">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

function Dashboard() {
  const { state, hydrated, update } = useStudyState();
  const readiness = readinessScore(state);
  const completed = state.quizzes.filter((q) => q.completedAt);

  return (
    <AppShell>
      <section className="neon-panel animate-rise relative overflow-hidden p-8">
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs text-primary">
            <Sparkles className="size-3.5" /> Word-for-word question forging
          </span>
          <h1 className="mt-4 text-4xl font-bold leading-tight sm:text-5xl">
            Master <span className="neon-text">CBT & written</span> exams with nothing left
            uncovered.
          </h1>
          <p className="mt-3 text-muted-foreground">
            Feed ExamForge your chapters. It reads every sentence and definition, then drills you
            until the material is yours.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild size="lg" className="gap-2">
              <Link to="/upload">
                <Upload className="size-4" /> Ingest material
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="gap-2">
              <Link to="/courses">
                <Library className="size-4" /> Course archive <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          icon={Flame}
          label="Study streak"
          value={`${hydrated ? state.streak.count : 0}d`}
          hint="Consecutive active days"
        />
        <Stat
          icon={CheckCircle2}
          label="Tests completed"
          value={String(completed.length)}
          hint={`${state.quizzes.length} generated in total`}
        />
        <Stat
          icon={Brain}
          label="Chapters ingested"
          value={String(state.chapters.length)}
          hint={`${state.courses.length} course${state.courses.length === 1 ? "" : "s"}`}
        />
        <Stat
          icon={Activity}
          label="Focus sessions"
          value={String(state.pomodoroSessions)}
          hint="Completed pomodoros"
        />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="neon-panel p-6 lg:col-span-2">
          <h3 className="text-sm font-semibold text-muted-foreground">Readiness Score</h3>
          <div className="mt-3 flex items-end gap-3">
            <p className="font-display text-6xl font-bold neon-text">{readiness}</p>
            <span className="pb-2 text-sm text-muted-foreground">/ 100</span>
          </div>
          <Progress value={readiness} className="mt-4 h-2" />
          <p className="mt-3 text-sm text-muted-foreground">
            {readiness >= 80
              ? "Exam-ready. Run audio cram on the definitions you keep slipping on."
              : readiness >= 50
                ? "Solid base. Keep forging fresh papers from your chapters."
                : "Early days — ingest more chapters and complete practice tests."}
          </p>
          {completed.length > 0 && (
            <div className="mt-5 space-y-2">
              <p className="text-xs uppercase tracking-widest text-muted-foreground">
                Recent performance
              </p>
              {completed.slice(0, 4).map((quiz) => (
                <Link
                  key={quiz.id}
                  to="/review/$quizId"
                  params={{ quizId: quiz.id }}
                  className="flex items-center justify-between rounded-lg border border-border/70 bg-secondary/40 px-3 py-2 text-sm transition-colors hover:border-primary/50"
                >
                  <span className="truncate">{quiz.title}</span>
                  <span className="font-mono text-primary">{quiz.scorePercent}%</span>
                </Link>
              ))}
            </div>
          )}
        </div>
        <Pomodoro
          onSessionComplete={() =>
            update((prev) => ({ ...prev, pomodoroSessions: prev.pomodoroSessions + 1 }))
          }
        />
      </div>

      <div className="neon-panel mt-6 flex flex-wrap items-center justify-between gap-4 border-destructive/40 p-6">
        <div>
          <h3 className="text-sm font-semibold">Restart from scratch</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Wipes every course, chapter, uploaded document, paper and stat on this account.
          </p>
        </div>
        <ResetAllData />
      </div>
    </AppShell>
  );
}
