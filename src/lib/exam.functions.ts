import { createServerFn } from "@tanstack/react-start";
import { chatJSON, speech } from "./ai.server";
import {
  GradeInput,
  IngestInput,
  GenerateInput,
  EXHAUSTIVE,
  NO_META,
  SpeakInput,
  VARIANTS,
} from "./exam-shared";

export const ingestMaterial = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => IngestInput.parse(data))
  .handler(async ({ data }) => {
    const content: Array<Record<string, unknown>> = [
      {
        type: "text",
        text: `Analyse this study material for the course "${data.courseName}". Read every page word-for-word and sentence-by-sentence; transcribe images of pages faithfully. Return JSON:
{"title": string (chapter title), "summary": string (<=120 words), "concepts": string[] (every core concept / subtopic found, no cap), "definitions": [{"term": string, "meaning": string}] (ALL key definitions), "examThemes": string[] (all likely exam themes), "extractedText": string (a faithful, complete, structured plain-text rendition of ALL the material, preserving subheadings, lists and paragraph order — omit nothing)}`,
      },
    ];

    if (data.text?.trim()) {
      content.push({ type: "text", text: `MATERIAL:\n${data.text.slice(0, 200000)}` });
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
    for (const image of data.images ?? []) {
      content.push({ type: "image_url", image_url: { url: image.dataUrl } });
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
          "You are an exhaustive university curriculum analyst. Process every page word-for-word. Miss nothing. Respond with JSON only.",
      },
      { role: "user", content },
    ]);
  });

export const generateQuestions = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => GenerateInput.parse(data))
  .handler(async ({ data }) => {
    const shape =
      data.mode === "cbt"
        ? `{"questions": [{"topic": string (the specific subheading/sub-topic), "question": string, "options": [string, string, string, string], "correctIndex": 0-3, "explanation": string (why the answer is right and the distractors wrong)}]}`
        : `{"questions": [{"topic": string, "question": string (the main scenario / prompt, opening with an authentic exam command word or a scenario stem), "marks": number (total for the question, MAXIMUM 10), "parts": [{"label": "a"|"b"|"c"|"d", "prompt": string (explanatory or analytical sub-question), "marks": number, "modelAnswer": string, "keyPoints": string[]}] (OMIT or leave empty when the question is self-contained), "modelAnswer": string (comprehensive breakdown answer key covering the whole question and every sub-part), "keyPoints": string[] (discrete scoring points), "rubric": [{"criterion": string, "marks": number, "descriptor": string (what earns those marks)}] (grading rubric whose marks sum to the question total)}]}`;

    const theoryBrief = `Produce a MAXIMUM of 4-7 distinct theory/written examination questions — generate only as many as the material genuinely supports (fewer is correct when the content is thin), and never more than 7.
Rules:
- Each question is worth at most 10 marks, and the marks must be justified by the depth demanded.
- Solid, scenario-heavy questions carry sub-parts labelled a, b, c and (where warranted) d, each requiring an explanatory or analytical answer; the sub-part marks must sum exactly to the question total.
- Lighter, self-contained questions carry NO sub-parts — include them without a parts array. Do not force sub-parts onto every question.
- Every question needs a comprehensive breakdown answer key (modelAnswer) plus an explicit grading rubric whose marks sum to the question total.`;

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
        parts?: { label?: string; prompt?: string; marks?: number; modelAnswer?: string; keyPoints?: string[] }[];
        rubric?: { criterion?: string; marks?: number; descriptor?: string }[];
      }[];
    }>([
      {
        role: "system",
        content: `You are a professor setting official university examinations for "${data.courseName}". ${
          data.mode === "cbt" ? EXHAUSTIVE : "Set a compact, high-quality paper rather than an exhaustive bank."
        } ${NO_META} ${data.variants ? VARIANTS : ""} Respond with JSON only.`,
      },
      {
        role: "user",
        content: `Chapters: ${data.chapterTitles.join("; ")}
${
  data.mode === "cbt"
    ? "Produce as many multiple-choice questions as the material can support, in sequential order following the material's structure. There is NO question limit — exhaust the content. Exactly one option is correct; distractors must be plausible."
    : theoryBrief
}
Return JSON of shape ${shape}

MATERIAL:
${data.material.slice(0, 200000)}`,
      },
    ]);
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

export const readAloud = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => SpeakInput.parse(data))
  .handler(async ({ data }) => ({ audio: await speech(data.text, data.voice) }));
