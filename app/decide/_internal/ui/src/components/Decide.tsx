// One session on screen: a question or the end, and one quiet row under it.

import { useCallback, useEffect, useRef, useState } from "react";
import type { McpUiDisplayMode } from "@modelcontextprotocol/ext-apps";
import type { Session } from "../../../schema";
import { useHost } from "../host";
import * as S from "../state";
import { useSession } from "../useSession";
import { Done } from "./Done";
import { Footer } from "./Footer";
import { QuestionCard, type Draft } from "./QuestionCard";

interface DecideProps {
  initial: Session;
  mode: McpUiDisplayMode;
  onMode: (mode: McpUiDisplayMode) => void;
  safeBottom: number;
}

export function Decide({ initial, mode, onMode, safeBottom }: DecideProps) {
  const host = useHost();
  const { session, update, delivery, send } = useSession(host, initial);
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  // What is unfinished, per question, so moving around never loses anything.
  const drafts = useRef(new Map<string, Draft>());
  const moved = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);

  const question = S.current(session);
  const answered = question !== undefined && S.isAnswered(session, question.id);

  const go = useCallback(
    (to: "forward" | "back", change: (session: Session) => Session) => {
      moved.current = true;
      setDirection(to);
      update(change);
    },
    [update],
  );
  const back = useCallback(() => go("back", S.back), [go]);
  const next = useCallback(() => go("forward", S.next), [go]);

  // Focus follows the user from card to card, for the keyboard and for screen
  // readers. Never on arrival: that would take the cursor out of the chat box.
  const place = `${session.index}:${question?.id ?? "end"}`;
  useEffect(() => {
    if (moved.current) heading.current?.focus({ preventScroll: true });
  }, [place]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLTextAreaElement || event.altKey || event.shiftKey) return;
      const undo = event.key.toLowerCase() === "z" && (event.metaKey || event.ctrlKey);
      const bare = !event.metaKey && !event.ctrlKey;
      if (undo || (bare && event.key === "ArrowLeft")) {
        event.preventDefault();
        back();
      } else if (bare && event.key === "ArrowRight") {
        event.preventDefault();
        next();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [back, next]);

  // The last open question cannot wait for the others, but it can be left.
  const canSkip = question && !answered && session.order.length > 1;
  const later = S.canDefer(session)
    ? { label: "Later", run: () => go("forward", S.defer) }
    : canSkip
      ? { label: "Skip this and send", run: () => go("forward", S.finish) }
      : undefined;

  const wide = mode === "fullscreen";
  const canResize = host.availableDisplayModes().includes("fullscreen");

  return (
    <main
      className={wide ? "decide decide--wide" : "decide"}
      style={safeBottom ? { paddingBottom: safeBottom + 12 } : undefined}
    >
      <div key={place} className={moved.current ? `card card--${direction}` : "card"}>
        {question ? (
          <QuestionCard
            question={question}
            position={`Question ${session.index + 1} of ${session.order.length}`}
            given={session.answers[question.id]}
            draft={drafts.current.get(question.id)}
            onDraft={(draft) => drafts.current.set(question.id, draft)}
            headingRef={heading}
            onAnswer={(given) => {
              drafts.current.delete(question.id);
              go("forward", (s) => S.answer(s, question.id, given, new Date().toISOString()));
            }}
          />
        ) : (
          <Done
            session={session}
            delivery={delivery}
            headingRef={heading}
            onUndo={back}
            onRetry={() => void send()}
            onVisit={(id) => go("back", (s) => S.visit(s, id))}
          />
        )}
      </div>
      {question && (
        <Footer
          later={later}
          onBack={S.canBack(session) ? back : undefined}
          onNext={S.canNext(session) ? next : undefined}
          wide={wide}
          onResize={
            canResize
              ? async () => onMode(await host.requestDisplayMode(wide ? "inline" : "fullscreen"))
              : undefined
          }
        />
      )}
    </main>
  );
}
