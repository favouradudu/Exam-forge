import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import {
  ArrowRight,
  Baby,
  Binary,
  Brain,
  CheckCircle2,
  Cpu,
  FileCheck2,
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
      { title: "ELI10 & 3-Tier Bridge — ExamForge" },
      {
        name: "description",
        content:
          "Break down tough engineering concepts into everyday intuition, hardware/math mechanisms, and exact marking-scheme keywords.",
      },
      { property: "og:title", content: "ELI10 & 3-Tier Bridge — ExamForge" },
      {
        property: "og:description",
        content:
          "Break down tough engineering concepts into everyday intuition, hardware/math mechanisms, and exact marking-scheme keywords.",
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
        engineeringMachine: result.engineeringMachine,
        markingKeywords: result.markingKeywords ?? [],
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
      toast.success("Broken down through the 3-Tier Bridge — press play for the lesson.");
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
      <div>
        <h1 className="text-3xl font-bold">ELI10 & 3-Tier Translation Bridge</h1>
        <p className="mt-2 text-muted-foreground">
          Snap or paste anything confusing from lectures. Bridge it from <strong>Everyday Intuition</strong> to the{" "}
          <strong>Engineering Machine</strong>, and lock down the <strong>Marking Scheme Keywords</strong>.
        </p>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <div className="neon-panel space-y-5 p-6">
          <div className="space-y-2">
            <Label htmlFor="topic">What course or topic is it? (optional)</Label>
            <Input
              id="topic"
              placeholder="e.g. MTH 211 Matrix Rank, CSC 213 Quicksort, IFT 211 Thread Synchronization"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="confusion">Paste the confusing lecture notes, theorem, or problem</Label>
            <Textarea
              id="confusion"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste the formula, definition, derivation step, or algorithm you didn't get in class…"
              className="min-h-[160px] resize-none text-sm"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="shots">
              Or drop board/slide pictures{" "}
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
              <span className="text-sm font-medium">Board photo, textbook page, past question snippet…</span>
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
                      onClick={() => setImages((prev) => prev.filter((x) => x.id !== img.id))}
                      className="absolute right-1 top-1 rounded bg-background/80 p-1 text-muted-foreground opacity-90 transition-opacity hover:text-foreground"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <Button onClick={run} disabled={busy} className="w-full gap-2">
            {busy ? (
              <>
                <Loader2 className="size-4 animate-spin" /> Translating across 3 Tiers…
              </>
            ) : (
              <>
                <Sparkles className="size-4" /> Run 3-Tier Breakdown
              </>
            )}
          </Button>
        </div>

        <div className="neon-panel space-y-4 p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Saved Explanations ({saved.length})</h2>
            <span className="text-xs text-muted-foreground">Stored on this device &amp; cloud</span>
          </div>

          {saved.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">
              No topics broken down yet. Paste confusing lecture notes on the left.
            </p>
          ) : (
            <ul className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
              {saved.map((item) => (
                <li
                  key={item.id}
                  className={`flex items-center justify-between gap-3 rounded-lg border p-3 transition-colors ${
                    shown?.id === item.id
                      ? "border-primary bg-primary/10"
                      : "border-border bg-secondary/30 hover:border-primary/50"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActive(item)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-sm font-medium">{item.title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {item.topic} • {item.sourceName}
                    </p>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${item.title}`}
                    onClick={() => {
                      update((prev) => removeExplainer(prev, item.id));
                      if (shown?.id === item.id) setActive(null);
                      toast.success("Explainer deleted");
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
        <section className="mt-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-primary/20 px-2.5 py-0.5 text-xs font-semibold text-primary uppercase tracking-wider">
                  3-Tier Bridge Ready
                </span>
                <span className="text-xs text-muted-foreground">{shown.topic}</span>
              </div>
              <h2 className="mt-1 font-display text-2xl font-bold">{shown.title}</h2>
              {shown.hook && <p className="text-sm text-accent">{shown.hook}</p>}
            </div>
            <SpeakButton text={`${shown.title}. ${shown.eli10}`} label="Read Intuition Aloud" />
          </div>

          {shown.lesson.length > 0 && (
            <LessonPlayer title={shown.title} scenes={shown.lesson} topic={shown.topic || shown.title} />
          )}

          {/* TIER 1: THE INTUITION (ELI10) */}
          <div className="rounded-2xl border border-primary/40 bg-primary/5 p-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-primary/20 pb-3">
              <h3 className="flex items-center gap-2 text-base font-bold text-primary">
                <Baby className="size-5" /> Tier 1: The Intuition (Everyday Reality)
              </h3>
              <span className="text-xs font-mono text-primary/80">Step 1 • Feel It First</span>
            </div>

            <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed">{shown.eli10}</p>

            {shown.realWorld.length > 0 && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {shown.realWorld.map((r, i) => (
                  <div key={i} className="rounded-xl border border-primary/20 bg-background/50 p-4">
                    <p className="text-xs font-semibold text-primary">{r.scene}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{r.link}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* TIER 2: THE ENGINEERING MACHINE (UNDER THE HOOD) */}
          {shown.engineeringMachine ? (
            <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/5 p-6 shadow-sm">
              <div className="flex items-center justify-between border-b border-emerald-500/20 pb-3">
                <h3 className="flex items-center gap-2 text-base font-bold text-emerald-400">
                  <Cpu className="size-5" /> Tier 2: The Engineering Machine (Under the Hood)
                </h3>
                <span className="text-xs font-mono text-emerald-400/80">Step 2 • Technical Reality</span>
              </div>

              <div className="mt-4 space-y-3">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                    System Architecture
                  </span>
                  <p className="mt-0.5 text-sm font-medium">{shown.engineeringMachine.system}</p>
                </div>

                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                    How Bits / Memory / Math Actually Operate
                  </span>
                  <p className="mt-0.5 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                    {shown.engineeringMachine.howItWorks}
                  </p>
                </div>

                {/* CS & MATH STATE TRACE BOX (EXECUTION TABLE) */}
                {shown.engineeringMachine.stateTrace && shown.engineeringMachine.stateTrace.length > 0 ? (
                  <div className="mt-4 rounded-xl border border-cyan-500/30 bg-cyan-950/20 p-4">
                    <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2.5">
                      <div className="flex items-center gap-2">
                        <Binary className="size-4 text-cyan-400" />
                        <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                          State Trace Box (Variable / Memory / Matrix Execution Table)
                        </span>
                      </div>
                      <span className="rounded bg-cyan-500/20 px-2 py-0.5 text-[10px] font-mono text-cyan-300">
                        CSC 213 • MTH 211 • IFT 211
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Discrete trace of variables, memory addresses, or matrix states at each execution step:
                    </p>

                    {/* Desktop Matrix View */}
                    <div className="mt-3 hidden overflow-x-auto md:block">
                      <table className="w-full border-collapse font-mono text-xs">
                        <thead>
                          <tr className="border-b border-cyan-500/20 text-left text-[11px] uppercase tracking-wider text-cyan-400/90">
                            <th className="py-2 pr-3 font-semibold">Step</th>
                            <th className="py-2 px-3 font-semibold">Initial State / Variables</th>
                            <th className="py-2 px-3 font-semibold">→ Operation / Instruction →</th>
                            <th className="py-2 pl-3 font-semibold">Final State / Result</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-cyan-500/10">
                          {shown.engineeringMachine.stateTrace.map((row, idx) => (
                            <tr key={idx} className="hover:bg-cyan-500/5">
                              <td className="py-2.5 pr-3 align-top font-bold text-cyan-400">
                                #{row.step ?? idx + 1}
                              </td>
                              <td className="py-2.5 px-3 align-top bg-background/40 rounded-l">
                                <span className="block text-[10px] uppercase font-semibold text-muted-foreground">
                                  Before
                                </span>
                                <span className="text-emerald-300">{row.initialState}</span>
                              </td>
                              <td className="py-2.5 px-3 align-top text-amber-300 font-semibold bg-background/20">
                                <span className="block text-[10px] uppercase font-semibold text-muted-foreground">
                                  Operation
                                </span>
                                {row.operation}
                                {row.note && (
                                  <span className="block mt-1 font-sans text-[11px] text-muted-foreground font-normal italic">
                                    ↳ {row.note}
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 pl-3 align-top text-cyan-300 bg-background/40 rounded-r">
                                <span className="block text-[10px] uppercase font-semibold text-muted-foreground">
                                  After
                                </span>
                                {row.finalState}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile Transition Cards */}
                    <div className="mt-3 space-y-3 md:hidden">
                      {shown.engineeringMachine.stateTrace.map((row, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border border-cyan-500/20 bg-background/70 p-3 font-mono text-xs"
                        >
                          <div className="flex items-center justify-between border-b border-border/40 pb-1.5">
                            <span className="font-bold text-cyan-400">Step #{row.step ?? idx + 1}</span>
                            {row.note && (
                              <span className="font-sans text-[10px] text-muted-foreground italic truncate max-w-[200px]">
                                {row.note}
                              </span>
                            )}
                          </div>
                          <div className="mt-2 space-y-2">
                            <div>
                              <span className="text-[10px] font-semibold uppercase text-muted-foreground">
                                Initial State:
                              </span>
                              <p className="mt-0.5 text-emerald-300 bg-background/60 p-1.5 rounded border border-border/30">
                                {row.initialState}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 text-amber-300 font-semibold">
                              <ArrowRight className="size-3.5 shrink-0" />
                              <span className="bg-amber-500/10 px-2 py-0.5 rounded text-[11px] border border-amber-500/20">
                                {row.operation}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] font-semibold uppercase text-muted-foreground">
                                Final State:
                              </span>
                              <p className="mt-0.5 text-cyan-300 bg-background/60 p-1.5 rounded border border-border/30">
                                {row.finalState}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : shown.engineeringMachine.trace && shown.engineeringMachine.trace.length > 0 ? (
                  <div className="mt-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                      Execution State Trace (Input → Transition → Output)
                    </span>
                    <ol className="mt-2 space-y-2">
                      {shown.engineeringMachine.trace.map((step, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-3 rounded-lg border border-emerald-500/20 bg-background/60 p-3 font-mono text-xs"
                        >
                          <span className="grid size-5 shrink-0 place-items-center rounded bg-emerald-500/20 font-bold text-emerald-400">
                            {idx + 1}
                          </span>
                          <span className="text-foreground/90">{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* TIER 3: MARKING SCHEME RED PEN (EXAM MARKS) */}
          {shown.markingKeywords && shown.markingKeywords.length > 0 ? (
            <div className="rounded-2xl border border-amber-500/40 bg-amber-500/5 p-6 shadow-sm">
              <div className="flex items-center justify-between border-b border-amber-500/20 pb-3">
                <h3 className="flex items-center gap-2 text-base font-bold text-amber-400">
                  <FileCheck2 className="size-5" /> Tier 3: Marking Scheme Red Pen (Must-Write Keywords)
                </h3>
                <span className="text-xs font-mono text-amber-400/80">Step 3 • Red Pen Pass</span>
              </div>

              <p className="mt-3 text-xs text-muted-foreground">
                University markers scan your script booklet in 60 seconds. These are the exact phrases and definitions
                that secure full marks on this topic:
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {shown.markingKeywords.map((kw, i) => (
                  <div
                    key={i}
                    className="flex flex-col justify-between rounded-xl border border-amber-500/25 bg-background/60 p-4"
                  >
                    <div>
                      <div className="flex items-center gap-1.5 font-semibold text-amber-400">
                        <CheckCircle2 className="size-4 shrink-0" />
                        <span className="text-sm">{kw.keyword}</span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-foreground/90">
                        &ldquo;{kw.definition}&rdquo;
                      </p>
                    </div>
                    <div className="mt-3 rounded border border-amber-500/20 bg-amber-500/10 p-2 text-[11px] text-amber-300">
                      <strong>Marker Expectation:</strong> {kw.markingRationale}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {/* METHOD STEPS & CALCULATION SHORTCUTS */}
          {shown.steps.length > 0 && (
            <div className="neon-panel p-6">
              <h3 className="flex items-center gap-2 font-semibold">
                <Gauge className="size-4 text-primary" /> Step-by-Step Procedure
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
                <Zap className="size-4 text-accent" /> Calculation Shortcuts &amp; Exam Hacks
              </h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {shown.shortcuts.map((s, i) => (
                  <div key={i} className="rounded-xl border border-accent/30 bg-accent/5 p-4">
                    <p className="text-sm font-semibold text-accent">{s.trick}</p>
                    <p className="mt-1 text-xs text-muted-foreground">When to use: {s.when}</p>
                    <p className="mt-2 font-mono text-xs text-foreground/90">{s.example}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

        {/* TRAPS, MNEMONICS & ACTIVE FEYNMAN CHECKS */}
          <div className="grid gap-4 sm:grid-cols-2">
            {shown.pitfalls.length > 0 && (
              <div className="neon-panel p-6">
                <h3 className="flex items-center gap-2 font-semibold">
                  <TriangleAlert className="size-4 text-destructive" /> Lecturer Traps to Dodge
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
                    <Lightbulb className="size-4 text-primary" /> Memory Mnemonic
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">{shown.memoryHook}</p>
                </div>
              )}
              {shown.funFact && (
                <p className="text-sm text-accent">Real-world trivia: {shown.funFact}</p>
              )}
            </div>
          </div>

          {shown.checks.length > 0 && (
            <div className="neon-panel p-6">
              <h3 className="flex items-center gap-2 font-semibold">
                <Brain className="size-4 text-primary" /> Active Recall Check (Test Yourself Before Clicking)
              </h3>
              <div className="mt-3 space-y-2">
                {shown.checks.map((c, i) => (
                  <details
                    key={i}
                    className="group rounded-lg border border-border bg-secondary/30 px-4 py-3"
                  >
                    <summary className="cursor-pointer text-sm font-medium list-none flex items-center justify-between">
                      <span>{c.q}</span>
                      <span className="text-xs text-muted-foreground group-open:hidden">Tap to reveal</span>
                    </summary>
                    <p className="mt-2 border-t border-border/50 pt-2 text-sm text-muted-foreground">
                      {c.a}
                    </p>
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
