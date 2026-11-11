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
  Lightbulb,
  Loader2,
  Sparkles,
  Trash2,
  TriangleAlert,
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
import { Textarea } from "@/components/ui/textarea";
import { explainSimply } from "@/lib/exam.functions";
import { removeExplainer, saveExplainer, uid, useStudyState } from "@/lib/storage";
import type { Explainer } from "@/lib/types";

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

  const handleExplain = async (overrideTopic?: string) => {
    const t = (overrideTopic ?? topicInput).trim();
    if (!t) {
      toast.error("Please enter a topic or concept name.");
      return;
    }
    setLoading(true);
    try {
      const res = await explainFn({
        data: {
          topic: t,
          context: contextInput.trim() || undefined,
        },
      });

      const newExplainer: Explainer = {
        id: uid(),
        createdAt: Date.now(),
        topic: t,
        sourceName: "Direct query",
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
                  <div className="rounded-xl border border-emerald-500/20 bg-background/50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                      Step-by-Step State Trace
                    </p>
                    <ol className="mt-2 space-y-1.5">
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

          {/* ACTIVE FEYNMAN REVERSAL CHECK */}
          {shown.feynmanCheck && (
            <FeynmanReversalCheck check={shown.feynmanCheck} />
          )}

          {/* TRAPS & MNEMONICS */}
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
