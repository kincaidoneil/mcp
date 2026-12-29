// The root endpoint over HTTP, the way a connector reaches it.

import { describe, expect, test } from "vitest";
import { createMcpServersHandler } from "../server";

async function call(method: string, params: Record<string, unknown> = {}) {
  const response = await createMcpServersHandler()(
    new Request("https://mcp.example.com/", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    }),
  );
  expect(response.status).toBe(200);
  const body = await response.text();
  return JSON.parse(body.replace(/^[\s\S]*?data: /, "")).result;
}

describe("the root endpoint", () => {
  test("serves every app's tools, each opening its own app", async () => {
    const { tools } = await call("tools/list");
    expect(tools).toMatchObject([
      { name: "decide-ask", _meta: { ui: { resourceUri: "ui://decide/app.html" } } },
      { name: "decide-image" },
      { name: "pare-start", _meta: { ui: { resourceUri: "ui://pare/app.html" } } },
    ]);
  });

  test("tells the model which app is for what", async () => {
    const { instructions } = await call("initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "test", version: "test" },
    });
    expect(instructions).toContain("Use decide for different questions");
  });

  test("runs a tool", async () => {
    const result = await call("tools/call", {
      name: "decide-ask",
      arguments: { title: "T", questions: [{ ask: "One?" }] },
    });
    expect(result.structuredContent).toMatchObject({ title: "T", total: 1 });
  });
});
