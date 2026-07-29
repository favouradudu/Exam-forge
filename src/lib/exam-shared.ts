import { z } from "zod";

export const NO_META = `Never reference the source material. Absolutely forbid phrases like "from the text", "according to the passage", "as outlined in the chapter", "based on your notes", "the document states". Questions must read exactly like a printed university examination paper.`;

export const IngestInput = z.object({
  text: z.string().optional(),
  fileName: z.string().optional(),
  fileData: z.string().optional(),
  fileType: z.string().optional(),
  courseName: z.string().min(1),
});

export const GenerateInput = z.object({
  mode: z.enum(["cbt", "theory"]),
  courseName: z.string(),
  chapterTitles: z.array(z.string()),
  material: z.string().min(1),
  count: z.number().min(5).max(40),
  focusTopics: z.array(z.string()).optional(),
});

export const GradeInput = z.object({
  question: z.string(),
  marks: z.number(),
  keyPoints: z.array(z.string()),
  modelAnswer: z.string(),
  answer: z.string(),
});

export const SpeakInput = z.object({
  text: z.string().min(1),
  voice: z.string().default("alloy"),
});

