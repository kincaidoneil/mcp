// Moving through a session. Pure functions, so the rules can be tested
// without a browser.

import type { Answer, Question, Session } from "../../schema";

export const isAnswered = (session: Session, id: string) => session.answers[id] !== undefined;
export const atEnd = (session: Session) => session.index >= session.order.length;
export const remaining = (session: Session) =>
  session.order.filter((id) => !isAnswered(session, id)).length;

export function current(session: Session): Question | undefined {
  const id = session.order[session.index];
  return session.questions.find((question) => question.id === id);
}

// The next question without an answer: ahead first, then back to the top.
function nextOpen(session: Session, from: number): number {
  const open = (id: string) => !isAnswered(session, id);
  const ahead = session.order.findIndex((id, i) => i >= from && open(id));
  if (ahead !== -1) return ahead;
  const behind = session.order.findIndex(open);
  return behind === -1 ? session.order.length : behind;
}

export function answer(
  session: Session,
  id: string,
  given: Pick<Answer, "choices" | "text">,
  at: string,
): Session {
  const text = given.text.trim();
  if (given.choices.length === 0 && !text) return session;
  const before = session.answers[id];
  const same =
    before?.text === text &&
    before.choices.length === given.choices.length &&
    before.choices.every((label) => given.choices.includes(label));
  const answers = same
    ? session.answers
    : { ...session.answers, [id]: { choices: given.choices, text, at } };
  const updated = { ...session, answers };
  return { ...updated, index: nextOpen(updated, session.index + 1) };
}

export const canDefer = (session: Session) => {
  const question = current(session);
  return question !== undefined && !isAnswered(session, question.id) && remaining(session) > 1;
};

// "Later": put the question at the end of the line.
export function defer(session: Session): Session {
  const id = session.order[session.index];
  if (!id || !canDefer(session)) return session;
  const order = [...session.order.filter((other) => other !== id), id];
  const updated = { ...session, order };
  return { ...updated, index: nextOpen(updated, session.index) };
}

export const canBack = (session: Session) => session.index > 0;
export const canNext = (session: Session) => {
  const question = current(session);
  return question !== undefined && isAnswered(session, question.id);
};

export function back(session: Session): Session {
  return canBack(session) ? { ...session, index: session.index - 1 } : session;
}

export function next(session: Session): Session {
  return canNext(session) ? { ...session, index: session.index + 1 } : session;
}

export function visit(session: Session, id: string): Session {
  const index = session.order.indexOf(id);
  return index === -1 ? session : { ...session, index };
}

// End here, leaving whatever is unanswered.
export function finish(session: Session): Session {
  return { ...session, index: session.order.length };
}

// ---- What the chat has -----------------------------------------------------------

export function unsent(session: Session): string[] {
  return session.order.filter((id) => {
    const given = session.answers[id];
    return given !== undefined && given.at !== session.sent[id];
  });
}

export const readyToSend = (session: Session) => atEnd(session) && unsent(session).length > 0;

// Marks what `delivered` held, not what the session holds now: an answer
// changed while the message was on its way still has to go out.
export function markSent(session: Session, delivered: Session): Session {
  const sent = { ...session.sent };
  for (const [id, given] of Object.entries(delivered.answers)) sent[id] = given.at;
  return { ...session, sent };
}
