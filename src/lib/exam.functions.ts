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
        content: `You are a professor setting official university examinations for "${data.courseName}". ${EXHAUSTIVE} ${NO_META} ${data.variants ? VARIANTS : ""} Respond with JSON only.`,
      },
      {
        role: "user",
        content: `Chapters: ${data.chapterTitles.join("; ")}
Produce as many ${data.mode === "cbt" ? "multiple-choice" : "written/theory"} questions as the material can support, in sequential order following the material's structure. There is NO question limit and no minimum shortcut — exhaust the content. ${
          data.mode === "theory"
            ? "Every question carries an explicit mark weight in the marks field."
            : "Exactly one option is correct; distractors must be plausible."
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
