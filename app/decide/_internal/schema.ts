// The shape of a decide session: what the model sends, and what the app keeps.
// Shared by the server, the app and the harness.

import { z } from "zod";

export const MAX_QUESTIONS = 200;
export const MAX_TEXT = 2000;
export const SESSION_ID_PATTERN = /^[a-z0-9]{12}$/;

// ---- What the model sends ----------------------------------------------------

const HttpsUrl = z.url({ protocol: /^https$/ });

const isImage = (src: string) =>
  /^https:\/\//i.test(src) || /^data:image\//i.test(src) || /^\s*<svg[\s>]/i.test(src);

const ImageSchema = z.object({
  src: z
    .string()
    .max(100_000)
    .refine(isImage, "use an https link, a data:image/ URI, or <svg> markup")
    .describe("A public https link to an image, or <svg> markup to draw one."),
  alt: z.string().min(1).max(300).describe("What it shows, for someone who can't see it."),
});
export type Image = z.infer<typeof ImageSchema>;

const OptionSchema = z.object({
  label: z.string().min(1).max(80).describe("The answer, in a few words. Unique in its question."),
  detail: z.string().max(200).optional().describe("One line on what choosing it leads to."),
  image: ImageSchema.optional().describe("When the choice is between things to look at."),
});
export type Option = z.infer<typeof OptionSchema>;

// Context is a list of typed blocks. To support a new kind of thing, add a
// schema here and a component for it in ui/src/components/Context.tsx.
export const BlockSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("text"),
    text: z.string().min(1).max(4000).describe("**bold**, `code` and [links](https://…) work."),
  }),
  z.object({
    type: z.literal("facts"),
    items: z
      .array(z.object({ label: z.string().min(1).max(60), value: z.string().min(1).max(300) }))
      .min(1)
      .max(12),
  }),
  z.object({
    type: z.literal("table"),
    columns: z.array(z.string().max(80)).min(1).max(6),
    rows: z
      .array(z.array(z.string().max(300)).max(6))
      .min(1)
      .max(30),
  }),
  z.object({
    type: z.literal("quote"),
    text: z.string().min(1).max(4000),
    from: z.string().max(120).optional().describe("Who wrote it, and when if that matters."),
  }),
  z.object({ type: z.literal("code"), text: z.string().min(1).max(8000) }),
  z.object({
    type: z.literal("images"),
    items: z
      .array(ImageSchema.extend({ caption: z.string().max(120).optional() }))
      .min(1)
      .max(6),
  }),
]);
export type Block = z.infer<typeof BlockSchema>;

const QuestionInputSchema = z.object({
  ask: z.string().min(1).max(200).describe("One decision, short, that stands on its own."),
  why: z.string().max(300).optional().describe("One line: what this unblocks, or why it matters."),
  options: z
    .array(OptionSchema)
    .min(2)
    .max(9)
    .optional()
    .describe("2 to 5 is best. Leave out to use the session's options, or for an open question."),
  multiple: z.boolean().optional().describe("Let the user pick more than one option."),
  suggest: z
    .array(z.string())
    .max(9)
    .optional()
    .describe("Labels of the options you would choose. The user still decides."),
  context: z
    .array(BlockSchema)
    .max(8)
    .optional()
    .describe("Only what could change the answer. The first shows; the rest fold away."),
  links: z
    .array(z.object({ label: z.string().min(1).max(60), url: HttpsUrl }))
    .max(5)
    .optional(),
});

// The tool's advertised input. Rules across fields live in AskInputSchema,
// because the MCP SDK takes a plain object shape.
export const AskInputBaseSchema = z.object({
  title: z.string().min(1).max(80).describe("What these decisions are about, in a few words."),
  options: z
    .array(OptionSchema)
    .min(2)
    .max(9)
    .optional()
    .describe("Options every question shares, for the same quick call over many things."),
  questions: z.array(QuestionInputSchema).min(1).max(MAX_QUESTIONS),
});

function repeated(values: string[]): string | undefined {
  return values.find((value, i) => values.indexOf(value) !== i);
}

export const AskInputSchema = AskInputBaseSchema.superRefine((input, ctx) => {
  const problem = (message: string, path: (string | number)[]) =>
    ctx.addIssue({ code: "custom", message, path });

  // Answers go back as text, so each question and each label has to be unique.
  const twice = repeated(input.questions.map((q) => q.ask));
  if (twice) problem(`"${twice}" is asked twice`, ["questions"]);

  input.questions.forEach((question, i) => {
    const labels = (question.options ?? input.options ?? []).map((option) => option.label);
    const same = repeated(labels);
    if (same) problem(`option "${same}" is repeated`, ["questions", i, "options"]);
    const unknown = question.suggest?.find((label) => !labels.includes(label));
    if (unknown) problem(`"${unknown}" is not one of the options`, ["questions", i, "suggest"]);
    if (!question.multiple && (question.suggest?.length ?? 0) > 1) {
      problem("only one option can be picked, so suggest one", ["questions", i, "suggest"]);
    }
    if (question.multiple && labels.length === 0) {
      problem("multiple needs options", ["questions", i, "multiple"]);
    }
  });
});
export type AskInput = z.infer<typeof AskInputBaseSchema>;

export const AskResultSchema = z.object({
  session_id: z.string().regex(SESSION_ID_PATTERN),
  title: z.string(),
  total: z.number().int(),
});
export type AskResult = z.infer<typeof AskResultSchema>;

// ---- What the app keeps --------------------------------------------------------

const QuestionSchema = z.object({
  id: z.string(),
  ask: z.string(),
  why: z.string(),
  options: z.array(OptionSchema),
  multiple: z.boolean(),
  suggest: z.array(z.string()),
  context: z.array(BlockSchema),
  links: z.array(z.object({ label: z.string(), url: z.string() })),
});
export type Question = z.infer<typeof QuestionSchema>;

// With no choices, `text` is the answer itself. With choices, it is context.
const AnswerSchema = z.object({
  choices: z.array(z.string()),
  text: z.string().max(MAX_TEXT),
  at: z.string(),
});
export type Answer = z.infer<typeof AnswerSchema>;

export const SessionSchema = z.object({
  id: z.string(),
  title: z.string(),
  // Every question shares one set of options, so results read best grouped.
  shared: z.boolean(),
  questions: z.array(QuestionSchema),
  answers: z.record(z.string(), AnswerSchema),
  // The order questions are shown in. "Later" moves one to the end.
  order: z.array(z.string()),
  // Where the user is in `order`. Its length means they reached the end.
  index: z.number().int().min(0),
  // The `at` of each answer the chat already has.
  sent: z.record(z.string(), z.string()),
});
export type Session = z.infer<typeof SessionSchema>;

export function buildSession(input: AskInput, id: string): Session {
  const questions = input.questions.map((question, i) => ({
    id: String(i + 1),
    ask: question.ask,
    why: question.why ?? "",
    options: question.options ?? input.options ?? [],
    multiple: question.multiple ?? false,
    suggest: question.suggest ?? [],
    context: question.context ?? [],
    links: question.links ?? [],
  }));
  return {
    id,
    title: input.title,
    shared: input.options !== undefined && input.questions.every((q) => !q.options && !q.multiple),
    questions,
    answers: {},
    order: questions.map((question) => question.id),
    index: 0,
    sent: {},
  };
}
