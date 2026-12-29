// The running session: every change is cached, told to the model quietly,
// and, once the user reaches the end, sent to the chat after a short pause.

import { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "../../schema";
import type { HostBridge } from "./host";
import { contextUpdate, resultsMessage } from "./messages";
import { markSent, readyToSend } from "./state";
import { saveCached } from "./storage";

const CONTEXT_DELAY = 250;
// Long enough to notice a slip and press Undo.
const SEND_DELAY = 2000;

export type Delivery = "idle" | "waiting" | "sending" | "failed";

export function useSession(host: HostBridge, initial: Session) {
  const [session, setSession] = useState(initial);
  const [delivery, setDelivery] = useState<Delivery>("idle");
  const latest = useRef(session);
  const busy = useRef(false);

  const update = useCallback((change: (session: Session) => Session) => {
    latest.current = change(latest.current);
    saveCached(latest.current);
    setSession(latest.current);
  }, []);

  const send = useCallback(async () => {
    if (busy.current || !readyToSend(latest.current)) return;
    busy.current = true;
    setDelivery("sending");
    const delivered = latest.current;
    const result = await host.sendMessage(resultsMessage(delivered));
    busy.current = false;
    // Only a message the chat accepted counts as sent.
    if (result.ok) update((now) => markSent(now, delivered));
    setDelivery(result.ok ? "idle" : "failed");
  }, [host, update]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const { text, structured } = contextUpdate(session);
      void host.updateModelContext(text, structured);
    }, CONTEXT_DELAY);
    return () => clearTimeout(timer);
  }, [host, session]);

  useEffect(() => {
    if (busy.current) return undefined;
    if (!readyToSend(session)) {
      setDelivery("idle");
      return undefined;
    }
    setDelivery("waiting");
    const timer = setTimeout(() => void send(), SEND_DELAY);
    return () => clearTimeout(timer);
  }, [send, session]);

  return { session, update, delivery, send };
}
