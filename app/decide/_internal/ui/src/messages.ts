// What the app tells the model, over two channels.
//
// Context updates go out after every answer. They are quiet: no reply, no
// scrolling, and each replaces the last.
//
// The message goes out once, at the end. It posts as the user and stays in
// the transcript, so it reads like something a person would send.

import type { Answer, Question, Session } from "../../schema";
import { atEnd, unsent } from "./state";

// About 10k tokens. Past it, what the user wrote is cut short, evenly.
const BUDGET = 40_000;
const SHORTEST = 80;

type Clip = (text: string) => string;

function clipFor(answers: Answer[], fixed: number): Clip {
  const written = answers.reduce((n, given) => n + given.text.length, 0);
  if (fixed + written <= BUDGET) return (text) => text;
  const share = Math.floor((BUDGET - fixed) / Math.max(1, answers.length));
  const most = Math.max(SHORTEST, share);
  return (text) => (text.length <= most ? text : `${text.slice(0, most)}… (cut short)`);
}

function describe(given: Answer, clip: Clip): string {
  if (given.choices.length === 0) return clip(given.text);
  return given.choices.join(", ") + (given.text ? `\nContext: ${clip(given.text)}` : "");
}

function pick(session: Session, ids: string[]) {
  const chosen = ids.flatMap((id) => {
    const question = session.questions.find((q) => q.id === id);
    const given = session.answers[id];
    return question && given ? [{ question, given }] : [];
  });
  const fixed = chosen.reduce(
    (n, { question, given }) => n + question.ask.length + given.choices.join(", ").length + 16,
    0,
  );
  const clip = clipFor(
    chosen.map(({ given }) => given),
    fixed,
  );
  return { chosen, clip };
}

const byNumber = (session: Session, ids: string[]) =>
  session.questions.map((q) => q.id).filter((id) => ids.includes(id));

function oneByOne(session: Session, ids: string[]): string {
  const { chosen, clip } = pick(session, ids);
  return chosen
    .map(({ question, given }) => `${question.ask}\n${describe(given, clip)}`)
    .join("\n\n");
}

// The same call over many things reads best as a list under each answer.
function grouped(session: Session, ids: string[]): string {
  const { chosen, clip } = pick(session, ids);
  const labels = session.questions[0]!.options.map((option) => option.label);
  const line = (question: Question, text: string) =>
    `- ${question.ask}${text ? `: ${clip(text)}` : ""}`;
  const sections = labels.map((label) => {
    const lines = chosen
      .filter(({ given }) => given.choices[0] === label)
      .map(({ question, given }) => line(question, given.text));
    return lines.length ? `${label} (${lines.length})\n${lines.join("\n")}` : "";
  });
  const own = chosen
    .filter(({ given }) => given.choices.length === 0)
    .map(({ question, given }) => line(question, given.text));
  if (own.length) sections.push(`Something else (${own.length})\n${own.join("\n")}`);
  return sections.filter(Boolean).join("\n\n");
}

export function resultsMessage(session: Session): string {
  const news = byNumber(session, unsent(session));
  const first = Object.keys(session.sent).length === 0;
  if (!first) {
    const all = news.every((id) => session.sent[id]);
    return `${all ? "Changed" : "More answers"}: ${session.title}\n\n${oneByOne(session, news)}`;
  }
  const body = session.shared ? grouped(session, news) : oneByOne(session, news);
  const open = session.questions.filter((question) => !session.answers[question.id]);
  const skipped = open.length
    ? `\n\nSkipped (${open.length})\n${open.map((q) => `- ${q.ask}`).join("\n")}`
    : "";
  return `${session.title}\n\n${body}${skipped}`;
}

export function contextUpdate(session: Session): {
  text: string;
  structured: Record<string, unknown>;
} {
  const ids = Object.keys(session.answers);
  const head = `Decide, "${session.title}": ${ids.length} of ${session.questions.length} answered.`;
  const structured = {
    session_id: session.id,
    answered: ids.length,
    total: session.questions.length,
    finished: atEnd(session),
  };
  // Once the chat has everything, saying it again would only cost tokens.
  if (ids.length === 0 || unsent(session).length === 0) return { text: head, structured };
  const text =
    `${head} The user is still going and may change these, so do nothing that is hard to undo.` +
    `\n\n${oneByOne(session, byNumber(session, ids))}`;
  return { text, structured };
}
