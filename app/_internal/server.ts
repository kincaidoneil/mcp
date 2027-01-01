// The one MCP endpoint, at the root: every app that needs no login, behind a
// single connector. An app that does need one keeps its own path, because
// signing in would otherwise be asked of all of them.

import { createMcpHandler } from "mcp-handler";
import { PARE_INSTRUCTIONS, registerPare } from "../pare/_internal/server";

export function createMcpServersHandler() {
  return createMcpHandler(
    (server) => {
      registerPare(server);
    },
    { serverInfo: { name: "mcp-servers", version: "0.1.0" }, instructions: PARE_INSTRUCTIONS },
    { streamableHttpEndpoint: "/", disableSse: true, verboseLogs: false },
  );
}
