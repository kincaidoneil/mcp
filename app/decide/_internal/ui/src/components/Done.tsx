// The end: whether the chat has the answers, and a way back to any of them.

import { useState, type RefObject } from "react";
import type { Session } from "../../../schema";
import { useHost } from "../host";
import type { Delivery } from "../useSession";

interface DoneProps {
  session: Session;
  delivery: Delivery;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onUndo: () => void;
  onRetry: () => void;
  onVisit: (id: string) => void;
}

export function Done({ session, delivery, headingRef, onUndo, onRetry, onVisit }: DoneProps) {
  const host = useHost();
  const [reviewing, setReviewing] = useState(false);
  const canSend = host.canSendMessage();

  const heading = {
    idle: "Sent",
    waiting: "Sending…",
    sending: "Sending…",
    failed: "Your answers didn’t send",
  }[delivery];
  const action = {
    idle: { label: "Change an answer", run: () => setReviewing(true) },
    waiting: { label: "Undo", run: onUndo },
    sending: undefined,
    failed: canSend ? { label: "Send again", run: onRetry } : undefined,
  }[delivery];

  return (
    <section>
      <h1 className="ask" ref={headingRef} tabIndex={-1} aria-live="polite">
        {heading}
      </h1>
      {delivery === "failed" && (
        <p className="why">
          {canSend
            ? "They’re saved here."
            : "This chat can’t take messages from here, but Claude can see your answers. Tell it to continue."}
        </p>
      )}
      {action && !(delivery === "idle" && reviewing) && (
        <button
          type="button"
          className={delivery === "failed" ? "primary" : "secondary"}
          onClick={action.run}
        >
          {action.label}
        </button>
      )}
      {delivery === "idle" && reviewing && (
        <ul className="review">
          {session.questions.map(({ id, ask }) => {
            const given = session.answers[id];
            return (
              <li key={id}>
                <button type="button" onClick={() => onVisit(id)}>
                  <span>{ask}</span>
                  <strong>{given ? given.choices.join(", ") || given.text : "Skipped"}</strong>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
