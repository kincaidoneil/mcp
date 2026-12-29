// The one MCP endpoint, at the root: every app that needs no login, behind a
// single connector. An app that does need one keeps its own path, because
// signing in would otherwise be asked of all of them.

import { createMcpHandler } from "mcp-handler";
import { DECIDE_INSTRUCTIONS, registerDecide } from "../decide/_internal/server";
import { PARE_INSTRUCTIONS, registerPare } from "../pare/_internal/server";

const INSTRUCTIONS = [
  "Two apps put the user's decisions on screen one at a time. Use pare for the same question " +
    "over many things, such as which emails to keep. Use decide for different questions.",
  `# decide\n\n${DECIDE_INSTRUCTIONS}`,
  `# pare\n\n${PARE_INSTRUCTIONS}`,
].join("\n\n");

export function createMcpServersHandler() {
  return createMcpHandler(
    (server) => {
      registerDecide(server);
      registerPare(server);
    },
    { serverInfo: { name: "mcp-servers", version: "0.1.0" }, instructions: INSTRUCTIONS },
    { streamableHttpEndpoint: "/", disableSse: true, verboseLogs: false },
  );
}
