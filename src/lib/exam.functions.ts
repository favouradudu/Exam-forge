import { createServerFn } from "@tanstack/react-start";
import { chatJSON, illustrate, speech } from "./ai.server";
import { generateExamBrief as buildExamBrief, generateExamQuestions as buildExamQuestions, gradeTheoryAnswer } from "./exam-ai.server";
import {
  ExamBriefInput,
  GradeInput,
  IngestInput,
  GenerateInput,
  EXHAUSTIVE,
  ExplainInput,
  NO_META,
  SceneArtInput,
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
  .handler(async ({ data }) => buildExamQuestions(data));

/*
const legacyGenerateQuestions = createServerFn({ method: "POST" })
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
*/


export const gradeTheory = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => GradeInput.parse(data))
  .handler(async ({ data }) => gradeTheoryAnswer({ ...data, mustIncludeTerms: data.mustIncludeTerms ?? [] }));

/*
const legacyGradeTheory = createServerFn({ method: "POST" })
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
*/

export const generateCourseExamBrief = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => ExamBriefInput.parse(data))
  .handler(async ({ data }) => buildExamBrief(data));

export const readAloud = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => SpeakInput.parse(data))
  .handler(async ({ data }) => ({ audio: await speech(data.text, data.voice, data.instructions) }));

export const drawScene = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => SceneArtInput.parse(data))
  .handler(async ({ data }) => ({ image: await illustrate(data.caption, data.say, data.topic) }));

export const explainSimply = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => ExplainInput.parse(data))
  .handler(async ({ data }) => {
    const content: Array<Record<string, unknown>> = [
      {
        type: "text",
        text: `A university engineering student did not understand this in class${
          data.topic ? ` (topic: ${data.topic})` : ""
        }. 

Provide a 3-TIER TRANSLATION BRIDGE that connects everyday intuition directly to exam hall marks:

TIER 1 (THE INTUITION / ELI10):
Break it down so a bright 10-year-old gets it on first read. Warm, humorous, memorable. Use relatable real-world situations (football, generator/power banks, phone battery, traffic, cooking, money).

TIER 2 (THE ENGINEERING MACHINE & CS/MATH STATE TRACE BOX):
Strip away the metaphor. Explain how this system, algorithm, circuit, memory structure, or calculus/algebra method actually works under the hood (at the hardware, pointer, register, compiler, or formula level).
For computational or algorithmic topics (e.g. CSC 213, MTH 211, IFT 211), include a step-by-step State Trace execution table showing discrete transitions: Initial State -> Operation -> Final State.

TIER 3 (MARKING SCHEME RED PEN KEYWORDS):
The 3 to 5 non-negotiable formal technical terms and definitions that university lecturers scan for with their red pens. State why leaving out each keyword costs marks.

If it involves calculations, give the fastest shortcuts, tricks, and exam hacks.

Return JSON:
{"title": string (short, crisp),
 "hook": string (1 punchy sentence making them curious),
 "eli10": string (120-200 words plain language, no unresolved jargon),
 "realWorld": [{"scene": string, "link": string}] (2-4 everyday analogies),
 "engineeringMachine": {
    "system": string (formal engineering topic name and domain),
    "howItWorks": string (technical deep dive into the underlying mechanism),
    "trace": string[] (3-5 ordered state changes showing input -> transition -> output),
    "stateTrace": [
      {
        "step": number (1, 2, 3...),
        "initialState": string (exact state of variables, memory registers, stack, or matrix before operation; e.g. "ptr = 0x1000, *ptr = 10" or "R1=[2,4], R2=[1,3]"),
        "operation": string (exact instruction, code line, or row operation; e.g. "ptr++, *ptr = 99" or "R2 <- R2 - 0.5*R1"),
        "finalState": string (exact state of variables, registers, or matrix after operation; e.g. "ptr = 0x1004, *ptr = 99" or "R1=[2,4], R2=[0,1]"),
        "note": string (1-sentence engineering reason why this transition occurred)
      }
    ]
 },
 "markingKeywords": [
    {"keyword": string, "definition": string, "markingRationale": string}
 ] (3-5 items),
 "feynmanCheck": {
    "concept": string (the central concept, short label),
    "condition": string (one necessary condition or prerequisite, short label),
    "answer": string (a concise causal explanation of why the concept fails without that condition)
 } (one focused check that tests understanding, not recall),
 "steps": [{"title": string, "detail": string}] (the core method in ordered baby steps),
 "shortcuts": [{"trick": string, "when": string, "example": string}] (shortcuts / cheat strategies; empty array if purely qualitative),
 "pitfalls": string[] (common exam traps or misconception blunders),
 "memoryHook": string (a rhyme, mnemonic, or vivid trigger),
 "funFact": string,
 "checks": [{"q": string, "a": string}] (3 quick self-test questions with answers),
 "lesson": [{"caption": string, "say": string}] (6-9 scenes forming a complete spoken mini-lesson)}`,
      },
    ];
    if (data.text?.trim()) content.push({ type: "text", text: `MATERIAL:\n${data.text.slice(0, 100000)}` });
    for (const image of data.images ?? []) {
      content.push({ type: "image_url", image_url: { url: image.dataUrl } });
    }

    return chatJSON<{
      title: string;
      hook: string;
      eli10: string;
      realWorld: { scene: string; link: string }[];
      engineeringMachine?: {
        system: string;
        howItWorks: string;
        trace: string[];
        stateTrace?: {
          step: number;
          initialState: string;
          operation: string;
          finalState: string;
          note?: string;
        }[];
      };
      markingKeywords?: {
        keyword: string;
        definition: string;
        markingRationale: string;
      }[];
      feynmanCheck?: {
        concept: string;
        condition: string;
        answer: string;
      };
      steps: { title: string; detail: string }[];
      shortcuts: { trick: string; when: string; example: string }[];
      pitfalls: string[];
      memoryHook: string;
      funFact: string;
      checks: { q: string; a: string }[];
      lesson: { caption: string; say: string }[];
    }>([
      {
        role: "system",
        content:
          "You are an elite engineering professor who explains concepts with world-class intuition and marks exams with rigorous technical precision. Respond with JSON only.",
      },
      { role: "user", content },
    ]);
  });
