import { readFile } from "node:fs/promises";
import { createMcpHandler } from "mcp-handler";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerAppResource, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import { uiHtmlPath } from "./config";
import { APP_RESOURCE_URI, registerTools } from "./tools";

// The built app is one self-contained HTML file, read once per process: it
// only changes with a deploy.
let html: Promise<string> | null = null;

function readAppHtml(): Promise<string> {
  const path = uiHtmlPath();
  html ??= readFile(path, "utf8").catch((cause: unknown) => {
    html = null;
    throw new Error(`decide app not found at ${path}; run \`pnpm ui:build\` first`, { cause });
  });
  return html;
}

export function resetHtmlForTesting() {
  html = null;
}

export function registerDecide(server: McpServer) {
  registerTools(server);
  // Hosts read `_meta.ui` from the content item first and the listing second,
  // so both carry it.
  const meta = { ui: { prefersBorder: false } };
  registerAppResource(
    server,
    "Decide",
    APP_RESOURCE_URI,
    { description: "Shows a session's decisions one at a time.", _meta: meta },
    async () => ({
      contents: [
        {
          uri: APP_RESOURCE_URI,
          mimeType: RESOURCE_MIME_TYPE,
          text: await readAppHtml(),
          _meta: meta,
        },
      ],
    }),
  );
}

const INSTRUCTIONS =
  "decide shows the user one decision at a time instead of a list of questions in the chat. " +
  "Whenever you have two or more questions that are theirs to answer, use it without asking " +
  "first. For a single question, just ask in the chat.";

// The Streamable HTTP MCP handler at /decide. Public: it keeps nothing about
// anyone, so there is nobody to identify.
export function createDecideMcpHandler() {
  return createMcpHandler(
    registerDecide,
    { serverInfo: { name: "decide", version: "0.1.0" }, instructions: INSTRUCTIONS },
    { streamableHttpEndpoint: "/decide", disableSse: true, verboseLogs: false },
  );
}
