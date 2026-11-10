import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileText,
  Flame,
  HelpCircle,
  Loader2,
  Printer,
  Radar,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { generateCourseExamBrief } from "@/lib/exam.functions";
import { saveExamBrief, useStudyState } from "@/lib/storage";
import type { ExamBrief } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/brief/$courseId")({
  head: () => ({
    meta: [
      { title: "Exam Radar & Cram Matrix — ExamForge" },
      {
        name: "description",
        content: "Predict examiner traps, likely questions, and high-yield cram formulas.",
      },
      { property: "og:title", content: "Exam Radar & Cram Matrix — ExamForge" },
    ],
  }),
  component: CourseBriefPage,
});

function CourseBriefPage() {
  const { courseId } = Route.useParams();
  const { state, update } = useStudyState();
  const generate = useServerFn(generateCourseExamBrief);
  const [generating, setGenerating] = useState(false);

  const course = state.courses.find((c) => c.id === courseId);
  const chapters = state.chapters.filter((c) => c.courseId === courseId);
  const brief = state.examBriefs?.find((b) => b.courseId === courseId);

  const handleGenerate = async () => {
    if (!course || chapters.length === 0) return;
    setGenerating(true);
    try {
      const fullMaterial = chapters
        .map((c) => `### ${c.title}\n${c.summary}\n${c.rawText || ""}`)
        .join("\n\n");
      const res = await generate({
        data: {
          courseName: course.name,
          chapterSummaries: chapters.map((c) => `${c.title}: ${c.summary}`),
          material: fullMaterial.slice(0, 150000),
        },
      });

      const newBrief: ExamBrief = {
        courseId: course.id,
        courseName: course.name,
        createdAt: Date.now(),
        likelyQuestions: res.likelyQuestions,
        traps: res.traps,
        exceptions: res.exceptions,
        definitions: res.definitions,
        formulas: res.formulas,
        contrasts: res.contrasts,
      };

      update((prev) => saveExamBrief(prev, newBrief));
      toast.success("Exam radar & cram matrix forged!");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to analyze material");
    } finally {
      setGenerating(false);
    }
  };

  const handlePrint = () => {
    if (!brief) return;
    const printWin = window.open("", "_blank");
    if (!printWin) return;
    printWin.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>${course?.name || "Course"} — 30-Minute Cram Matrix</title>
        <style>
          @page { size: A4; margin: 12mm; }
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #111; line-height: 1.35; font-size: 11px; }
          h1 { font-size: 18px; margin: 0 0 4px; border-bottom: 2px solid #000; padding-bottom: 4px; text-transform: uppercase; }
          .header { margin-bottom: 12px; }
          .meta { font-size: 10px; color: #555; }
          .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
          .section { border: 1px solid #ccc; border-radius: 4px; padding: 8px; margin-bottom: 8px; page-break-inside: avoid; }
          .sec-title { font-size: 12px; font-weight: bold; background: #f0f0f0; margin: -8px -8px 6px -8px; padding: 4px 8px; border-bottom: 1px solid #ccc; text-transform: uppercase; }
          table { width: 100%; border-collapse: collapse; font-size: 10px; }
          th, td { border: 1px solid #ddd; padding: 4px 6px; text-align: left; vertical-align: top; }
          th { background: #fafafa; font-weight: 600; }
          .trap-box { background: #fff5f5; border-left: 3px solid #dc2626; padding: 4px 6px; margin-bottom: 4px; }
          .formula { font-family: monospace; font-weight: bold; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>${course?.name} — Tactical Cram Matrix</h1>
          <div class="meta">ExamForge High-Yield Brief · Generated on ${new Date(brief.createdAt).toLocaleDateString()}</div>
        </div>
        <div class="grid">
          <div>
            <div class="section">
              <div class="sec-title">⚠️ Examiner Traps & Misconceptions</div>
              ${brief.traps
                .map(
                  (t) => `
                <div class="trap-box">
                  <b>Trap:</b> ${t.trap}<br/>
                  <b>Correction:</b> ${t.correction}<br/>
                  <b>Key Difference:</b> ${t.distinction}
                </div>
              `,
                )
                .join("")}
            </div>

            <div class="section">
              <div class="sec-title">⚡ High-Yield Exceptions & Edge Cases</div>
              <ul>
                ${brief.exceptions.map((e) => `<li>${e}</li>`).join("")}
              </ul>
            </div>
          </div>

          <div>
            <div class="section">
              <div class="sec-title">📐 Formulas & Fast Shortcuts</div>
              <table>
                <tr><th>Formula</th><th>Rule / Shortcut</th><th>Units</th></tr>
                ${brief.formulas
                  .map(
                    (f) => `
                  <tr>
                    <td class="formula">${f.name}: ${f.expression}</td>
                    <td>${f.shortcut}</td>
                    <td>${f.units || "—"}</td>
                  </tr>
                `,
                  )
                  .join("")}
              </table>
            </div>

            <div class="section">
              <div class="sec-title">⚖️ Contrasts & "Do Not Confuse"</div>
              <table>
                <tr><th>A vs B</th><th>Crucial Distinction</th></tr>
                ${brief.contrasts
                  .map(
                    (c) => `
                  <tr>
                    <td><b>${c.left}</b> vs <b>${c.right}</b></td>
                    <td>${c.difference}</td>
                  </tr>
                `,
                  )
                  .join("")}
              </table>
            </div>

            <div class="section">
              <div class="sec-title">📖 Non-Negotiable Definitions</div>
              <table>
                ${brief.definitions
                  .map(
                    (d) => `
                  <tr><td><b>${d.term}:</b> ${d.definition}</td></tr>
                `,
                  )
                  .join("")}
              </table>
            </div>
          </div>
        </div>
      </body>
      </html>
    `);
    printWin.document.close();
    printWin.focus();
    printWin.print();
  };

  if (!course) {
    return (
      <AppShell>
        <div className="text-center py-12">
          <p className="text-muted-foreground">Course not found.</p>
          <Button asChild className="mt-4">
            <Link to="/courses">Return to Archive</Link>
          </Button>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button asChild variant="ghost" size="icon">
              <Link to="/courses">
                <ArrowLeft className="size-4" />
              </Link>
            </Button>
            <div>
              <div className="flex items-center gap-2">
                <Radar className="size-5 text-primary" />
                <h1 className="text-2xl font-bold tracking-tight">{course.name} Radar</h1>
              </div>
              <p className="text-xs text-muted-foreground">
                Examiner trap prediction and 30-minute high-yield cram sheet.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {brief && (
              <Button variant="outline" size="sm" onClick={handlePrint} className="gap-2">
                <Printer className="size-4" /> Print 1-Page Cram Sheet
              </Button>
            )}
            <Button
              size="sm"
              disabled={generating || !chapters.length}
              onClick={handleGenerate}
              className="gap-2"
            >
              {generating ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
              {brief ? "Re-scan Radar" : "Forge Exam Radar"}
            </Button>
          </div>
        </div>

        {!brief && !generating && (
          <Card className="border-dashed bg-secondary/20 p-10 text-center">
            <Radar className="mx-auto size-10 text-muted-foreground/60 mb-3" />
            <h3 className="font-semibold text-lg">No Radar Forged Yet</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto mt-1 mb-6">
              Analyze your {chapters.length} uploaded chapter{chapters.length === 1 ? "" : "s"} to identify guaranteed trap questions, non-negotiable definitions, and formula shortcuts.
            </p>
            <Button onClick={handleGenerate} className="gap-2">
              <Sparkles className="size-4" /> Forge Exam Radar & Cram Matrix
            </Button>
          </Card>
        )}

        {generating && (
          <div className="text-center py-16 space-y-3">
            <Loader2 className="size-8 animate-spin text-primary mx-auto" />
            <p className="text-sm font-medium">Scanning syllabus for examiner traps & high-yield anchors...</p>
          </div>
        )}

        {brief && !generating && (
          <div className="space-y-6">
            {/* Likely Exam Questions */}
            <Card className="border-border/60 bg-card/60 backdrop-blur">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Flame className="size-4 text-orange-400" />
                  High-Probability Exam Questions
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 md:grid-cols-2">
                {brief.likelyQuestions.map((q, idx) => (
                  <div key={idx} className="rounded-lg border border-border/50 bg-secondary/30 p-3.5 space-y-1.5">
                    <p className="font-semibold text-sm">{q.question}</p>
                    <p className="text-xs text-muted-foreground"><span className="text-foreground/80 font-medium">Why it's set:</span> {q.rationale}</p>
                    <p className="text-xs text-primary/80 italic font-mono">Evidence: {q.evidence}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Traps & Exceptions */}
            <div className="grid gap-6 md:grid-cols-2">
              <Card className="border-border/60 bg-card/60">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2 text-rose-400">
                    <AlertTriangle className="size-4" /> Examiner Traps & Misconceptions
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {brief.traps.map((t, idx) => (
                    <div key={idx} className="rounded-lg border border-rose-500/20 bg-rose-500/5 p-3 space-y-1">
                      <p className="text-xs font-semibold text-rose-300">TRAP: {t.trap}</p>
                      <p className="text-xs text-foreground/90"><span className="font-medium text-emerald-400">Correction:</span> {t.correction}</p>
                      <p className="text-xs text-muted-foreground"><span className="font-medium">Distinction:</span> {t.distinction}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card className="border-border/60 bg-card/60">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2 text-amber-400">
                    <Sparkles className="size-4" /> Syllabus Exceptions & Edge Cases
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {brief.exceptions.map((ex, idx) => (
                    <div key={idx} className="flex items-start gap-2 rounded-lg border border-border/40 bg-secondary/20 p-2.5 text-xs">
                      <CheckCircle2 className="size-3.5 text-amber-400 shrink-0 mt-0.5" />
                      <span>{ex}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            {/* Formulas & Contrasts */}
            <div className="grid gap-6 md:grid-cols-2">
              <Card className="border-border/60 bg-card/60">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileText className="size-4 text-cyan-400" /> Formulas & Calculation Hacks
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {brief.formulas.map((f, idx) => (
                    <div key={idx} className="rounded-lg border border-border/50 bg-secondary/30 p-2.5 space-y-1 text-xs">
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-cyan-300">{f.name}</span>
                        {f.units && <Badge variant="outline" className="text-[10px]">{f.units}</Badge>}
                      </div>
                      <p className="font-mono text-xs bg-background/50 px-2 py-1 rounded">{f.expression}</p>
                      <p className="text-muted-foreground"><span className="text-foreground/80 font-medium">Shortcut:</span> {f.shortcut}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card className="border-border/60 bg-card/60">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <HelpCircle className="size-4 text-purple-400" /> "Do Not Confuse" Contrasts
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {brief.contrasts.map((c, idx) => (
                    <div key={idx} className="rounded-lg border border-border/50 bg-secondary/30 p-2.5 text-xs space-y-1">
                      <p className="font-semibold text-purple-300">{c.left} <span className="text-muted-foreground">vs</span> {c.right}</p>
                      <p className="text-muted-foreground">{c.difference}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
                    }
                      
