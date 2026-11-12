import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowRight,
  Binary,
  BookOpen,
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
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { LessonPlayer } from "@/components/LessonPlayer";
import { FeynmanReversalCheck } from "@/components/QuestionEli10Dialog";
import { SpeakButton } from "@/components/SpeakButton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { explainSimply } from "@/lib/exam.functions";
import { removeExplainer, saveExplainer, uid, useStudyState } from "@/lib/storage";
import type { Explainer } from "@/lib/types";

const MAX_IMAGES = 10;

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

export const Route = createFileRoute("/_authenticated/explain")({
  head: () => ({
    meta: [
      { title: "ELI10 & 3-Tier Bridge — ExamForge" },
      {
        name: "description",
        content:
          "Convert tough university concepts into intuition, state trace machines, and marking scheme keywords.",
      },
      { property: "og:title", content: "ELI10 & 3-Tier Bridge — ExamForge" },
    ],
  }),
  validateSearch: (search: Record<string, unknown>): { topic?: string; id?: string } => ({
    topic: typeof search.topic === "string" ? search.topic : undefined,
    id: typeof search.id === "string" ? search.id : undefined,
  }),
  component: ExplainPage,
});

function ExplainPage() {
  const search = useSearch({ from: "/_authenticated/explain" });
  const { state, update } = useStudyState();
  const explainFn = useServerFn(explainSimply);

  const [topicInput, setTopicInput] = useState(search.topic ?? "");
  const [contextInput, setContextInput] = useState("");
  const [images, setImages] = useState<QueuedImage[]>([]);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(search.id ?? null);

  const explainers = state.explainers;
  const activeExplainer = explainers.find((e) => e.id === activeId) ?? explainers[0];

  useEffect(() => {
    if (search.id) {
      setActiveId(search.id);
    }
  }, [search.id]);

  useEffect(() => {
    if (search.topic && !search.id && !loading && explainers.length === 0) {
      handleExplain(search.topic);
    }
  }, [search.topic]);

  const addImages = async (list: FileList | File[]) => {
    const picked = Array.from(list).filter((f) => f.type.startsWith("image/"));
    const room = MAX_IMAGES - images.length;
    if (room <= 0) return toast.error(`Maximum of ${MAX_IMAGES} pictures allowed.`);
    const loaded = await Promise.all(
      picked.slice(0, room).map(async (f) => ({
        id: uid(),
        name: f.name,
        dataUrl: await readAsDataUrl(f),
      })),
    );
    setImages((prev) => [...prev, ...loaded].slice(0, MAX_IMAGES));
  };

  const handleExplain = async (overrideTopic?: string) => {
    const t = (overrideTopic ?? topicInput).trim();
    const rawText = contextInput.trim();

    if (!t && !rawText && images.length === 0) {
      toast.error("Please enter a topic, paste notes, or drop board pictures.");
      return;
    }

    setLoading(true);
    try {
      const res = await explainFn({
        data: {
          topic: t || undefined,
          text: rawText || undefined,
          images: images.map((img) => ({ name: img.name, dataUrl: img.dataUrl })),
        },
      });

      const newExplainer: Explainer = {
        id: uid(),
        createdAt: Date.now(),
        topic: t || res.title || "Lecture breakdown",
        sourceName: images.length ? `${images.length} photo(s)` : "Direct query",
        title: res.title,
        hook: res.hook,
        eli10: res.eli10,
        realWorld: res.realWorld,
        engineeringMachine: res.engineeringMachine,
        markingKeywords: res.markingKeywords,
        feynmanCheck: res.feynmanCheck,
        steps: res.steps,
        shortcuts: res.shortcuts,
        pitfalls: res.pitfalls,
        memoryHook: res.memoryHook,
        funFact: res.funFact,
        checks: res.checks,
        lesson: res.lesson,
      };

      update((prev) => saveExplainer(prev, newExplainer));
      setActiveId(newExplainer.id);
      setTopicInput("");
      setContextInput("");
      setImages([]);
      toast.success("3-Tier Bridge generated!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to explain concept.");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = (id: string) => {
    update((prev) => removeExplainer(prev, id));
    if (activeId === id) {
      const remaining = explainers.filter((e) => e.id !== id);
      setActiveId(remaining[0]?.id ?? null);
    }
    toast.info("Explainer removed.");
  };

  const shown = activeExplainer;

  return (
    <AppShell>
      {/* Top Generator Input */}
      <section className="neon-panel p-6">
        <div className="flex items-center gap-2">
          <Sparkles className="size-5 text-accent" />
          <h1 className="text-xl font-bold font-display">ELI10: 3-Tier Translation Bridge</h1>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Intuition (Tier 1) → Engineering State Trace (Tier 2) → Marking Scheme Keywords (Tier 3).
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleExplain();
          }}
          className="mt-4 space-y-3"
        >
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              placeholder="e.g., Two's Complement, B-Trees, Eigenvalues, Nyquist Theorem..."
              className="flex-1"
              disabled={loading}
            />
            <Button type="submit" disabled={loading} className="gap-2 bg-primary font-bold">
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Translating...
                </>
              ) : (
                <>
                  <Sparkles className="size-4" /> Explain Simply
                </>
              )}
            </Button>
          </div>

          <Textarea
            value={contextInput}
            onChange={(e) => setContextInput(e.target.value)}
            placeholder="(Optional) Paste your lecturer's exact confusing definition or formula here to anchor the translation..."
            className="text-xs h-16 resize-none"
            disabled={loading}
          />

          {/* Board/Slide Images Dropzone */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <Label htmlFor="shots" className="cursor-pointer text-xs text-muted-foreground">
                Or drop board/slide pictures
              </Label>
              <span className="font-mono text-xs font-semibold text-primary">
                {images.length}/{MAX_IMAGES}
              </span>
            </div>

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
              className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-5 text-center transition-colors ${
                dragging
                  ? "border-accent bg-accent/10"
                  : "border-border/60 bg-card/30 hover:border-accent/40 hover:bg-card/60"
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-medium text-foreground/80">
                <ImagePlus className="size-4 text-cyan-400" />
                <span>Snap or drop board photos, textbook pages, or slide snippets</span>
              </div>
              <span className="text-[11px] text-muted-foreground">JPG, PNG, WEBP (up to {MAX_IMAGES} pages)</span>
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
              <div className="grid grid-cols-4 gap-2 pt-1 sm:grid-cols-5 md:grid-cols-6">
                {images.map((img) => (
                  <div
                    key={img.id}
                    className="group relative overflow-hidden rounded-lg border border-border bg-secondary/40 aspect-square"
                  >
                    <img
                      src={img.dataUrl}
                      alt={img.name}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      aria-label={`Remove ${img.name}`}
                      onClick={() => setImages((prev) => prev.filter((x) => x.id !== img.id))}
                      className="absolute right-1 top-1 rounded bg-background/80 p-1 text-muted-foreground transition-opacity hover:text-destructive"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </form>
      </section>

      {/* History Tabs */}
      {explainers.length > 0 && (
        <section className="mt-6 flex gap-2 overflow-x-auto pb-2 scrollbar-none">
          {explainers.map((e) => (
            <div
              key={e.id}
              onClick={() => setActiveId(e.id)}
              className={`group flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs cursor-pointer transition-all shrink-0 ${
                activeId === e.id
                  ? "border-primary bg-primary/10 text-primary font-medium"
                  : "border-border/60 bg-card/40 text-muted-foreground hover:bg-card/80"
              }`}
            >
              <span>{e.topic}</span>
              <button
                type="button"
                onClick={(ev) => {
                  ev.stopPropagation();
                  handleDelete(e.id);
                }}
                className="opacity-0 group-hover:opacity-100 hover:text-destructive transition-opacity"
              >
                <Trash2 className="size-3" />
              </button>
            </div>
          ))}
        </section>
      )}

      {/* Main Explainer View */}
      {shown && (
        <section className="mt-6 space-y-6">
          {/* Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/40 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <Badge className="bg-primary/20 text-primary text-xs">{shown.topic}</Badge>
                {shown.sourceName && (
                  <span className="text-xs text-muted-foreground">via {shown.sourceName}</span>
                )}
              </div>
              <h2 className="mt-1 text-2xl font-bold font-display">{shown.title}</h2>
            </div>
            <div className="flex items-center gap-2">
              <SpeakButton
                label="Listen to ELI10"
                text={`${shown.hook}. ${shown.eli10}. Key takeaway: ${shown.memoryHook}`}
              />
            </div>
          </div>

          {/* Interactive Narrated Visual Slides (if present) */}
          {shown.lesson && shown.lesson.length > 0 && (
            <div className="rounded-2xl border border-primary/40 bg-card/60 p-4 shadow-lg">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                  Narrated Visual Breakdown
                </span>
                <span className="text-xs text-muted-foreground font-mono">
                  {shown.lesson.length} Interactive Slides
                </span>
              </div>
              <LessonPlayer title={shown.title} scenes={shown.lesson} topic={shown.topic} />
            </div>
          )}

          {/* TIER 1: INTUITION (PLAIN ENGLISH ANALOGY) */}
          <div className="rounded-2xl border border-cyan-500/40 bg-cyan-500/5 p-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-cyan-500/20 pb-3">
              <h3 className="flex items-center gap-2 text-base font-bold text-cyan-400">
                <Lightbulb className="size-5" /> Tier 1: 10-Year-Old Intuition (The Mental Picture)
              </h3>
              <span className="text-xs font-mono text-cyan-400/80">Step 1 • Zero Jargon</span>
            </div>

            {shown.hook && (
              <p className="mt-3 text-sm font-semibold text-cyan-300 italic">
                &ldquo;{shown.hook}&rdquo;
              </p>
            )}

            <p className="mt-3 text-sm leading-relaxed text-foreground/90 whitespace-pre-wrap">
              {shown.eli10}
            </p>

            {shown.realWorld && shown.realWorld.length > 0 && (
              <div className="mt-4 rounded-xl border border-cyan-500/20 bg-background/50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
                  Everyday Analogy
                </p>
                <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                  {shown.realWorld.map((rw, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-cyan-400 font-bold">•</span>
                      <span>
                        <strong className="text-foreground/90">{rw.scene}:</strong> {rw.link}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* TIER 2: ENGINEERING MACHINE (FORMAL MECHANISM & STATE TRACE) */}
          {shown.engineeringMachine ? (
            <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/5 p-6 shadow-sm">
              <div className="flex items-center justify-between border-b border-emerald-500/20 pb-3">
                <h3 className="flex items-center gap-2 text-base font-bold text-emerald-400">
                  <Cpu className="size-5" /> Tier 2: The Engineering Machine (Mechanism &amp; State Trace)
                </h3>
                <span className="text-xs font-mono text-emerald-400/80">Step 2 • Technical Rigour</span>
              </div>

              <div className="mt-4 space-y-3">
                <div className="rounded-xl border border-emerald-500/20 bg-background/50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                    Formal System / Architecture
                  </p>
                  <p className="mt-1 font-mono text-xs text-foreground/90">
                    {shown.engineeringMachine.system}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-500/20 bg-background/50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                    How The Mechanism Works Under The Hood
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-foreground/90 whitespace-pre-wrap">
                    {shown.engineeringMachine.howItWorks}
                  </p>
                </div>

                {/* CS & MATH STATE TRACE BOX */}
                {shown.engineeringMachine.stateTrace && shown.engineeringMachine.stateTrace.length > 0 ? (
                  <div className="rounded-xl border border-cyan-500/30 bg-cyan-950/20 p-4">
                    <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2">
                      <div className="flex items-center gap-2">
                        <Binary className="size-4 text-cyan-400" />
                        <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                          Execution State Trace (CS &amp; Math Discrete Steps)
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-muted-foreground">Step-by-Step Transition</span>
                    </div>

                    {/* Desktop Matrix View */}
                    <div className="mt-3 hidden sm:block overflow-x-auto">
                      <table className="w-full text-left font-mono text-xs">
                        <thead>
                          <tr className="border-b border-cyan-500/20 text-[11px] text-cyan-400/80">
                            <th className="py-2 pr-3 font-semibold">#</th>
                            <th className="py-2 pr-4 font-semibold">Initial State</th>
                            <th className="py-2 pr-4 font-semibold">Operation</th>
                            <th className="py-2 pr-4 font-semibold">Final State</th>
                            <th className="py-2 font-semibold">Engineering Note</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-cyan-500/10">
                          {shown.engineeringMachine.stateTrace.map((st) => (
                            <tr key={st.step} className="hover:bg-cyan-500/5 transition-colors">
                              <td className="py-2.5 pr-3 font-bold text-cyan-400">{st.step}</td>
                              <td className="py-2.5 pr-4 text-muted-foreground">{st.initialState}</td>
                              <td className="py-2.5 pr-4 text-accent font-semibold">{st.operation}</td>
                              <td className="py-2.5 pr-4 text-emerald-400">{st.finalState}</td>
                              <td className="py-2.5 text-xs font-sans text-muted-foreground">{st.note ?? "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile Card Sequence */}
                    <div className="mt-3 space-y-2 sm:hidden">
                      {shown.engineeringMachine.stateTrace.map((st) => (
                        <div key={st.step} className="rounded-lg border border-cyan-500/20 bg-background/60 p-2.5 text-xs font-mono">
                          <div className="flex items-center justify-between border-b border-border/30 pb-1 text-[11px] text-cyan-400">
                            <span className="font-bold">Step {st.step}</span>
                            <span className="text-accent">{st.operation}</span>
                          </div>
                          <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-muted-foreground truncate">{st.initialState}</span>
                            <ArrowRight className="size-3 text-cyan-400 shrink-0" />
                            <span className="text-emerald-400 truncate">{st.finalState}</span>
                          </div>
                          {st.note && <p className="mt-1 text-[10px] font-sans text-muted-foreground italic">{st.note}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : shown.engineeringMachine.trace && shown.engineeringMachine.trace.length > 0 ? (
                  <div className="rounded-xl border border-emerald-500/20 bg-background/50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                      Step-by-Step State Trace
                    </p>
                    <ol className="mt-2 space-y-1.5">
                      {shown.engineeringMachine.trace.map((step, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2 text-xs font-mono text-muted-foreground"
                        >
                          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400">
                            {idx + 1}
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* TIER 3: MARKING SCHEME RED PEN KEYWORDS */}
          {shown.markingKeywords && shown.markingKeywords.length > 0 && (
            <div className="rounded-2xl border border-amber-500/40 bg-amber-500/5 p-6 shadow-sm">
              <div className="flex items-center justify-between border-b border-amber-500/20 pb-3">
                <h3 className="flex items-center gap-2 text-base font-bold text-amber-400">
                  <FileCheck2 className="size-5" /> Tier 3: Marking Scheme Red Pen Keywords
                </h3>
                <span className="text-xs font-mono text-amber-400/80">Step 3 • Lock In Marks</span>
              </div>

              <p className="mt-3 text-xs text-muted-foreground">
                University markers scan for these precise phrases. Missing any one usually docks marks:
              </p>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {shown.markingKeywords.map((kw, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-amber-500/20 bg-background/60 p-4 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="bg-amber-500/10 px-2 py-0.5 rounded text-[11px] border border-amber-500/20 font-mono font-bold text-amber-300">
                        {kw.keyword}
                      </span>
                    </div>
                    <p className="text-xs text-foreground/90">{kw.definition}</p>
                    <div className="rounded bg-amber-500/10 p-2 text-[11px] text-amber-200/90 border border-amber-500/10">
                      <strong>Mark penalty if omitted:</strong> {kw.markingRationale}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ACTIVE FEYNMAN REVERSAL CHECK */}
          {shown.feynmanCheck && (
            <FeynmanReversalCheck check={shown.feynmanCheck} />
          )}

          {/* TRAPS & MNEMONICS */}
          <div className="grid gap-4 sm:grid-cols-2">
            {shown.pitfalls.length > 0 && (
              <div className="neon-panel p-6">
                <div className="flex items-center gap-2">
                  <TriangleAlert className="size-5 text-destructive" />
                  <h3 className="font-semibold">Exam Pitfalls &amp; Traps</h3>
                </div>
                <ul className="mt-3 space-y-2 text-xs text-muted-foreground">
                  {shown.pitfalls.map((p, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-destructive font-bold">✕</span>
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {shown.memoryHook && (
              <div className="neon-panel p-6">
                <div className="flex items-center gap-2">
                  <Brain className="size-5 text-accent" />
                  <h3 className="font-semibold">Memory Anchor / Mnemonic</h3>
                </div>
                <p className="mt-3 text-sm italic text-accent">&ldquo;{shown.memoryHook}&rdquo;</p>
                {shown.funFact && (
                  <p className="mt-3 text-xs text-muted-foreground">
                    <strong className="text-foreground">Exam hack:</strong> {shown.funFact}
                  </p>
                )}
              </div>
            )}
          </div>
        </section>
      )}
    </AppShell>
  );
}
