// Drives the tool and the resource through a real MCP client.

import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { SESSION_ID_PATTERN } from "../schema";
import { registerDecide, resetHtmlForTesting } from "../server";

afterEach(() => {
  vi.unstubAllEnvs();
  resetHtmlForTesting();
});

async function connect() {
  const server = new McpServer({ name: "decide", version: "test" });
  registerDecide(server);
  const [ours, theirs] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "test", version: "test" });
  await Promise.all([server.connect(theirs), client.connect(ours)]);
  return client;
}

const options = [{ label: "Yes" }, { label: "No" }];
const ask = async (args: Record<string, unknown>) => {
  const client = await connect();
  const result = await client.callTool({ name: "decide-ask", arguments: args });
  return { result, text: JSON.stringify(result.content) };
};

describe("decide-ask", () => {
  test("is the one tool the model sees, and it opens the app", async () => {
    const { tools } = await (await connect()).listTools();
    expect(tools).toMatchObject([
      { name: "decide-ask", _meta: { ui: { resourceUri: "ui://decide/app.html" } } },
      { name: "decide-image", _meta: { ui: { visibility: ["app"] } } },
    ]);
  });

  test("starts a session", async () => {
    const { result } = await ask({ title: "T", questions: [{ ask: "One?", options }] });
    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({
      session_id: expect.stringMatching(SESSION_ID_PATTERN),
      title: "T",
      total: 1,
    });
  });

  test.each([
    ["a question asked twice", [{ ask: "One?" }, { ask: "One?" }], "asked twice"],
    ["a repeated option", [{ ask: "One?", options: [options[0], options[0]] }], "repeated"],
    [
      "a suggestion that is no option",
      [{ ask: "One?", options, suggest: ["Maybe"] }],
      "not one of the options",
    ],
    ["multiple without options", [{ ask: "One?", multiple: true }], "needs options"],
  ])("rejects %s and says why", async (_name, questions, why) => {
    const { result, text } = await ask({ title: "T", questions });
    expect(result.isError).toBe(true);
    expect(text).toContain(why);
  });

  test("rejects links that are not https", async () => {
    const links = [{ label: "x", url: "javascript:alert(1)" }];
    const { result } = await ask({ title: "T", questions: [{ ask: "One?", links }] });
    expect(result.isError).toBe(true);
  });
});

const withImage = (src: string) =>
  ask({
    title: "T",
    questions: [
      { ask: "One?", options: [{ label: "A", image: { src, alt: "a" } }, { label: "B" }] },
    ],
  });

describe("images in a question", () => {
  test.each(["https://example.com/a.png", "data:image/png;base64,AAAA", "<svg></svg>"])(
    "takes %s",
    async (src) => expect((await withImage(src)).result.isError).toBeFalsy(),
  );
  test.each(["http://example.com/a.png", "file:///etc/passwd", "data:text/html,hi"])(
    "refuses %s",
    async (src) => expect((await withImage(src)).result.isError).toBe(true),
  );

  test("a failed fetch says nothing about why", async () => {
    const client = await connect();
    const result = await client.callTool({
      name: "decide-image",
      arguments: { url: "https://localhost/a.png" },
    });
    expect(result).toMatchObject({
      isError: true,
      content: [{ type: "text", text: "Could not load this image." }],
    });
  });
});

const read = async () => (await connect()).readResource({ uri: "ui://decide/app.html" });

describe("the app resource", () => {
  test("serves the built file", async () => {
    const file = path.join(await mkdtemp(path.join(os.tmpdir(), "decide-")), "index.html");
    await writeFile(file, "<!doctype html>app");
    vi.stubEnv("DECIDE_UI_HTML_PATH", file);
    const { contents } = await read();
    expect(contents[0]).toMatchObject({
      mimeType: "text/html;profile=mcp-app",
      text: "<!doctype html>app",
    });
  });

  test("says what to run when it was never built", async () => {
    vi.stubEnv("DECIDE_UI_HTML_PATH", "/nowhere/index.html");
    await expect(read()).rejects.toThrow("pnpm ui:build");
  });
});
