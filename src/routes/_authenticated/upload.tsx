import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { FileText, Loader2, Sparkles, Upload as UploadIcon } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ingestMaterial } from "@/lib/exam.functions";
import { addChapter, uid, upsertCourse, useStudyState } from "@/lib/storage";

export const Route = createFileRoute("/_authenticated/upload")({
  head: () => ({
    meta: [
      { title: "Ingest Chapters & Notes — ExamForge" },
      {
        name: "description",
        content:
          "Upload PDF chapters or paste lecture notes and let ExamForge parse them into core concepts, definitions and exam themes.",
      },
      { property: "og:title", content: "Ingest Chapters & Notes — ExamForge" },
      {
        property: "og:description",
        content: "Parse PDF chapters and pasted notes into exam-ready concepts and definitions.",
      },
    ],
  }),
  component: UploadPage,
});

function UploadPage() {
  const navigate = useNavigate();
  const { state, update } = useStudyState();
  const ingest = useServerFn(ingestMaterial);

  const [courseName, setCourseName] = useState("");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [isFinal, setIsFinal] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!courseName.trim()) return toast.error("Give this material a course name.");
    if (!text.trim() && !file) return toast.error("Upload a document or paste your notes.");

    setBusy(true);
    try {
      let fileData: string | undefined;
      if (file) {
        const buf = new Uint8Array(await file.arrayBuffer());
        let binary = "";
        for (let i = 0; i < buf.length; i += 8192) {
          binary += String.fromCharCode(...buf.subarray(i, i + 8192));
        }
        fileData = btoa(binary);
      }

      const result = await ingest({
        data: {
          courseName: courseName.trim(),
          text: text.trim() || undefined,
          fileName: file?.name,
          fileType: file?.type,
          fileData,
        },
      });

      update((prev) => {
        const [withCourse, course] = upsertCourse(prev, courseName);
        return addChapter(withCourse, {
          id: uid(),
          courseId: course.id,
          title: result.title || file?.name || "Untitled chapter",
          sourceName: file?.name ?? "Pasted notes",
          createdAt: Date.now(),
          isFinal,
          concepts: result.concepts ?? [],
          definitions: result.definitions ?? [],
          examThemes: result.examThemes ?? [],
          summary: result.summary ?? "",
          rawText: result.extractedText || text,
        });
      });

      toast.success(
        isFinal ? "Final chapter added — course archived." : "Chapter parsed and stored.",
      );
      navigate({ to: "/courses" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Ingestion failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <h1 className="text-3xl font-bold">Smart Material Ingestion</h1>
      <p className="mt-2 text-muted-foreground">
        Best accuracy comes from batches of 20–50 pages at a time.
      </p>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="neon-panel space-y-5 p-6">
          <div className="space-y-2">
            <Label htmlFor="course">Course name</Label>
            <Input
              id="course"
              list="course-suggestions"
              placeholder="e.g. BCH 201 — Enzymology"
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
            />
            <datalist id="course-suggestions">
              {state.courses.map((c) => (
                <option key={c.id} value={c.name} />
              ))}
            </datalist>
          </div>

          <div className="space-y-2">
            <Label htmlFor="file">Chapter document (PDF or text)</Label>
            <label
              htmlFor="file"
              className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-primary/40 bg-primary/5 px-4 py-10 text-center transition-colors hover:bg-primary/10"
            >
              {file ? (
                <>
                  <FileText className="size-6 text-primary" />
                  <span className="text-sm">{file.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {(file.size / 1024 / 1024).toFixed(2)} MB · click to replace
                  </span>
                </>
              ) : (
                <>
                  <UploadIcon className="size-6 text-primary" />
                  <span className="text-sm">Drop or select a chapter file</span>
                  <span className="text-xs text-muted-foreground">PDF, TXT or Markdown</span>
                </>
              )}
            </label>
            <input
              id="file"
              type="file"
              accept=".pdf,.txt,.md,application/pdf,text/plain"
              className="sr-only"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border bg-secondary/40 px-4 py-3">
            <div>
              <p className="text-sm font-medium">Final / last chapter</p>
              <p className="text-xs text-muted-foreground">
                Locks the course into a permanent archive.
              </p>
            </div>
            <Switch checked={isFinal} onCheckedChange={setIsFinal} />
          </div>
        </div>

        <div className="neon-panel flex flex-col p-6">
          <Label htmlFor="notes">Paste lecture notes</Label>
          <Textarea
            id="notes"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste raw lecture notes, transcripts or chapter text here…"
            className="mt-2 min-h-[320px] flex-1 resize-none font-mono text-sm"
          />
          <p className="mt-2 text-xs text-muted-foreground">
            {text.trim() ? `${text.trim().split(/\s+/).length} words ready` : "No text yet"}
          </p>
        </div>
      </div>

      <Button size="lg" className="mt-6 gap-2" disabled={busy} onClick={submit}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
        {busy ? "Parsing material…" : "Parse into concepts"}
      </Button>
    </AppShell>
  );
}
