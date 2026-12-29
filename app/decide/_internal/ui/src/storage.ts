// The session, kept in the browser so scrolling away or reopening the chat
// comes back to the same place. A sandbox can refuse storage; the model's
// context is then the only copy until the answers are sent.

import { SessionSchema, type Session } from "../../schema";

// The questions come with every tool call, so only the progress is kept.
const ProgressSchema = SessionSchema.omit({ questions: true });

const key = (id: string) => `decide:session:${id}`;

export function loadCached(fresh: Session): Session {
  try {
    const raw = localStorage.getItem(key(fresh.id));
    const cached = raw ? ProgressSchema.safeParse(JSON.parse(raw)) : null;
    return cached?.success ? { ...cached.data, questions: fresh.questions } : fresh;
  } catch {
    return fresh;
  }
}

export function saveCached(session: Session): void {
  try {
    localStorage.setItem(key(session.id), JSON.stringify(ProgressSchema.parse(session)));
  } catch {
    // Nothing to do: see above.
  }
}
