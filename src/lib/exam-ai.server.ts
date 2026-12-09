import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { createLovableAiGatewayRunIdFetch, getLovableAiGatewayRunId } from "./ai-run-id.server";

const GATEWAY = "https://ai.gateway.lovable.dev/v1";
const MODEL = "openai/gpt-6-astra";

function getGeminiKey(): string | undefined {
  return process.env.GEMINI_API_KEY || process.env.GEMINI_API_KRY;
}

const singleQuestionOutput = z.object({
  kind: z.enum(["cbt", "theory"]).default("theory"),
  topic: z.string().default("General"),
  question: z.string().default(""),
  priority: z.enum(["anchor", "supporting", "detail"]).default("supporting"),
  options: z.array(z.string()).default([]),
  correctIndex: z.number().int().default(0),
  explanation: z.string().default(""),
  marks: z.number().default(10),
  modelAnswer: z.string().default(""),
  keyPoints: z
    .union([z.array(z.string()), z.string().transform((s) => [s])])
    .default([]),
  parts: z
    .array(
      z.object({
        label: z.string().default("a"),
        prompt: z.string().default(""),
        marks: z.number().default(5),
        modelAnswer: z.string().default(""),
        keyPoints: z.array(z.string()).default([]),
      }),
    )
    .default([]),
  rubric: z
    .union([
      z.array(
        z.object({
          criterion: z.string().default(""),
          marks: z.number().default(1),
          descriptor: z.string().default(""),
        }),
      ),
      z.array(z.string()).transform((items) =>
        items.map((item, idx) => ({
          criterion: `Part ${idx + 1}`,
          marks: 1,
          descriptor: item,
        })),
      ),
      z.string().transform((str) => [
        {
          criterion: "General",
          marks: 10,
          descriptor: str,
        },
      ]),
    ])
    .default([]),
  mustIncludeTerms: z
    .union([
      z.array(z.string()),
      z.string().transform((s) => s.split(/[,;\n]+/).map((t) => t.trim()).filter(Boolean)),
    ])
    .default([]),
  answerStructure: z
    .union([
      z.array(z.string()),
      z.string().transform((val) => val.split(/\n+/).map((s) => s.trim()).filter(Boolean)),
    ])
    .default([]),
});

const questionOutput = z.object({
  questions: z.array(singleQuestionOutput),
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

const questionJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["questions"],
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "kind",
          "topic",
          "question",
          "priority",
          "options",
          "correctIndex",
          "explanation",
          "marks",
          "modelAnswer",
          "keyPoints",
          "parts",
          "rubric",
          "mustIncludeTerms",
          "answerStructure",
        ],
        properties: {
          kind: { type: "string", enum: ["cbt", "theory"] },
          topic: { type: "string" },
          question: { type: "string" },
          priority: { type: "string", enum: ["anchor", "supporting", "detail"] },
          options: { type: "array", items: { type: "string" } },
          correctIndex: { type: "integer" },
          explanation: { type: "string" },
          marks: { type: "number" },
          modelAnswer: { type: "string" },
          keyPoints: { type: "array", items: { type: "string" } },
          parts: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["label", "prompt", "marks", "modelAnswer", "keyPoints"],
              properties: {
                label: { type: "string" },
                prompt: { type: "string" },
                marks: { type: "number" },
                modelAnswer: { type: "string" },
                keyPoints: { type: "array", items: { type: "string" } },
              },
            },
          },
          rubric: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["criterion", "marks", "descriptor"],
              properties: {
                criterion: { type: "string" },
                marks: { type: "number" },
                descriptor: { type: "string" },
              },
            },
          },
          mustIncludeTerms: { type: "array", items: { type: "string" } },
          answerStructure: { type: "array", items: { type: "string" } },
        },
      },
    },
  },
} as const;

const gradeJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["awarded", "feedback", "missing", "matchedPoints"],
  properties: {
    awarded: { type: "number" },
    feedback: { type: "string" },
    missing: { type: "array", items: { type: "string" } },
    matchedPoints: { type: "array", items: { type: "string" } },
  },
} as const;

const examBriefJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["likelyQuestions", "traps", "exceptions", "definitions", "formulas", "contrasts"],
  properties: {
    likelyQuestions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["question", "rationale", "evidence"],
        properties: {
          question: { type: "string" },
          rationale: { type: "string" },
          evidence: { type: "string" },
        },
      },
    },
    traps: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["trap", "correction", "distinction"],
        properties: {
          trap: { type: "string" },
          correction: { type: "string" },
          distinction: { type: "string" },
        },
      },
    },
    exceptions: { type: "array", items: { type: "string" } },
    definitions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["term", "definition"],
        properties: { term: { type: "string" }, definition: { type: "string" } },
      },
    },
    formulas: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "expression", "units", "shortcut"],
        properties: {
          name: { type: "string" },
          expression: { type: "string" },
          units: { type: "string" },
          shortcut: { type: "string" },
        },
      },
    },
    contrasts: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["left", "right", "difference"],
        properties: {
          left: { type: "string" },
          right: { type: "string" },
          difference: { type: "string" },
        },
      },
    },
  },
} as const;

type QuestionOutput = z.infer<typeof questionOutput>;
type ExamBriefOutput = z.infer<typeof examBriefOutput>;

function parseJsonPayload(rawText: string): unknown {
  const clean = rawText
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
  try {
    return JSON.parse(clean);
  } catch {
    const objectMatch = clean.match(/\{[\s\S]*\}/);
    if (objectMatch) {
      try {
        return JSON.parse(objectMatch[0]);
      } catch {}
    }
    const arrayMatch = clean.match(/\[[\s\S]*\]/);
    if (arrayMatch) {
      try {
        return JSON.parse(arrayMatch[0]);
      } catch {}
    }
    throw new Error("Unable to parse JSON from AI response.");
  }
}

function normalizeStructuredData(parsed: unknown, name: string): unknown {
  if (name === "exam_questions") {
    if (Array.isArray(parsed)) {
      return { questions: parsed.filter((q) => q && typeof q === "object") };
    }
    if (parsed && typeof parsed === "object") {
      const obj = parsed as Record<string, unknown>;
      if (!Array.isArray(obj.questions)) {
        const candidateKey = Object.keys(obj).find((k) => Array.isArray(obj[k]));
        if (candidateKey) {
          return {
            ...obj,
            questions: (obj[candidateKey] as unknown[]).filter((q) => q && typeof q === "object"),
          };
        }
      } else {
        return { ...obj, questions: obj.questions.filter((q) => q && typeof q === "object") };
      }
    }
  }
  return parsed;
}

async function consumeStructured<T>(name: string, schema: object, validator: z.ZodType<T>, prompt: string): Promise<T> {
  const geminiKey = getGeminiKey();

  // 1. Direct free Gemini call (Bypasses workspace credits)
  if (geminiKey) {
    try {
      const response = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${geminiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gemini-2.5-flash",
          messages: [
            {
              role: "system",
              content: `You are an expert exam generation engine. You MUST respond with a valid JSON object strictly matching this schema: ${JSON.stringify(schema)}. Output ONLY the raw JSON object with NO markdown formatting, NO backticks, and NO commentary.`,
            },
            { role: "user", content: prompt },
          ],
          response_format: { type: "json_object" },
        }),
      });

      if (response.ok) {
        const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
        const rawText = data.choices?.[0]?.message?.content ?? "";
        try {
          const parsed = parseJsonPayload(rawText);
          const normalized = normalizeStructuredData(parsed, name);
          return validator.parse(normalized);
        } catch (parseErr) {
          console.warn("Direct Gemini payload normalization/validation failed:", parseErr);
        }
            } else {
        const errText = await response.text().catch(() => "");
        console.warn("Direct Gemini structured call returned status:", response.status, errText.slice(0, 300));
      }
    } catch (err) {
      console.warn("Direct Gemini structured call failed, falling back to Lovable Gateway:", err);
    }
  }

  // 2. Gateway fallback
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("AI is not configured for this project.");
  const request = getRequest();
  const runIds = createLovableAiGatewayRunIdFetch(request ? getLovableAiGatewayRunId(request) : undefined);
  const response = await runIds.fetch(`${GATEWAY}/responses`, {
    method: "POST",
    signal: request?.signal,
    headers: { "Content-Type": "application/json", "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "fetch" },
    body: JSON.stringify({
      model: MODEL,
      input: [{ role: "user", content: [{ type: "input_text", text: prompt }] }],
      stream: true,
      store: false,
      reasoning: { effort: "low", summary: "auto" },
      include: ["reasoning.encrypted_content"],
      text: { format: { type: "json_schema", name, strict: true, schema } },
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    let message = detail;
    try {
      const parsed = JSON.parse(detail) as { error?: { message?: string }; message?: string };
      message = parsed.error?.message ?? parsed.message ?? detail;
    } catch {
      // Keep detail
    }
    throw new Error(`Lovable AI request failed (${response.status}). ${message.slice(0, 500)}`);
  }

  if (!response.body) throw new Error("Lovable AI returned an empty stream. Please try again.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";
  let streamError: string | null = null;
  const processEvent = (rawEvent: string) => {
    const dataLine = rawEvent.split("\n").find((line) => line.startsWith("data:"));
    if (!dataLine) return;
    const payload = dataLine.slice(5).trim();
    if (!payload || payload === "[DONE]") return;
    try {
      const event = JSON.parse(payload) as {
        type?: string;
        delta?: string;
        response?: { output_text?: string; output?: { content?: { text?: string }[] }[] };
        error?: { message?: string };
      };
      if (event.type === "response.output_text.delta") text += event.delta ?? "";
      if (event.type === "response.completed" && !text) {
        const result = event.response;
        text = result?.output_text ?? result?.output?.flatMap((item) => item.content ?? []).map((part) => part.text ?? "").join("") ?? "";
      }
      if (event.type === "response.failed" || event.type === "error") streamError = event.error?.message ?? "The AI request ended unexpectedly.";
    } catch {
      streamError = "Lovable AI returned an unreadable streamed response.";
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true }).replace(/\r/g, "");
    const events = buffer.split("\n\n");
    buffer = events.pop() ?? "";
    for (const event of events) processEvent(event);
  }
  buffer += decoder.decode();
  if (buffer.trim()) processEvent(buffer);
  if (streamError) throw new Error(streamError);
  if (!text.trim()) throw new Error("Lovable AI returned an empty result. Please try again.");
  try {
    return validator.parse(JSON.parse(text));
  } catch {
    throw new Error("Lovable AI could not return a valid exam result. Your material is unchanged; try again.");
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
  return consumeStructured("exam_questions", questionJsonSchema, questionOutput, prompt);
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
  return consumeStructured("exam_marking", gradeJsonSchema, gradeOutput, prompt);
}

export async function generateExamBrief(input: {
  courseName: string;
  material: string;
}): Promise<ExamBriefOutput> {
  const prompt = `Analyze the uploaded course material for ${input.courseName} and create an evidence-grounded Exam Trap Radar plus one-page cram matrix. Return structured JSON only.
Likely questions are reasoned predictions, never guarantees. Every likely question must cite a short evidence phrase or section from the source and explain its rationale.
For the cram matrix:
1. Formulas: Include standard formula, units, and specific calculator tricks or algebraic elimination hacks for objective exams.
2. Definitions: Strictly enforce hyper-concise definitions under 15 words with zero filler.
3. Contrasts: Pinpoint the single non-negotiable difference between X and Y.
4. Traps & Exceptions: Identify deceptive near-misses and exact numerical constraints.
Keep entries ultra-dense for a printable one-page A4 sheet. Leave unsupported categories empty; do not invent facts.
MATERIAL:
${input.material.slice(0, 200000)}`;
  return consumeStructured("exam_brief", examBriefJsonSchema, examBriefOutput, prompt);
            }
          
