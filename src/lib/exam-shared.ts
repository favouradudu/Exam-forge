import { z } from "zod";

export const NO_META = `Never reference the source material. Absolutely forbid phrases like "from the text", "according to the passage", "as outlined in the chapter", "based on your notes", "the document states". Questions must read exactly like a printed university examination paper.`;

export const EXHAUSTIVE = `Work through the material page by page, paragraph by paragraph, sentence by sentence, in order. Treat every sentence as examinable: every definition, term, classification, list item, process step, formula, unit, exception, example and edge case must produce at least one question. Do not summarise, do not sample, do not stop early. Produce the MAXIMUM number of distinct, non-duplicated questions the material can support — there is no upper limit.`;

export const ImageInput = z.object({
  name: z.string().optional(),
  dataUrl: z.string().min(1),
});

export const IngestInput = z.object({
  text: z.string().optional(),
  fileName: z.string().optional(),
  fileData: z.string().optional(),
  fileType: z.string().optional(),
  images: z.array(ImageInput).max(30).optional(),
  courseName: z.string().min(1),
});

export const VARIANTS = `TRANSFORMATION FILTER: rephrase each question in your own precise examination English and, where a question involves numbers, figures, quantities or data, substitute fresh plausible values. You MUST recompute the answer, options, model answer and explanation so they remain exactly correct for the new values. Never alter the underlying concept, the tested principle, or the validity of the correct answer. If a figure is definitional, standard or constant (a named constant, a fixed classification, a legal/temporal fact), leave it untouched.`;

export const GenerateInput = z.object({
  mode: z.enum(["cbt", "theory"]),
  courseName: z.string(),
  chapterTitles: z.array(z.string()),
  material: z.string().min(1),
  variants: z.boolean().optional(),
});

export const GradeInput = z.object({
  question: z.string(),
  marks: z.number(),
  keyPoints: z.array(z.string()),
  modelAnswer: z.string(),
  answer: z.string(),
  mustIncludeTerms: z.array(z.string()).optional(),
});

export const ExamBriefInput = z.object({
  courseName: z.string().min(1),
  material: z.string().min(1).max(200000),
});

export const SpeakInput = z.object({
  text: z.string().min(1),
  voice: z.string().default("coral"),
  instructions: z.string().optional(),
});

export const SceneArtInput = z.object({
  caption: z.string().min(1),
  say: z.string().min(1),
  topic: z.string().optional(),
});

export const ExplainInput = z.object({
  topic: z.string().optional(),
  text: z.string().optional(),
  images: z.array(ImageInput).max(10).optional(),
});
