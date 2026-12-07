import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, useRef } from "react";
import {
  Archive,
  Camera,
  Download,
  Flame,
  FileStack,
  FileText,
  ImagePlus,
  Layers,
  Loader2,
  Pencil,
  PenLine,
  Printer,
  Radar,
  Sparkles,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { SpeakButton } from "@/components/SpeakButton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { generateQuestions, ingestMaterial } from "@/lib/exam.functions";
import { compressImageToDataUrl } from "@/lib/image";
import {
  bankSignature,
  deleteChapter,
  findBank,
  saveBank,
  saveQuiz,
  uid,
  updateChapterContent,
  useStudyState,
} from "@/lib/storage";
import { downloadText, printQuizAsPdf, quizToAnki, quizToMarkdown, slug } from "@/lib/export";
import type { CBTQuestion, Chapter, Mode, Question, Quiz, TheoryQuestion } from "@/lib/types";

const MAX_IMAGES = 10;
type PracticeLaunch = "paper" | "cbt-blitz" | "written-blitz";

interface QueuedImage {
  id: string;
  name: string;
  dataUrl: string;
}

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
  const ingest = useServerFn(ingestMaterial);

  const [busy, setBusy] = useState<string | null>(null);
  const [variants, setVariants] = useState(false);

  // Chapter editing & image queue state
  const [editingChapter, setEditingChapter] = useState<Chapter | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editText, setEditText] = useState("");
  const [appendText, setAppendText] = useState("");
  const [images, setImages] = useState<QueuedImage[]>([]);
  const [extracting, setExtracting] = useState(false);
  const [activeTab, setActiveTab] = useState<"append" | "full">("append");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const openEditor = (chapter: Chapter) => {
    setEditingChapter(chapter);
    setEditTitle(chapter.title);
    setEditText(chapter.rawText || "");
    setAppendText("");
    setImages([]);
    setExtracting(false);
    setActiveTab("append");
  };

  const closeEditor = () => {
    setEditingChapter(null);
    setImages([]);
    setExtracting(false);
  };

  const addImages = async (list: FileList | File[]) => {
    const picked = Array.from(list).filter((f) => f.type.startsWith("image/"));
    const room = MAX_IMAGES - images.length;
    if (room <= 0) {
      toast.error(`Maximum of ${MAX_IMAGES} pictures allowed.`);
      return;
    }
    const accepted = picked.slice(0, room);
    if (picked.length > room) {
      toast.warning(`Only ${room} more image(s) fit in the queue.`);
    }

    const loaded = await Promise.all(
      accepted.map(async (f) => ({
        id: uid(),
        name: f.name,
        dataUrl: await compressImageToDataUrl(f),
      }))
    );

    setImages((prev) => [...prev, ...loaded].slice(0, MAX_IMAGES));
  };

  const removeImage = (id: string) => {
    setImages((prev) => prev.filter((img) => img.id !== id));
  };

  const handleExtractFromImages = async () => {
    if (!editingChapter || images.length === 0) return;
    const course = state.courses.find((c) => c.id === editingChapter.courseId);
    if (!course) return;

    setExtracting(true);
    try {
      const res = await ingest({
        data: {
          courseName: course.name,
          images: images.map((img) => ({ name: img.name, dataUrl: img.dataUrl })),
          text: appendText.trim() || undefined,
        },
      });

      if (res?.extractedText) {
        setAppendText((prev) => (prev ? `${prev}\n\n${res.extractedText}` : res.extractedText));
        setImages([]);
        toast.success("Photos transcribed successfully into the notes field!");
      } else {
        toast.error("Could not extract readable text from photos.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Image transcription failed");
    } finally {
      setExtracting(false);
    }
  };

  const saveEditedChapter = async (launchMode?: Mode) => {
    if (!editingChapter) return;
    const course = state.courses.find((c) => c.id === editingChapter.courseId);
    if (!course) return;

    let textToAppend = appendText.trim();

    // If images are still queued without having tapped "Extract", transcribe them automatically
    if (images.length > 0) {
      setExtracting(true);
      try {
        const res = await ingest({
          data: {
            courseName: course.name,
            images: images.map((img) => ({ name: img.name, dataUrl: img.dataUrl })),
            text: textToAppend || undefined,
          },
        });
        if (res?.extractedText) {
          textToAppend = textToAppend
            ? `${textToAppend}\n\n${res.extractedText}`
            : res.extractedText;
        }
      } catch (e) {
        toast.error("Warning: Photo transcription had an issue, saving manual notes.");
      } finally {
        setExtracting(false);
      }
    }

    const finalRawText =
      activeTab === "append" && textToAppend
        ? `${editText.trim()}\n\n---\n### Additional Lecture Notes (${new Date().toLocaleDateString()})\n${textToAppend}`
        : editText;

    update((prev) =>
      updateChapterContent(prev, editingChapter.id, {
        title: editTitle,
        rawText: finalRawText,
      })
    );

    toast.success("Chapter updated & question cache refreshed");
    const courseId = editingChapter.courseId;
    closeEditor();

    if (launchMode) {
      start(courseId, launchMode);
    }
  };

  const handleDeleteChapter = (chapterId: string) => {
    if (confirm("Delete this chapter from the course? This cannot be undone.")) {
      update((prev) => deleteChapter(prev, chapterId));
      toast.success("Chapter removed");
      closeEditor();
    }
  };

  const launch = (quiz: Quiz, launchKind: PracticeLaunch = "paper") => {
    update((prev) => saveQuiz(prev, quiz));
    if (launchKind === "written-blitz") {
      navigate({ to: "/written-blitz/$quizId", params: { quizId: quiz.id } });
    } else if (launchKind === "cbt-blitz") {
      navigate({ to: "/blitz/$quizId", params: { quizId: quiz.id } });
    } else {
      navigate({ to: "/quiz/$quizId", params: { quizId: quiz.id } });
    }
  };

  const start = async (
    courseId: string,
    mode: Mode,
    launchKind: PracticeLaunch = "paper",
  ) => {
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
      title: `${course.name} · ${mode === "cbt" ? "CBT Paper" : "Written Paper"}`,
      createdAt: Date.now(),
      mode,
      questions,
    });

    if (cached && cached.questions.length > 0) {
      launch(makeQuiz(cached.questions), launchKind);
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

      const questions: Question[] = (result.questions ?? []).map((q) =>
        q.kind === "cbt"
          ? ({
              id: uid(),
              type: "cbt",
              topic: q.topic,
              question: q.question,
              options: q.options,
              correctIndex: q.correctIndex,
              explanation: q.explanation,
              priority: q.priority,
            } satisfies CBTQuestion)
          : ({
              id: uid(),
              type: "theory",
              topic: q.topic,
              question: q.question,
              marks: q.marks || 10,
              modelAnswer: q.modelAnswer,
              keyPoints: q.keyPoints,
              parts: q.parts,
              rubric: q.rubric,
              priority: q.priority,
              mustIncludeTerms: q.mustIncludeTerms,
              answerStructure: q.answerStructure,
            } satisfies TheoryQuestion)
      );

      if (!questions.length) throw new Error("No questions were generated. Try again.");

      const quiz = makeQuiz(questions);
      update((prev) => {
        const [withBank] = saveBank(prev, { courseId, mode, signature, questions });
        return saveQuiz(withBank, quiz);
      });
      if (launchKind === "written-blitz") {
        navigate({ to: "/written-blitz/$quizId", params: { quizId: quiz.id } });
      } else if (launchKind === "cbt-blitz") {
        navigate({ to: "/blitz/$quizId", params: { quizId: quiz.id } });
      } else {
        navigate({ to: "/quiz/$quizId", params: { quizId: quiz.id } });
      }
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

      <div className="mt-8 space-y-8">
        {state.courses.map((course) => {
          const chapters = state.chapters.filter((c) => c.courseId === course.id);
          const quizzes = state.quizzes.filter((q) => q.courseId === course.id);

          return (
            <section key={course.id} className="neon-panel p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-bold">{course.name}</h2>
                    {course.archived && (
                      <Badge variant="outline" className="gap-1 border-primary/40 text-primary">
                        <Archive className="size-3" /> Archived
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {chapters.length} chapter{chapters.length === 1 ? "" : "s"} · {quizzes.length}{" "}
                    paper{quizzes.length === 1 ? "" : "s"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    className="gap-2"
                    disabled={busy !== null || !chapters.length}
                    onClick={() => start(course.id, "cbt")}
                  >
                    {busy === `${course.id}-cbt` ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Flame className="size-4" />
                    )}
                    CBT mode
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-2 border-primary/40 text-primary hover:bg-primary/10"
                    disabled={busy !== null || !chapters.length}
                    onClick={() => start(course.id, "cbt", "cbt-blitz")}
                  >
                    <Zap className="size-4" /> 30s Blitz
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-2 border-accent/40 text-accent hover:bg-accent/10"
                    disabled={busy !== null || !chapters.length}
                    onClick={() => start(course.id, "theory", "written-blitz")}
                  >
                    <PenLine className="size-4" /> Written Blitz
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
                  <div key={chapter.id} className="relative rounded-xl border border-border bg-secondary/30 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium">{chapter.title}</p>
                      <div className="flex items-center gap-1.5">
                        {chapter.isFinal && (
                          <Badge className="bg-primary/20 text-primary">Final</Badge>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-primary"
                          onClick={() => openEditor(chapter)}
                        >
                          <Pencil className="size-3.5" /> Edit
                        </Button>
                      </div>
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
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/40 pt-2 text-[11px] text-muted-foreground">
                      <span>
                        {chapter.rawText
                          ? `${chapter.rawText.split(/\s+/).filter(Boolean).length} words`
                          : "No raw text"}
                      </span>
                      <SpeakButton
                        label="Cram summary"
                        text={`${chapter.title}. ${chapter.summary}. Key definitions. ${chapter.definitions
                          .slice(0, 8)
                          .map((d) => `${d.term}: ${d.meaning}`)
                          .join(". ")}`}
                      />
                    </div>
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

      {/* Chapter Material Studio Modal */}
      {editingChapter && (
        <Dialog open={true} onOpenChange={(open) => !open && closeEditor()}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Pencil className="size-4 text-primary" /> Edit Chapter Material
              </DialogTitle>
              <DialogDescription>
                Add missing pages, blackboard notes, or edit the source material. Saving clears cached
                questions so new papers re-mine this updated content.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <Label htmlFor="chapter-title">Chapter Title</Label>
                <Input
                  id="chapter-title"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder="e.g. Chapter 3: Queueing Systems & Markov Chains"
                />
              </div>

              <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "append" | "full")}>
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="append">Quick Append Notes</TabsTrigger>
                  <TabsTrigger value="full">Full Material Editor</TabsTrigger>
                </TabsList>

                <TabsContent value="append" className="mt-3 space-y-2">
                  <p className="text-xs text-muted-foreground">
                    Paste new blackboard equations, extra handout paragraphs, or lecturer verbal notes.
                    They will be appended to this chapter's text with a dated divider.
                  </p>
                  <Textarea
                    rows={8}
                    className="font-mono text-xs leading-relaxed"
                    placeholder="e.g. Blackboard derivation from today's lecture:
• Proof that average waiting time W = L / λ (Little's Law).
• Lecturer emphasized: Exam Question 2 will ask for boundary conditions when arrival rate exceeds service capacity."
                    value={appendText}
                    onChange={(e) => setAppendText(e.target.value)}
                  />
                  {appendText.trim() && (
                    <p className="text-[11px] text-primary">
                      +{appendText.trim().split(/\s+/).filter(Boolean).length} words ready to append
                    </p>
                  )}
                </TabsContent>

                <TabsContent value="full" className="mt-3 space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Directly edit, format, or clean up the chapter text:</span>
                    <span>
                      {editText.split(/\s+/).filter(Boolean).length} words · {editText.length} chars
                    </span>
                  </div>
                  <Textarea
                    rows={12}
                    className="font-mono text-xs leading-relaxed"
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                  />
                </TabsContent>
              </Tabs>
            </div>

            <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between sm:gap-0">
              <Button
                variant="destructive"
                size="sm"
                onClick={() => handleDeleteChapter(editingChapter.id)}
                className="gap-1.5"
              >
                <Trash2 className="size-3.5" /> Delete Chapter
              </Button>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={closeEditor}>
                  Cancel
                </Button>
                <Button size="sm" variant="secondary" onClick={() => saveEditedChapter()}>
                  Save Changes
                </Button>
                <Button
                  size="sm"
                  className="gap-1.5"
                  onClick={() => saveEditedChapter("cbt")}
                  disabled={busy !== null}
                >
                  <Sparkles className="size-3.5" /> Save & Re-Forge CBT
                </Button>
              </div>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </AppShell>
  );
}
