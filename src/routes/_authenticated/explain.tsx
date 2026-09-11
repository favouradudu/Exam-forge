import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import {
  Baby,
  Brain,
  Gauge,
  ImagePlus,
  Lightbulb,
  Loader2,
  Sparkles,
  Trash2,
  TriangleAlert,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { LessonPlayer } from "@/components/LessonPlayer";
import { SpeakButton } from "@/components/SpeakButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { explainSimply } from "@/lib/exam.functions";
import { removeExplainer, saveExplainer, uid, useStudyState } from "@/lib/storage";
import type { Explainer } from "@/lib/types";

const MAX_IMAGES = 10;

export const Route = createFileRoute("/_authenticated/explain")({
  head: () => ({
    meta: [
      { title: "Explain It Like I'm 10 — ExamForge" },
      {
        name: "description",
        content:
          "Drop a photo of anything confusing from class or paste it as text and get a fun, simple breakdown, calculation shortcuts and a narrated mini-lesson.",
      },
      { property: "og:title", content: "Explain It Like I'm 10 — ExamForge" },
      {
        property: "og:description",
        content:
          "Turn anything you did not understand in class into a playful, real-world explanation with shortcuts and a narrated lesson.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ExplainPage,
});

interface Queued {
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

function ExplainPage() {
  const { state, update } = useStudyState();
  const explain = useServerFn(explainSimply);

  const [topic, setTopic] = useState("");
  const [text, setText] = useState("");
  const [images, setImages] = useState<Queued[]>([]);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState<Explainer | null>(null);

  const addImages = async (list: FileList | File[]) => {
    const picked = Array.from(list).filter((f) => f.type.startsWith("image/"));
    const room = MAX_IMAGES - images.length;
    if (room <= 0) return toast.error(`That is the maximum of ${MAX_IMAGES} pictures.`);
    const loaded = await Promise.all(
      picked.slice(0, room).map(async (f) => ({
        id: uid(),
        name: f.name,
        dataUrl: await readAsDataUrl(f),
      })),
    );
    setImages((prev) => [...prev, ...loaded].slice(0, MAX_IMAGES));
  };

  const run = async () => {
    if (!text.trim() && images.length === 0)
      return toast.error("Drop a picture of it or paste what confused you.");
    setBusy(true);
    try {
      const result = await explain({
        data: {
          topic: topic.trim() || undefined,
          text: text.trim() || undefined,
          images: images.map((i) => ({ name: i.name, dataUrl: i.dataUrl })),
        },
      });
      const item: Explainer = {
        id: uid(),
        createdAt: Date.now(),
        topic: topic.trim() || result.title || "Class confusion",
        sourceName: images.length ? `${images.length} picture(s)` : "Pasted text",
        title: result.title ?? "Made simple",
        hook: result.hook ?? "",
        eli10: result.eli10 ?? "",
        realWorld: result.realWorld ?? [],
        steps: result.steps ?? [],
        shortcuts: result.shortcuts ?? [],
        pitfalls: result.pitfalls ?? [],
        memoryHook: result.memoryHook ?? "",
        funFact: result.funFact ?? "",
        checks: result.checks ?? [],
        lesson: result.lesson ?? [],
      };
      update((prev) => saveExplainer(prev, item));
      setActive(item);
      setImages([]);
      setText("");
      toast.success("Broken down and ready — press play for the lesson.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not break that down");
    } finally {
      setBusy(false);
    }
  };

  const saved = state.explainers ?? [];
  const shown = active ?? saved[0] ?? null;

  return (
    <AppShell>
      <h1 className="text-3xl font-bold">Explain It Like I&apos;m 10</h1>
      <p className="mt-2 text-muted-foreground">
        Snap or paste anything that lost you in class. You get it back as a fun, everyday
        explanation — with calculation shortcuts and a narrated mini-lesson you can just listen to.
      </p>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <div className="neon-panel space-y-5 p-6">
          <div className="space-y-2">
            <Label htmlFor="topic">What is it about? (optional)</Label>
            <Input
              id="topic"
              placeholder="e.g. Titration calculations"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="confusion">Paste the confusing bit</Label>
            <Textarea
              id="confusion"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste the formula, question, definition or paragraph you didn't get…"
              className="min-h-[160px] resize-none text-sm"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="shots">
              Or drop pictures{" "}
              <span className="font-mono text-xs text-primary">
                {images.length}/{MAX_IMAGES}
              </span>
            </Label>
            <label
              htmlFor="shots"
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
                dragging ? "border-accent bg-accent/10" : "border-accent/40 bg-accent/5 hover:bg-accent/10"
              }`}
            >
              <ImagePlus className="size-6 text-accent" />
              <span className="text-sm">Board photo, textbook page, past question…</span>
              <span className="text-xs text-muted-foreground">JPG, PNG or WEBP</span>
            </label>
            <input
              id="shots"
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
              <div className="grid grid-cols-4 gap-2 pt-1 sm:grid-cols-5">
                {images.map((img, i) => (
                  <div
                    key={img.id}
                    className="group relative overflow-hidden rounded-lg border border-border bg-secondary/40"
                  >
                    <img
                      src={img.dataUrl}
                      alt={`Confusing material ${i + 1}: ${img.name}`}
                      className="aspect-square w-full object-cover"
                    />
                    <button
                      type="button"
                      aria-label={`Remove ${img.name}`}
                      onClick={() => setImages((p) => p.filter((x) => x.id !== img.id))}
                      className="absolute right-1 top-1 rounded bg-background/80 p-0.5 text-destructive opacity-0 transition-opacity group-hover:opacity-100"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <Button size="lg" className="gap-2" disabled={busy} onClick={run}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
            {busy ? "Breaking it down…" : "Make it make sense"}
          </Button>
        </div>

        <div className="neon-panel p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
            <Brain className="size-4 text-primary" /> Saved breakdowns
          </h2>
          {saved.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Nothing yet — your first breakdown will live here forever, no regenerating.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {saved.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center gap-2 rounded-lg border border-border bg-secondary/30 px-3 py-2"
                >
                  <button
                    type="button"
                    className="flex-1 text-left"
                    onClick={() => setActive(item)}
                  >
                    <p className="text-sm font-medium">{item.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.topic} · {item.sourceName}
                    </p>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${item.title}`}
                    onClick={() => {
                      update((prev) => removeExplainer(prev, item.id));
                      setActive((cur) => (cur?.id === item.id ? null : cur));
                    }}
                    className="text-muted-foreground transition-colors hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {shown && (
        <section className="mt-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold">{shown.title}</h2>
              {shown.hook && <p className="text-sm text-accent">{shown.hook}</p>}
            </div>
            <SpeakButton text={`${shown.title}. ${shown.eli10}`} label="Read the simple version" />
          </div>

          {shown.lesson.length > 0 && <LessonPlayer title={shown.title} scenes={shown.lesson} topic={shown.topic || shown.title} />}

          <div className="neon-panel p-6">
            <h3 className="flex items-center gap-2 font-semibold">
              <Baby className="size-4 text-primary" /> In plain words
            </h3>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{shown.eli10}</p>
          </div>

          {shown.realWorld.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              {shown.realWorld.map((r, i) => (
                <div key={i} className="neon-panel p-5">
                  <p className="text-sm font-semibold text-accent">{r.scene}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{r.link}</p>
                </div>
              ))}
            </div>
          )}

          {shown.steps.length > 0 && (
            <div className="neon-panel p-6">
              <h3 className="flex items-center gap-2 font-semibold">
                <Gauge className="size-4 text-primary" /> Step by step
              </h3>
              <ol className="mt-3 space-y-3">
                {shown.steps.map((s, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/15 font-mono text-xs text-primary">
                      {i + 1}
                    </span>
                    <div>
                      <p className="text-sm font-medium">{s.title}</p>
                      <p className="text-sm text-muted-foreground">{s.detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {shown.shortcuts.length > 0 && (
            <div className="neon-panel p-6">
              <h3 className="flex items-center gap-2 font-semibold">
                <Zap className="size-4 text-accent" /> Shortcuts &amp; exam hacks
              </h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {shown.shortcuts.map((s, i) => (
                  <div key={i} className="rounded-xl border border-accent/30 bg-accent/5 p-4">
                    <p className="text-sm font-semibold">{s.trick}</p>
                    <p className="mt-1 text-xs text-muted-foreground">Use it when: {s.when}</p>
                    <p className="mt-2 font-mono text-xs">{s.example}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {shown.pitfalls.length > 0 && (
              <div className="neon-panel p-6">
                <h3 className="flex items-center gap-2 font-semibold">
                  <TriangleAlert className="size-4 text-destructive" /> Traps to dodge
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                  {shown.pitfalls.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="neon-panel space-y-3 p-6">
              {shown.memoryHook && (
                <div>
                  <h3 className="flex items-center gap-2 font-semibold">
                    <Lightbulb className="size-4 text-primary" /> Remember it with
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">{shown.memoryHook}</p>
                </div>
              )}
              {shown.funFact && (
                <p className="text-sm text-accent">Fun fact: {shown.funFact}</p>
              )}
            </div>
          </div>

          {shown.checks.length > 0 && (
            <div className="neon-panel p-6">
              <h3 className="font-semibold">Quick check — do you really get it?</h3>
              <div className="mt-3 space-y-2">
                {shown.checks.map((c, i) => (
                  <details
                    key={i}
                    className="rounded-lg border border-border bg-secondary/30 px-4 py-3"
                  >
                    <summary className="cursor-pointer text-sm font-medium">{c.q}</summary>
                    <p className="mt-2 text-sm text-muted-foreground">{c.a}</p>
                  </details>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </AppShell>
  );
}
