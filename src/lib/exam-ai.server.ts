import { createOpenAI } from "@ai-sdk/openai";
import { getRequest } from "@tanstack/react-start/server";
import { NoObjectGeneratedError, Output, streamText } from "ai";
import { z } from "zod";
import { getLovableAiGatewayRunId } from "../../tmp-run-id-placeholder";

const GATEWAY = "https://ai.gateway.lovable.dev/v1";
const MODEL = "openai/gpt-6-astra";

const questionOutput = z.object({
  questions: z.array(
    z.object({
      kind: z.enum(["cbt", "theory"]),
      topic: z.string(),
      question: z.string(),
      priority: z.enum(["anchor", "supporting", "detail"]),
      options: z.array(z.string()),
      correctIndex: z.number().int(),
      explanation: z.string(),
      marks: z.number(),
      modelAnswer: z.string(),
      keyPoints: z.array(z.string()),
      parts: z.array(
        z.object({
          label: z.string(),
          prompt: z.string(),
          marks: z.number(),
          modelAnswer: z.string(),
          keyPoints: z.array(z.string()),
        }),
      ),
      rubric: z.array(
        z.object({ criterion: z.string(), marks: z.number(), descriptor: z.string() }),
      ),
      mustIncludeTerms: z.array(z.string()),
      answerStructure: z.array(z.string()),
    }),
  ),
});

const gradeOutput = z.object({
  awarded: z.number(),
  feedback: z.string(),
  missing: z.array(z.string()),
  matchedPoints: z.array(z.string()),
});

const examBriefOutput = z.object({
  likelyQuestions: z.array(
    z.object({ question: z.string(), rationale: z.string(), evidence: z.string() }),
  ),
  traps: z.array(z.object({ trap: z.string(), correction: z.string(), distinction: z.string() })),
  exceptions: z.array(z.string()),
  definitions: z.array(z.object({ term: z.string(), definition: z.string() })),
  formulas: z.array(
    z.object({ name: z.string(), expression: z.string(), units: z.string(), shortcut: z.string() }),
  ),
  contrasts: z.array(z.object({ left: z.string(), right: z.string(), difference: z.string() })),
});

type QuestionOutput = z.infer<typeof questionOutput>;
type ExamBriefOutput = z.infer<typeof examBriefOutput>;

function createModel() {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("Lovable AI is not configured for this project.");
  const request = getRequest();
  const initialRunId = request ? request.headers.get("X-Lovable-AIG-Run-ID")?.trim() : undefined;
  const runIds = createRunIdFetch(initialRunId || undefined);
  const provider = createOpenAI({
    baseURL: GATEWAY,
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: runIds.fetch,
  });
  return provider.responses(MODEL);
}

function createRunIdFetch(initialRunId?: string) {
  let runId = initialRunId?.trim() || undefined;
  return {
    fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      if (runId && !headers.has("X-Lovable-AIG-Run-ID")) {
        headers.set("X-Lovable-AIG-Run-ID", runId);
      }
      const response = await fetch(input, { ...init, headers });
      runId ??= response.headers.get("X-Lovable-AIG-Run-ID")?.trim() || undefined;
      return response;
    },
  };
}

async function consumeStructured<T>(output: ReturnType<typeof Output.object>, prompt: string): Promise<T> {
  try {
    const result = streamText({
      model: createModel(),
      output,
      prompt,
      providerOptions: {
        openai: {
          forceReasoning: true,
          reasoningEffort: "low",
          reasoningSummary: "auto",
          store: false,
          include: ["reasoning.encrypted_content"],
        },
      },
    });
    const value = await result.output;
    if (!value) throw new Error("Lovable AI returned no structured result. Please retry.");
    return value as T;
  } catch (error) {
    if (NoObjectGeneratedError.isInstance(error)) {
      throw new Error("Lovable AI could not return a valid exam result. Your material is unchanged; try again.");
    }
    throw error;
  }
}

export async function generateExamQuestions(input: {
  mode: "cbt" | "theory";
  courseName: string;
  chapterTitles: string[];
  material: string;
  variants?: boolean;
}): Promise<QuestionOutput> {
  const prompt = `You are a university examination setter for ${input.courseName}. Return structured JSON exactly matching the requested output schema.
${input.mode === "cbt" ? `Work through the material page by page and sentence by sentence. Treat every definition, classification, list item, step, formula, unit, exception, example and edge case as examinable. Produce the maximum number of distinct, non-duplicated, solid CBT questions supported by the source, with NO upper limit. Preserve material order. Every item has exactly four plausible options and one correct index.` : `Produce 4-7 distinct theory questions, or fewer only when the material cannot genuinely support more. Every question is at most 10 marks. Use scenario-based parts a, b, c (and d only if warranted), with explanatory answers and rubric marks summing exactly to the total. Include the scoring terms and a three-move answer structure.`}
Classify each question as anchor (central, foundational or repeatedly reinforced in the source), supporting (important enabling idea), or detail (specific fact, exception or example). This is metadata only: it must never omit, reorder or weight questions, and must not change exhaustive CBT coverage.
For CBT use kind=cbt and populate options, correctIndex and explanation. For written use kind=theory, marks, modelAnswer, keyPoints, parts, rubric, mustIncludeTerms and answerStructure. Keep irrelevant fields empty, with every schema field present. Do not assert a question is guaranteed to appear on an exam.
${input.variants ? "Paraphrase questions and change numerical values when valid; recompute all answer content." : ""}
Never mention the source material in question wording; write authentic printed university exam questions.
Chapters: ${input.chapterTitles.join("; ")}
MATERIAL:
${input.material.slice(0, 200000)}`;
  return consumeStructured<QuestionOutput>(Output.object({ schema: questionOutput }), prompt);
}

export async function gradeTheoryAnswer(input: {
  question: string;
  marks: number;
  keyPoints: string[];
  modelAnswer: string;
  answer: string;
  mustIncludeTerms: string[];
}): Promise<z.infer<typeof gradeOutput>> {
  const prompt = `You are a fair university examiner. Grade semantic meaning, not exact wording. Accept accurate paraphrases and synonyms. Return a valid structured result.
Question [${input.marks} marks]: ${input.question}
Marking points: ${input.keyPoints.join(" | ")}
Must-include scoring terms: ${input.mustIncludeTerms.join(" | ")}
Model answer: ${input.modelAnswer}
Student answer: ${input.answer || "(no answer given)"}
Award 0-${input.marks} marks (half marks allowed). List genuinely omitted scoring terms in missing; identify ideas that match in matchedPoints. Give 2-3 direct constructive sentences.`;
  return consumeStructured<z.infer<typeof gradeOutput>>(Output.object({ schema: gradeOutput }), prompt);
}

export async function generateExamBrief(input: {
  courseName: string;
  material: string;
}): Promise<ExamBriefOutput> {
  const prompt = `Analyze the uploaded course material for ${input.courseName} and create an evidence-grounded Exam Trap Radar plus one-page cram matrix. Return structured JSON only.
Likely questions are reasoned predictions, never guarantees. Every likely question must cite a short evidence phrase or section from the source and explain its rationale. Identify deceptive near-misses and the exact correction/distinction; list exceptions, high-value concise definitions, formulas with units and calculation shortcuts, and important contrasts. Leave a category empty if unsupported by the material; do not invent facts. Keep entries compact enough for a printable one-page sheet.
MATERIAL:
${input.material.slice(0, 200000)}`;
  return consumeStructured<ExamBriefOutput>(Output.object({ schema: examBriefOutput }), prompt);
}