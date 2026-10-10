import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  FileText,
  Flame,
  Library,
  Radar,
  Skull,
  Sparkles,
  Upload,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ResetAllData } from "@/components/ResetAllData";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useStudyState } from "@/lib/storage";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Exam Command Center — ExamForge" },
      {
        name: "description",
        content:
          "Tactical exam preparation command center: eliminate blind spots in the Mistake Graveyard, run 30s CBT Blitz, and print 1-page cram matrices.",
      },
      { property: "og:title", content: "Exam Command Center — ExamForge" },
      {
        property: "og:description",
        content: "Zero passive fluff. Every pixel tests you, flags a trap, or drills an answer.",
      },
    ],
  }),
  component: Dashboard,
});

export function Dashboard() {
  const { state, hydrated } = useStudyState();

  const graveyardTargets = state.graveyard ?? [];
  const unmastered = graveyardTargets.filter((t) => !t.mastered);
  const masteredCount = graveyardTargets.filter((t) => t.mastered).length;
  const courses = state.courses ?? [];
  const quizzes = state.quizzes ?? [];

  return (
    <AppShell>
      {/* Tactical Header */}
      <section className="neon-panel animate-rise relative overflow-hidden p-6 sm:p-8">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs text-primary font-mono">
              <Zap className="size-3.5" /> High-Yield Combat Mode
            </span>
            <h1 className="mt-3 text-3xl font-bold leading-tight sm:text-4xl font-display">
              Exam <span className="neon-text">Command Center</span>
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Zero passive vanity stats. Every tool here is built to expose your blind spots,
              drill instant recall, and weaponize your mark schemes.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <Button asChild size="lg" className="gap-2">
              <Link to="/upload">
                <Upload className="size-4" /> Ingest Material
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="gap-2">
              <Link to="/courses">
                <Library className="size-4" /> All Courses
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Emergency Blind Spot / Graveyard Bay */}
      {hydrated && unmastered.length > 0 ? (
        <div className="mt-6 rounded-2xl border border-destructive/60 bg-destructive/10 p-6 glow-destructive animate-rise">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-destructive font-bold text-lg">
                <Skull className="size-5" />
                <span>
                  {unmastered.length} Active Target{unmastered.length === 1 ? "" : "s"} in Mistake Graveyard
                </span>
                <Badge variant="destructive" className="ml-2 font-mono">
                  Needs 2 Timed Wins
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                These questions caused exam slip-ups. They will stay alive on your screen until you defeat them twice consecutively under 30 seconds.
              </p>
            </div>
            <Button asChild variant="destructive" size="lg" className="shrink-0 gap-2 font-bold">
              <Link to="/graveyard">
                <Skull className="size-4" /> Kill Mistakes Now <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-6 rounded-2xl border border-primary/30 bg-primary/5 p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-xl bg-primary/20 text-primary">
              <Skull className="size-5" />
            </span>
            <div>
              <p className="text-sm font-semibold">Mistake Graveyard is Clear</p>
              <p className="text-xs text-muted-foreground">
                {masteredCount > 0
                  ? `${masteredCount} mistakes buried and mastered so far.`
                  : "Missed questions from CBT or theory will automatically land here."}
              </p>
            </div>
          </div>
          <Button asChild variant="ghost" size="sm" className="gap-2">
            <Link to="/graveyard">View Graveyard</Link>
          </Button>
        </div>
      )}

      {/* Rapid Strike Bays (Courses) */}
      <section className="mt-8 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold font-display tracking-tight flex items-center gap-2">
              <Flame className="size-5 text-primary" /> Active Strike Bays
            </h2>
            <p className="text-xs text-muted-foreground">
              Direct access to 30s Rapid Blitz and Exam Trap Radars for your courses.
            </p>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/courses">View All ({courses.length})</Link>
          </Button>
        </div>

        {courses.length === 0 ? (
          <Card className="border-dashed border-border/80 bg-card/40">
            <CardContent className="flex flex-col items-center justify-center p-8 text-center space-y-3">
              <div className="grid size-12 place-items-center rounded-2xl bg-secondary text-muted-foreground">
                <BookOpen className="size-6" />
              </div>
              <p className="text-sm font-semibold">No Courses Ingested Yet</p>
              <p className="text-xs text-muted-foreground max-w-sm">
                Upload your lecture notes, slides, or syllabus to unlock the question forge, rapid blitz, and trap radar.
              </p>
              <Button asChild size="sm" className="gap-2 mt-2">
                <Link to="/upload">
                  <Upload className="size-4" /> Ingest First Course
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {courses.map((course) => {
              const courseQuizzes = quizzes.filter((q) => q.courseId === course.id);
              const latestQuiz = courseQuizzes[courseQuizzes.length - 1];

              return (
                <Card
                  key={course.id}
                  className="border-border/70 bg-card/60 transition-all hover:border-primary/50"
                >
                  <CardContent className="p-5 flex flex-col justify-between gap-4 h-full">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display font-bold text-base truncate">
                          {course.name}
                        </h3>
                        <Badge variant="outline" className="text-xs shrink-0 font-mono">
                          {course.chapterCount} ch
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {courseQuizzes.length} paper{courseQuizzes.length === 1 ? "" : "s"} forged
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/40">
                      {latestQuiz ? (
                        <Button asChild size="sm" className="gap-1.5 font-bold">
                          <Link
                            to="/blitz/$quizId"
                            params={{ quizId: latestQuiz.id }}
                          >
                            <Flame className="size-3.5" /> 30s Blitz
                          </Link>
                        </Button>
                      ) : (
                        <Button asChild size="sm" variant="outline">
                          <Link to="/courses">Forge Paper</Link>
                        </Button>
                      )}

                      <Button asChild size="sm" variant="secondary" className="gap-1.5">
                        <Link
                          to="/brief/$courseId"
                          params={{ courseId: course.id }}
                        >
                          <Radar className="size-3.5 text-primary" /> Exam Radar
                        </Link>
                      </Button>

                      {latestQuiz && (
                        <Button asChild size="sm" variant="ghost" className="gap-1.5 text-xs ml-auto">
                          <Link
                            to="/quiz/$quizId"
                            params={{ quizId: latestQuiz.id }}
                          >
                            Normal Test <ArrowRight className="size-3" />
                          </Link>
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Clean Bottom Reset */}
      <div className="neon-panel mt-10 flex flex-wrap items-center justify-between gap-4 border-destructive/30 p-5">
        <div>
          <h3 className="text-sm font-semibold">Account Data Clean</h3>
          <p className="text-xs text-muted-foreground">
            Clear all stored courses, chapters, and question banks for this account.
          </p>
        </div>
        <ResetAllData variant="compact" />
      </div>
    </AppShell>
  );
      }
              
