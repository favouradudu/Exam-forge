import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BookOpen, Brain, Mic, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ExamForge — AI CBT & Written Exam Trainer" },
      {
        name: "description",
        content:
          "Turn lecture notes, PDF chapters and photographed pages into exhaustive CBT and written exam practice with AI marking and audio cram mode.",
      },
      { property: "og:title", content: "ExamForge — AI CBT & Written Exam Trainer" },
      {
        property: "og:description",
        content:
          "Exhaustive AI question banks, instant CBT feedback, semantic theory grading and course archives for university students.",
      },
    ],
  }),
  component: Landing,
});

const features = [
  { icon: Brain, title: "Word-for-word extraction", body: "Every page read sentence by sentence — no concept skipped." },
  { icon: Zap, title: "Dual-mode papers", body: "Timed CBT with instant feedback, or written papers with mark allocations." },
  { icon: Mic, title: "Audio cram", body: "Read-aloud definitions, concepts and model answers on the go." },
  { icon: ShieldCheck, title: "Private accounts", body: "Your material and results are tied to your own login." },
];

function Landing() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/dashboard", replace: true });
      else setChecking(false);
    });
  }, [navigate]);

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
        <div className="flex items-center gap-2">
          <span className="grid size-9 place-items-center rounded-xl bg-primary/15 text-primary glow-primary">
            <BookOpen className="size-4" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight neon-text">ExamForge</span>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/auth">Sign in</Link>
        </Button>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-20">
        <section className="neon-panel animate-rise p-8 sm:p-12">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs text-primary">
            <Sparkles className="size-3.5" /> Exhaustive page-by-page exam forging
          </span>
          <h1 className="mt-5 max-w-3xl text-4xl font-bold leading-tight sm:text-6xl">
            Turn any chapter into a <span className="neon-text">complete exam</span>.
          </h1>
          <p className="mt-4 max-w-2xl text-muted-foreground">
            Upload PDFs, paste notes or drop up to 30 photographed pages. ExamForge extracts the
            maximum number of authentic questions your material can support — CBT and written —
            then marks you like a real examiner.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="lg" disabled={checking}>
              <Link to="/auth">Create your account</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/auth" search={{ mode: "signin" }}>
                I already have one
              </Link>
            </Button>
          </div>
        </section>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <div key={f.title} className="neon-panel animate-rise p-5">
              <f.icon className="size-5 text-primary" />
              <h2 className="mt-3 font-semibold">{f.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{f.body}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
