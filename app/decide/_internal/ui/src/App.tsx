// Connects to the host, builds the session from the tool call it replays, and
// hands over to the running session.

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  applyDocumentTheme,
  type McpUiDisplayMode,
  type McpUiHostContext,
} from "@modelcontextprotocol/ext-apps";
import { useApp } from "@modelcontextprotocol/ext-apps/react";
import { AskInputSchema, AskResultSchema, buildSession, type Session } from "../../schema";
import { Decide } from "./components/Decide";
import { createHostBridge, HostContext } from "./host";
import { loadCached } from "./storage";

type Opened = { id: string } | { error: string };

export function App() {
  const [input, setInput] = useState<unknown>(undefined);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [mode, setMode] = useState<McpUiDisplayMode>("inline");
  const [safeBottom, setSafeBottom] = useState(0);

  const follow = (context: McpUiHostContext | undefined) => {
    if (context?.theme) applyDocumentTheme(context.theme);
    if (context?.displayMode) setMode(context.displayMode);
    if (context?.safeAreaInsets) setSafeBottom(context.safeAreaInsets.bottom);
  };

  const { app, isConnected, error } = useApp({
    appInfo: { name: "decide", version: "0.1.0" },
    capabilities: { availableDisplayModes: ["inline", "fullscreen"] },
    onAppCreated(created) {
      created.ontoolinput = ({ arguments: args }) => setInput(args ?? {});
      created.ontoolresult = (result) => {
        const parsed = AskResultSchema.safeParse(result.structuredContent);
        setOpened(
          parsed.success && !result.isError
            ? { id: parsed.data.session_id }
            : { error: "These questions didn’t come through. A new set should follow." },
        );
      };
      created.onhostcontextchanged = follow;
    },
  });

  useEffect(() => {
    if (app && isConnected) follow(app.getHostContext());
  }, [app, isConnected]);

  const host = useMemo(
    () => (app && isConnected ? createHostBridge(app) : null),
    [app, isConnected],
  );

  const session = useMemo<Session | null>(() => {
    if (!opened || "error" in opened) return null;
    const parsed = AskInputSchema.safeParse(input);
    return parsed.success ? loadCached(buildSession(parsed.data, opened.id)) : null;
  }, [input, opened]);

  if (error) return <Status>This couldn’t connect to the chat. Try reopening it.</Status>;
  if (opened && "error" in opened) return <Status>{opened.error}</Status>;
  if (!host || !session) return <Status>Getting your questions…</Status>;
  return (
    <HostContext value={host}>
      <Decide
        key={session.id}
        initial={session}
        mode={mode}
        onMode={setMode}
        safeBottom={safeBottom}
      />
    </HostContext>
  );
}

function Status({ children }: { children: ReactNode }) {
  return (
    <p className="status" role="status">
      {children}
    </p>
  );
}
