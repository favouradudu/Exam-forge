import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useState } from "react";
import { FileText, ImagePlus, Loader2, Sparkles, Upload as UploadIcon, X } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ingestMaterial } from "@/lib/exam.functions";
import { addChapter, uid, upsertCourse, useStudyState } from "@/lib/storage";

const MAX_IMAGES = 30;

export const Route = createFileRoute("/_authenticated/upload")({
  head: () => ({
    meta: [
      { title: "Ingest Chapters & Notes — ExamForge" },
      {
        name: "description",
        content:
          "Upload PDF chapters, drop up to 30 photographed pages or paste lecture notes and let ExamForge parse them word-for-word.",
      },
      { property: "og:title", content: "Ingest Chapters & Notes — ExamForge" },
      {
        property: "og:description",
        content: "Parse PDFs, page photos and pasted notes into exam-ready concepts and definitions.",
      },
    ],
  }),
  component: UploadPage,
});

interface QueuedImage {
  id: string;
  name: string;
  dataUrl: string;
}

function readAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.readAsDataURL(file);
  });
}

function UploadPage() {
  const navigate = useNavigate();
  const { state, update } = useStudyState();
  const ingest = useServerFn(ingestMaterial);

  const [courseName, setCourseName] = useState("");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [images, setImages] = useState<QueuedImage[]>([]);
  const [dragging, setDragging] = useState(false);
  const [isFinal, setIsFinal] = useState(false);
  const [busy, setBusy] = useState(false);

  const addImages = useCallback(async (list: FileList | File[]) => {
    const picked = Array.from(list).filter((f) => f.type.startsWith("image/"));
    if (!picked.length) return;
    setImages((prev) => {
      if (prev.length >= MAX_IMAGES) {
        toast.error(`Queue is full — ${MAX_IMAGES} images maximum.`);
        return prev;
      }
      return prev;
    });
    const room = MAX_IMAGES - images.length;
    if (room <= 0) return;
    const accepted = picked.slice(0, room);
    if (picked.length > room) toast.warning(`Only ${room} more image(s) fit in the queue.`);
    const loaded = await Promise.all(
      accepted.map(async (f) => ({
        id: uid(),
        name: f.name,
        dataUrl: await readAsDataUrl(f),
      })),
    );
    setImages((prev) => [...prev, ...loaded].slice(0, MAX_IMAGES));
  }, [images.length]);

  const submit = async () => {
    if (!courseName.trim()) return toast.error("Give this material a course name.");
    if (!text.trim() && !file && images.length === 0)
      return toast.error("Upload a document, drop page images or paste your notes.");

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
          images: images.map((img) => ({ name: img.name, dataUrl: img.dataUrl })),
        },
      });

      update((prev) => {
        const [withCourse, course] = upsertCourse(prev, courseName);
        return addChapter(withCourse, {
          id: uid(),
          courseId: course.id,
          title: result.title || file?.name || "Untitled chapter",
          sourceName: file?.name ?? (images.length ? `${images.length} page images` : "Pasted notes"),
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
        Every page is read word-for-word and sentence-by-sentence — nothing is skipped.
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
              className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-primary/40 bg-primary/5 px-4 py-8 text-center transition-colors hover:bg-primary/10"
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

          <div className="space-y-2">
            <Label htmlFor="images">
              Page images{" "}
              <span className="font-mono text-xs text-primary">
                {images.length}/{MAX_IMAGES}
              </span>
            </Label>
            <label
              htmlFor="images"
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                void addImages(e.dataTransfer.files);
              }}
              className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center transition-colors ${
                dragging
                  ? "border-accent bg-accent/10"
                  : "border-accent/40 bg-accent/5 hover:bg-accent/10"
              }`}
            >
              <ImagePlus className="size-6 text-accent" />
              <span className="text-sm">Drop up to {MAX_IMAGES} page photos at once</span>
              <span className="text-xs text-muted-foreground">JPG, PNG, WEBP · snapped pages</span>
            </label>
            <input
              id="images"
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(e) => {
                if (e.target.files) void addImages(e.target.files);
                e.target.value = "";
              }}
            />

            {images.length > 0 && (
              <div className="grid grid-cols-4 gap-2 pt-1 sm:grid-cols-6">
                {images.map((img, i) => (
                  <div
                    key={img.id}
                    className="group relative overflow-hidden rounded-lg border border-border bg-secondary/40"
                  >
                    <img
                      src={img.dataUrl}
                      alt={`Queued page ${i + 1}: ${img.name}`}
                      className="aspect-[3/4] w-full object-cover"
                    />
                    <span className="absolute left-1 top-1 rounded bg-background/80 px-1 font-mono text-[10px]">
                      {i + 1}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${img.name}`}
                      onClick={() => setImages((prev) => prev.filter((p) => p.id !== img.id))}
                      className="absolute right-1 top-1 rounded bg-background/80 p-0.5 text-destructive opacity-0 transition-opacity group-hover:opacity-100"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {images.length > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setImages([])}>
                Clear queue
              </Button>
            )}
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
        {busy ? "Parsing every page…" : "Parse into concepts"}
      </Button>
    </AppShell>
  );
}
