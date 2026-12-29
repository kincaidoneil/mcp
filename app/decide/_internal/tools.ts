// decide-ask is the tool the model sees. It opens the app with a set of
// questions; after that the app talks to the model directly (quiet context
// updates, one message). decide-image is for the app alone.

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerAppTool } from "@modelcontextprotocol/ext-apps/server";
import { z } from "zod";
import { fetchImage } from "./images";
import { AskInputBaseSchema, AskInputSchema, AskResultSchema, type AskResult } from "./schema";

export const APP_RESOURCE_URI = "ui://decide/app.html";

// What the model reads when it is choosing a tool. It has to work without the
// server instructions, which hosts may drop.
const ASK_DESCRIPTION =
  "Ask the user to make several decisions, shown one at a time. Bandwidth is limited and it is " +
  "hard to see what matters in a wall of text, so make each decision bite-sized. Use it whenever " +
  "you have two or more questions that are the user's to answer, or the same quick call to make " +
  "over many things (then set options once, for the whole session).\n\n" +
  "Before calling, prioritize. Work out the next action and what blocks it. Ask only what blocks " +
  "something; if a sensible default works, use it and do not ask. Put the question that unblocks " +
  "the most first. Give only the context that could change the answer.\n\n" +
  "The user picks an option, writes their own answer, or adds context to a pick. After every " +
  "answer the app quietly updates your context. When they finish, all the answers arrive as one " +
  "message, and a change made later arrives as another. Wait for that message; do not repeat the " +
  "questions in the chat.";

const ID_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

export function newSessionId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (byte) => ID_ALPHABET[byte % ID_ALPHABET.length]).join("");
}

export function registerTools(server: McpServer) {
  registerAppTool(
    server,
    "decide-ask",
    {
      title: "Ask for decisions, one at a time",
      description: ASK_DESCRIPTION,
      inputSchema: AskInputBaseSchema.shape,
      outputSchema: AskResultSchema.shape,
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      _meta: { ui: { resourceUri: APP_RESOURCE_URI } },
    },
    async (input) => {
      const parsed = AskInputSchema.safeParse(input);
      if (!parsed.success) {
        const text = `Invalid decide-ask input:\n${z.prettifyError(parsed.error)}`;
        return { content: [{ type: "text", text }], isError: true };
      }
      const result: AskResult = {
        session_id: newSessionId(),
        title: parsed.data.title,
        total: parsed.data.questions.length,
      };
      const text =
        `The user now has ${result.total} question(s) on "${result.title}" in front of them. ` +
        "Their answers will arrive as a message. End your turn without repeating the questions.";
      return { content: [{ type: "text", text }], structuredContent: result };
    },
  );

  registerAppTool(
    server,
    "decide-image",
    {
      title: "Load an image",
      description: "Loads an image from the web for the decide app.",
      inputSchema: { url: z.string().max(4000) },
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
      _meta: { ui: { resourceUri: APP_RESOURCE_URI, visibility: ["app"] } },
    },
    async ({ url }) => {
      try {
        const data = (await fetchImage(url)).toString("base64");
        return { content: [{ type: "image", data, mimeType: "image/webp" }] };
      } catch {
        // Why it failed could tell a stranger about the network; the app only
        // needs to know that it did.
        return { content: [{ type: "text", text: "Could not load this image." }], isError: true };
      }
    },
  );
}
