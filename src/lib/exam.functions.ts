import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { chatJSON, speech } from "./ai.server";

const IngestInput = z.object({
  text: z.string().optional(),
  fileName: z.string().optional(),
  fileData: z.string().optional(),
  fileType: z.string().optional(),
  courseName: z.string().min(1),
});

const NO_META = `Never reference the source material. Absolutely forbid phrases like "from the text", "according to the passage", "as outlined in the chapter", "based on your notes", "the document states". Questions must read exactly like a printed university examination paper.`;

export const ingestMaterial = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => IngestInput.parse(data))
  .handler(async ({ data }) => {
    const content: Array<Record<string, unknown>> = [
      {
        type: "text",
        text: `Analyse this study material for the course "${data.courseName}". Return JSON:
{"title": string (chapter title), "summary": string (<=120 words), "concepts": string[] (10-25 core concepts / subtopics), "definitions": [{"term": string, "meaning": string}] (all key definitions), "examThemes": string[] (6-12 likely exam themes), "extractedText": string (a faithful, structured plain-text rendition of ALL the material, preserving subheadings and paragraph order)}`,
      },
    ];

    if (data.text?.trim()) {
      content.push({ type: "text", text: `MATERIAL:\n${data.text.slice(0, 120000)}` });
    }
    if (data.fileData) {
      content.push({
        type: "file",
        file: {
          filename: data.fileName ?? "material.pdf",
          file_data: `data:${data.fileType || "application/pdf"};base64,${data.fileData}`,
        },
      });
    }

    return chatJSON<{
      title: string;
      summary: string;
      concepts: string[];
      definitions: { term: string; meaning: string }[];
      examThemes: string[];
      extractedText: string;
    }>([
      {
        role: "system",
        content:
          "You are an exhaustive university curriculum analyst. Miss nothing. Respond with JSON only.",
      },
      { role: "user", content },
    ]);
  });

const GenerateInput = z.object({
  mode: z.enum(["cbt", "theory"]),
  courseName: z.string(),
  chapterTitles: z.array(z.string()),
  material: z.string().min(1),
  count: z.number().min(5).max(40),
  focusTopics: z.array(z.string()).optional(),
});

export const generateQuestions = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => GenerateInput.parse(data))
  .handler(async ({ data }) => {
    const focus = data.focusTopics?.length
      ? `Weight coverage toward these weak sub-topics: ${data.focusTopics.join(", ")}.`
      : "";

    const shape =
      data.mode === "cbt"
        ? `{"questions": [{"topic": string (the specific subheading/sub-topic), "question": string, "options": [string, string, string, string], "correctIndex": 0-3, "explanation": string (why the answer is right and the distractors wrong)}]}`
        : `{"questions": [{"topic": string (specific sub-topic), "question": string (must begin with an authentic exam command word such as Define, State, List, Outline, Describe, Explain, Derive, Calculate, Differentiate between, Discuss), "marks": number (1-15, matching depth), "modelAnswer": string (full marking-scheme answer), "keyPoints": string[] (the discrete scoring points)}]}`;

    return chatJSON<{
      questions: {
        topic?: string;
        question?: string;
        options?: string[];
        correctIndex?: number;
        explanation?: string;
        marks?: number;
        modelAnswer?: string;
        keyPoints?: string[];
      }[];
    }>([
      {
        role: "system",
        content: `You are a professor setting official university examinations for "${data.courseName}". You work systematically: scan the material paragraph-by-paragraph and subheading-by-subheading, in order, and cover every definition, theory, process, formula, classification and edge case without skipping any. ${NO_META} Respond with JSON only.`,
      },
      {
        role: "user",
        content: `Chapters: ${data.chapterTitles.join("; ")}
${focus}
Produce exactly ${data.count} ${data.mode === "cbt" ? "multiple-choice" : "written/theory"} questions in sequential order following the material's structure. ${
          data.mode === "theory"
            ? "Every question carries an explicit mark weight in the marks field."
            : "Exactly one option is correct; distractors must be plausible."
        }
Return JSON of shape ${shape}

MATERIAL:
${data.material.slice(0, 120000)}`,
      },
    ]);
  });

const GradeInput = z.object({
  question: z.string(),
  marks: z.number(),
  keyPoints: z.array(z.string()),
  modelAnswer: z.string(),
  answer: z.string(),
});

export const gradeTheory = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => GradeInput.parse(data))
  .handler(async ({ data }) => {
    return chatJSON<{
      awarded: number;
      feedback: string;
      missing: string[];
      matchedPoints: string[];
    }>([
      {
        role: "system",
        content:
          "You are a fair university examiner. Grade on semantic meaning and core conceptual keywords, NOT verbatim wording. Paraphrases, synonyms and the student's own words earn full credit when the concept is correct. Only deduct for genuinely absent or wrong concepts. Respond with JSON only.",
      },
      {
        role: "user",
        content: `Question [${data.marks} Marks]: ${data.question}
Marking scheme key points: ${data.keyPoints.join(" | ")}
Model answer: ${data.modelAnswer}
Student answer: ${data.answer || "(no answer given)"}

Return JSON: {"awarded": number (0-${data.marks}, may be a half mark), "feedback": string (2-3 sentences, direct and constructive), "missing": string[] (technical definitions or terms the student omitted), "matchedPoints": string[]}`,
      },
    ]);
  });

const SpeakInput = z.object({
  text: z.string().min(1),
  voice: z.string().default("alloy"),
});

export const readAloud = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => SpeakInput.parse(data))
  .handler(async ({ data }) => ({ audio: await speech(data.text, data.voice) }));
