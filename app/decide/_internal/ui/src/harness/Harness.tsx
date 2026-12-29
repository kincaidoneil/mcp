/// <reference types="vite/client" />

// A stand-in chat for development and browser tests. It embeds the app the way
// Claude does (an HTML string in a sandboxed iframe, JSON-RPC over
// postMessage), replays the decide-ask call, and shows what comes back.
//
// Query: fixture=trip|newsletters|single|design, theme=light|dark, src=dist|dev,
// send=fail|slow, image=fail.

import { useCallback, useEffect, useRef, useState } from "react";
import { AppBridge, PostMessageTransport } from "@modelcontextprotocol/ext-apps/app-bridge";
import type { McpUiDisplayMode } from "@modelcontextprotocol/ext-apps";
import { FIXTURES } from "../fixtures";

const params = new URLSearchParams(window.location.search);
const fixture = params.get("fixture") ?? "trip";
const theme = params.get("theme") === "dark" ? "dark" : "light";
const SESSION_ID = "harness12345";

// Stands in for what the server fetched: the link, drawn as a picture.
function photo(url: string): string {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [800, 600];
  const draw = canvas.getContext("2d")!;
  draw.fillStyle = url.includes("one") ? "#7fa3c7" : "#c79a7f";
  draw.fillRect(0, 0, 800, 600);
  draw.fillStyle = "#fff";
  draw.font = "40px Georgia";
  draw.fillText(url, 60, 310);
  return canvas.toDataURL("image/png").split(",")[1]!;
}

const textOf = (content: { type: string; text?: unknown }[] | undefined) =>
  (content ?? []).map((block) => (block.type === "text" ? String(block.text) : "")).join("\n");

export function Harness() {
  const [mode, setMode] = useState<McpUiDisplayMode>("inline");
  const [context, setContext] = useState("");
  const [messages, setMessages] = useState<string[]>([]);
  const [link, setLink] = useState("");
  const [declines, setDeclines] = useState(params.get("send") === "fail");
  const [mount, setMount] = useState(0);
  const frame = useRef<HTMLIFrameElement>(null);
  const declining = useRef(declines);
  declining.current = declines;

  const reload = useCallback(() => setMount((n) => n + 1), []);

  useEffect(() => {
    const iframe = frame.current;
    if (!iframe) return undefined;
    let closed = false;
    const input = FIXTURES[fixture] ?? FIXTURES["trip"]!;
    const host = new AppBridge(
      null,
      { name: "decide-harness", version: "0.1.0" },
      {
        openLinks: {},
        serverTools: {},
        updateModelContext: { text: {}, structuredContent: {} },
        message: { text: {} },
      },
      {
        hostContext: {
          theme,
          platform: "web",
          displayMode: "inline",
          availableDisplayModes: ["inline", "fullscreen"],
        },
      },
    );
    // oxlint-disable-next-line unicorn/prefer-add-event-listener -- AppBridge request handlers are setters
    host.onmessage = async (message) => {
      if (params.get("send") === "slow") await new Promise((done) => setTimeout(done, 1500));
      if (declining.current) return { isError: true };
      setMessages((all) => [...all, textOf(message.content)]);
      return {};
    };
    host.onupdatemodelcontext = async (update) => {
      setContext(textOf(update.content));
      return {};
    };
    host.oncalltool = async ({ name, arguments: args }) =>
      name === "decide-image" && params.get("image") !== "fail"
        ? {
            content: [{ type: "image", mimeType: "image/png", data: photo(String(args?.["url"])) }],
          }
        : { content: [], isError: true };
    host.onopenlink = async ({ url }) => {
      setLink(url);
      return {};
    };
    host.onrequestdisplaymode = async ({ mode: wanted }) => {
      const next: McpUiDisplayMode = wanted === "fullscreen" ? "fullscreen" : "inline";
      setMode(next);
      return { mode: next };
    };
    host.onsizechange = ({ height }) => {
      if (height !== undefined) iframe.style.height = `${Math.ceil(height)}px`;
    };
    host.oninitialized = () => {
      void host.sendToolInput({ arguments: input });
      void host.sendToolResult({
        content: [],
        structuredContent: {
          session_id: SESSION_ID,
          title: input.title,
          total: input.questions.length,
        },
      });
    };

    void (async () => {
      const target = iframe.contentWindow;
      if (!target) return;
      await host.connect(new PostMessageTransport(target, target));
      if (closed) return;
      if (params.get("src") === "dev") {
        iframe.src = "/index.html";
        return;
      }
      const built = await fetch("/dist/index.html");
      iframe.srcdoc = built.ok ? await built.text() : "Run pnpm ui:build first.";
    })();

    return () => {
      closed = true;
      void host.close();
    };
  }, [mount]);

  return (
    <div className="harness" data-theme={theme}>
      <style>{CSS}</style>
      <aside>
        <button type="button" onClick={reload} data-testid="reload">
          Reopen the chat
        </button>
        <button type="button" onClick={() => setDeclines(false)} data-testid="accept">
          Accept messages
        </button>
        <h2>Quiet context</h2>
        <pre data-testid="context">{context}</pre>
        <h2>Messages</h2>
        {messages.map((message, i) => (
          <pre key={i} data-testid="message">
            {message}
          </pre>
        ))}
        <p data-testid="link">{link}</p>
      </aside>
      <iframe
        key={mount}
        ref={frame}
        title="decide"
        sandbox="allow-scripts allow-same-origin"
        className={mode === "fullscreen" ? "wide" : ""}
        data-testid="app"
      />
    </div>
  );
}

const CSS = `
  body { margin: 0; font: 13px/1.45 system-ui, sans-serif; }
  .harness { display: grid; grid-template-columns: 260px minmax(0, 680px); gap: 24px; justify-content: center; align-items: start; min-height: 100vh; padding: 24px; box-sizing: border-box; background: #fff; color: #14161b; }
  .harness[data-theme="dark"] { background: #1b1d22; color: #eef0f4; }
  .harness pre { white-space: pre-wrap; overflow-wrap: anywhere; font: inherit; margin: 0 0 12px; }
  .harness h2 { font-size: 13px; margin: 16px 0 4px; }
  .harness iframe { width: 100%; height: 300px; border: 0; }
  .harness iframe.wide { position: fixed; inset: 0; width: 100vw; height: 100vh !important; }
  @media (max-width: 760px) { .harness { grid-template-columns: minmax(0, 1fr); padding: 8px; } .harness aside { order: 2; } }
`;
