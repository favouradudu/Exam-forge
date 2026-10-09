import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import {
  Archive,
  Download,
  Flame,
  FileStack,
  FileText,
  Layers,
  Loader2,
  PenLine,
  Printer,
  Radar,
  Trash2,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { SpeakButton } from "@/components/SpeakButton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { generateQuestions } from "@/lib/exam.functions";
import {
  bankSignature,
  findBank,
  saveBank,
  saveQuiz,
  uid,
  useStudyState,
} from "@/lib/storage";
import { downloadText, printQuizAsPdf, quizToAnki, quizToMarkdown, slug } from "@/lib/export";
import type { CBTQuestion, Mode, Question, Quiz, TheoryQuestion } from "@/lib/types";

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
  const [variants, setVariants] = useState(false);

  const launch = (quiz: Quiz, blitz = false) => {
    update((prev) => saveQuiz(prev, quiz));
    navigate({ to: blitz ? "/blitz/$quizId" : "/quiz/$quizId", params: { quizId: quiz.id } });
  };

  const start = async (courseId: string, mode: Mode, blitz = false) => {
    const course = state.courses.find((c) => c.id === courseId);
    const chapters = state.chapters.filter((c) => c.courseId === courseId);
    if (!course || chapters.length === 0) return;

    const chapterIds = chapters.map((c) => c.id);
    const signature = bankSignature(chapterIds, variants);
    const cached = findBank(state, courseId, mode, signature);

    const makeQuiz = (questions: Question[]): Quiz => ({
      id: uid(),
      courseId,
      chapterIds,
      title: `${course.name} · ${mode === "cbt" ? "CBT" : "Written"} paper${variants ? " (variants)" : ""}`,
      mode,
      createdAt: Date.now(),
      questions: questions.map((q) => ({ ...q, id: `${q.id}-${uid()}` })),
    });

    if (cached?.questions.length) {
      toast.success("Loaded from your saved question bank — no regeneration needed.");
      launch(makeQuiz(cached.questions), blitz);
      return;
    }

    setBusy(`${courseId}-${mode}`);
    try {
      const result = await generate({
        data: {
          mode,
          variants,
          courseName: course.name,
          chapterTitles: chapters.map((c) => c.title),
          material: chapters.map((c) => `## ${c.title}\n${c.rawText}`).join("\n\n"),
        },
      });

      const questions: Question[] = (result.questions ?? []).map((q, i) =>
        q.kind === "cbt"
          ? ({
              id: `${i}-${uid()}`,
              type: "cbt",
              topic: q.topic || "General",
              question: q.question || "",
              options: q.options ?? [],
              correctIndex: typeof q.correctIndex === "number" ? q.correctIndex : 0,
              explanation: q.explanation || "",
              priority: q.priority,
            } satisfies CBTQuestion)
          : ({
              id: `${i}-${uid()}`,
              type: "theory",
              topic: q.topic || "General",
              question: q.question || "",
              marks: Math.min(10, typeof q.marks === "number" && q.marks > 0 ? q.marks : 5),
              modelAnswer: q.modelAnswer || "",
              keyPoints: q.keyPoints ?? [],
              parts: (q.parts ?? [])
                .filter((p) => (p?.prompt ?? "").trim())
                .map((p, pi) => ({
                  label: p.label || String.fromCharCode(97 + pi),
                  prompt: p.prompt || "",
                  marks: typeof p.marks === "number" ? p.marks : 0,
                  modelAnswer: p.modelAnswer || "",
                  keyPoints: p.keyPoints ?? [],
                })),
              rubric: (q.rubric ?? [])
                .filter((r) => (r?.criterion ?? "").trim())
                .map((r) => ({
                  criterion: r.criterion || "",
                  marks: typeof r.marks === "number" ? r.marks : 0,
                  descriptor: r.descriptor || "",
                })),
              priority: q.priority,
              mustIncludeTerms: q.mustIncludeTerms ?? [],
              answerStructure: q.answerStructure ?? [],
            } satisfies TheoryQuestion),

      );

      if (!questions.length) throw new Error("No questions were generated. Try again.");

      const quiz = makeQuiz(questions);
      update((prev) => {
        const [withBank] = saveBank(prev, { courseId, mode, signature, questions });
        return saveQuiz(withBank, quiz);
      });
      navigate({ to: blitz ? "/blitz/$quizId" : "/quiz/$quizId", params: { quizId: quiz.id } });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Generation failed");
    } finally {
      setBusy(null);
    }
  };

  const ExportMenu = ({ quiz }: { quiz: Quiz }) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" variant="ghost" className="gap-1.5 text-muted-foreground">
          <Download className="size-4" />
          <span className="hidden sm:inline">Export</span>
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
          onSelect={() => downloadText(`${slug(quiz.title)}-anki.csv`, quizToAnki(quiz), "text/csv")}
        >
          <Layers className="size-4" /> Anki flashcards (CSV)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <AppShell>
      <h1 className="text-3xl font-bold">Course Archive</h1>
      <p className="mt-2 text-muted-foreground">
        Chapters accumulate per course. Marking a final chapter seals the course into the archive.
      </p>

      <div className="neon-panel mt-6 p-5">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">
          Exhaustive extraction
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Papers are generated with no question cap — every page is mined sentence-by-sentence for
          the maximum number of authentic questions it can support. Every forged bank is saved, so
          re-running the same set loads instantly instead of regenerating.
        </p>
        <label className="mt-4 flex items-start gap-3 rounded-xl border border-border bg-secondary/30 p-3">
          <Switch checked={variants} onCheckedChange={setVariants} className="mt-0.5" />
          <span className="text-sm">
            <span className="font-medium">Variant engine</span>
            <span className="block text-xs text-muted-foreground">
              Paraphrases questions and swaps numerical figures for fresh values, recomputing answers
              so the core logic and correct answer stay valid.
            </span>
          </span>
        </label>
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
                    onClick={() => start(course.id, "cbt", true)}
                    title="Start a 30-second-per-question rapid CBT round"
                  >
                    <Flame className="size-4" /> Blitz
                  </Button>
                  <Button asChild size="sm" variant="ghost" className="gap-2">
                    <Link to="/brief/$courseId" params={{ courseId: course.id }}>
                      <Radar className="size-4" /> Exam radar
                    </Link>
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
                    <div
                      key={quiz.id}
                      className="flex items-center gap-2 rounded-lg border border-border/70 bg-secondary/40 px-3 py-1.5 text-sm transition-colors hover:border-primary/50"
                    >
                      <Link
                        to={quiz.completedAt ? "/review/$quizId" : "/quiz/$quizId"}
                        params={{ quizId: quiz.id }}
                        className="flex min-w-0 flex-1 items-center justify-between gap-2"
                      >
                        <span className="truncate">
                          {quiz.title} · {quiz.questions.length} Qs
                        </span>
                        <span className="font-mono text-xs text-primary">
                          {quiz.completedAt ? `${quiz.scorePercent}%` : "Resume"}
                        </span>
                      </Link>
                      <ExportMenu quiz={quiz} />
                    </div>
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
