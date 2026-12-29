// E2E tests for the MCP apps. Each runs against its own harness (a stand-in
// MCP host) served by a Vite dev server, loading the production single-file
// build the way a real host would.

import { defineConfig, devices } from "@playwright/test";

const apps = [
  {
    name: "pare",
    port: Number(process.env["PARE_UI_PORT"] ?? 5173),
    serve: "pnpm ui:build && pnpm ui:dev",
  },
  {
    name: "decide",
    port: Number(process.env["DECIDE_UI_PORT"] ?? 5174),
    serve: "pnpm decide:build && pnpm decide:dev",
  },
];

export default defineConfig({
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: true,
  forbidOnly: !!process.env["CI"],
  retries: process.env["CI"] ? 2 : 0,
  reporter: process.env["CI"] ? "github" : "list",
  projects: apps.map(({ name, port }) => ({
    name,
    testDir: `app/${name}/_internal/ui/e2e`,
    use: {
      ...devices["Desktop Chrome"],
      baseURL: `http://localhost:${port}`,
      viewport: { width: 1000, height: 820 },
      trace: "retain-on-failure" as const,
    },
  })),
  webServer: apps.map(({ port, serve }) => ({
    command: serve,
    url: `http://localhost:${port}/harness.html`,
    reuseExistingServer: !process.env["CI"],
    timeout: 120_000,
  })),
});
