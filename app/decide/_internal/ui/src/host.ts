// Everything the app asks of the MCP host, behind one interface so the UI
// never touches the `App` protocol object directly.

import { createContext, useContext } from "react";
import type { App, McpUiDisplayMode, McpUiHostContext } from "@modelcontextprotocol/ext-apps";

export type HostResult<T> = { ok: true; value: T } | { ok: false; message: string };

export interface HostBridge {
  // Posts as the user and triggers a reply.
  sendMessage(text: string): Promise<HostResult<void>>;
  // Quiet: replaces the previous update, read on the model's next turn. Hosts
  // without the capability are skipped silently.
  updateModelContext(text: string, structured: Record<string, unknown>): Promise<void>;
  openLink(url: string): Promise<void>;
  // Fetched by the server, since the sandbox blocks images from the web.
  loadImage(url: string): Promise<string>;
  requestDisplayMode(mode: McpUiDisplayMode): Promise<McpUiDisplayMode>;
  context(): McpUiHostContext | undefined;
  canSendMessage(): boolean;
  availableDisplayModes(): McpUiDisplayMode[];
}

export const HostContext = createContext<HostBridge | null>(null);

export function useHost(): HostBridge {
  const host = useContext(HostContext);
  if (!host) throw new Error("no host");
  return host;
}

export function createHostBridge(app: App): HostBridge {
  // Kept, so going back to a question shows its images at once.
  const images = new Map<string, Promise<string>>();
  const capabilities = () => app.getHostCapabilities();
  const supportsStructured = () =>
    capabilities()?.updateModelContext?.structuredContent !== undefined;

  return {
    async sendMessage(text) {
      if (capabilities()?.message === undefined) {
        return { ok: false, message: "This host cannot receive messages from apps." };
      }
      try {
        const result = await app.sendMessage({ role: "user", content: [{ type: "text", text }] });
        return result.isError
          ? { ok: false, message: "The host declined the message." }
          : { ok: true, value: undefined };
      } catch (error) {
        return { ok: false, message: describe(error) };
      }
    },
    async updateModelContext(text, structured) {
      if (capabilities()?.updateModelContext === undefined) return;
      try {
        await app.updateModelContext({
          content: [{ type: "text", text }],
          ...(supportsStructured() ? { structuredContent: structured } : {}),
        });
      } catch {
        // Advisory. The final message carries everything anyway.
      }
    },
    async openLink(url) {
      if (capabilities()?.openLinks === undefined) {
        window.open(url, "_blank", "noopener,noreferrer");
        return;
      }
      await app.openLink({ url }).catch(() => undefined);
    },
    loadImage(url) {
      const known = images.get(url);
      if (known) return known;
      const loading = app
        .callServerTool({ name: "decide-image", arguments: { url } })
        .then(({ content, isError }) => {
          const image = content.find((block) => block.type === "image");
          if (isError || !image) throw new Error("could not load the image");
          return `data:${image.mimeType};base64,${image.data}`;
        });
      images.set(url, loading);
      // A failure is not kept: coming back to the question tries again.
      loading.catch(() => images.delete(url));
      return loading;
    },
    async requestDisplayMode(mode) {
      try {
        const result = await app.requestDisplayMode({ mode });
        return result.mode;
      } catch {
        return app.getHostContext()?.displayMode ?? "inline";
      }
    },
    context: () => app.getHostContext(),
    canSendMessage: () => capabilities()?.message !== undefined,
    availableDisplayModes: () => app.getHostContext()?.availableDisplayModes ?? ["inline"],
  };
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
