import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { Archive, FileStack, Loader2, PenLine, Trash2, Zap } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { SpeakButton } from "@/components/SpeakButton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { generateQuestions } from "@/lib/exam.functions";
import { saveQuiz, uid, useStudyState, weaknessMap } from "@/lib/storage";
import type { CBTQuestion, Mode, Question, TheoryQuestion } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/courses")({
  head: () => ({
    meta: [
      { title: "Course Archive — ExamForge" },
      {
        name: "description",
        content:
          "Browse accumulated chapters per course, launch CBT or written practice papers, and revisit archived courses.",
      },
      { property: "og:title", content: "Course Archive — ExamForge" },
      {
        property: "og:description",
        content: "Every course, chapter and generated question bank kept cleanly separated.",
      },
    ],
  }),
  component: Courses,
});

function Courses() {
  const { state, update } = useStudyState();
  const navigate = useNavigate();
  const generate = useServerFn(generateQuestions);
  const [busy, setBusy] = useState<string | null>(null);
  const [count, setCount] = useState(15);
  const weak = useMemo(() => weaknessMap(state), [state]);

  const start = async (courseId: string, mode: Mode) => {
    const course = state.courses.find((c) => c.id === courseId);
    const chapters = state.chapters.filter((c) => c.courseId === courseId);
    if (!course || chapters.length === 0) return;

    setBusy(`${courseId}-${mode}`);
    try {
      const result = await generate({
        data: {
          mode,
          count,
          courseName: course.name,
          chapterTitles: chapters.map((c) => c.title),
          material: chapters.map((c) => `## ${c.title}\n${c.rawText}`).join("\n\n"),
          focusTopics: weak
            .filter((w) => w.rate >= 0.4)
            .slice(0, 5)
            .map((w) => w.topic),
        },
      });

      const questions: Question[] = (result.questions ?? []).map((q, i) =>
        mode === "cbt"
          ? ({
              id: `${i}-${uid()}`,
              type: "cbt",
              topic: q.topic || "General",
              question: q.question || "",
              options: q.options ?? [],
              correctIndex: typeof q.correctIndex === "number" ? q.correctIndex : 0,
              explanation: q.explanation || "",
            } satisfies CBTQuestion)
          : ({
              id: `${i}-${uid()}`,
              type: "theory",
              topic: q.topic || "General",
              question: q.question || "",
              marks: typeof q.marks === "number" ? q.marks : 5,
              modelAnswer: q.modelAnswer || "",
              keyPoints: q.keyPoints ?? [],
            } satisfies TheoryQuestion),
      );

      if (!questions.length) throw new Error("No questions were generated. Try again.");

      const quizId = uid();
      update((prev) =>
        saveQuiz(prev, {
          id: quizId,
          courseId,
          chapterIds: chapters.map((c) => c.id),
          title: `${course.name} · ${mode === "cbt" ? "CBT" : "Written"} paper`,
          mode,
          createdAt: Date.now(),
          questions,
        }),
      );
      navigate({ to: "/quiz/$quizId", params: { quizId } });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Generation failed");
    } finally {
      setBusy(null);
    }
  };

  return (
    <AppShell>
      <h1 className="text-3xl font-bold">Course Archive</h1>
      <p className="mt-2 text-muted-foreground">
        Chapters accumulate per course. Marking a final chapter seals the course into the archive.
      </p>

      <div className="neon-panel mt-6 flex flex-wrap items-center gap-4 p-5">
        <div className="min-w-[240px] flex-1">
          <Label className="text-xs uppercase tracking-widest text-muted-foreground">
            Questions per paper: <span className="font-mono text-primary">{count}</span>
          </Label>
          <Slider
            className="mt-3"
            min={5}
            max={40}
            step={5}
            value={[count]}
            onValueChange={(v) => setCount(v[0])}
          />
        </div>
        {weak.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Weak topics are automatically weighted into new papers.
          </p>
        )}
      </div>

      {state.courses.length === 0 && (
        <div className="neon-panel mt-6 p-10 text-center">
          <FileStack className="mx-auto size-8 text-primary" />
          <p className="mt-3 text-sm text-muted-foreground">
            No courses yet. Ingest your first chapter to begin.
          </p>
          <Button asChild className="mt-4">
            <Link to="/upload">Ingest material</Link>
          </Button>
        </div>
      )}

      <div className="mt-6 space-y-4">
        {state.courses.map((course) => {
          const chapters = state.chapters.filter((c) => c.courseId === course.id);
          const quizzes = state.quizzes.filter((q) => q.courseId === course.id);
          return (
            <section key={course.id} className="neon-panel animate-rise p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-xl font-semibold">
                    {course.name}
                    {course.archived && (
                      <Badge className="gap-1 bg-accent/20 text-accent">
                        <Archive className="size-3" /> Archived
                      </Badge>
                    )}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {chapters.length} chapter{chapters.length === 1 ? "" : "s"} · {quizzes.length}{" "}
                    paper{quizzes.length === 1 ? "" : "s"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    className="gap-2"
                    disabled={busy !== null || !chapters.length}
                    onClick={() => start(course.id, "cbt")}
                  >
                    {busy === `${course.id}-cbt` ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Zap className="size-4" />
                    )}
                    CBT mode
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-2"
                    disabled={busy !== null || !chapters.length}
                    onClick={() => start(course.id, "theory")}
                  >
                    {busy === `${course.id}-theory` ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <PenLine className="size-4" />
                    )}
                    Written mode
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() =>
                      update((prev) => ({
                        ...prev,
                        courses: prev.courses.filter((c) => c.id !== course.id),
                        chapters: prev.chapters.filter((c) => c.courseId !== course.id),
                        quizzes: prev.quizzes.filter((q) => q.courseId !== course.id),
                      }))
                    }
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>

              <div className="mt-5 grid gap-3 md:grid-cols-2">
                {chapters.map((chapter) => (
                  <div key={chapter.id} className="rounded-xl border border-border bg-secondary/30 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium">{chapter.title}</p>
                      {chapter.isFinal && (
                        <Badge className="bg-primary/20 text-primary">Final</Badge>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">
                      {chapter.summary}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {chapter.concepts.slice(0, 6).map((concept) => (
                        <span
                          key={concept}
                          className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary"
                        >
                          {concept}
                        </span>
                      ))}
                    </div>
                    <SpeakButton
                      className="mt-3"
                      label="Cram summary"
                      text={`${chapter.title}. ${chapter.summary}. Key definitions. ${chapter.definitions
                        .slice(0, 8)
                        .map((d) => `${d.term}: ${d.meaning}`)
                        .join(". ")}`}
                    />
                  </div>
                ))}
              </div>

              {quizzes.length > 0 && (
                <div className="mt-5 space-y-2">
                  <p className="text-xs uppercase tracking-widest text-muted-foreground">Papers</p>
                  {quizzes.map((quiz) => (
                    <Link
                      key={quiz.id}
                      to={quiz.completedAt ? "/review/$quizId" : "/quiz/$quizId"}
                      params={{ quizId: quiz.id }}
                      className="flex items-center justify-between rounded-lg border border-border/70 bg-secondary/40 px-3 py-2 text-sm transition-colors hover:border-primary/50"
                    >
                      <span className="truncate">
                        {quiz.title} · {quiz.questions.length} Qs
                      </span>
                      <span className="font-mono text-xs text-primary">
                        {quiz.completedAt ? `${quiz.scorePercent}%` : "Resume"}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </AppShell>
  );
}
