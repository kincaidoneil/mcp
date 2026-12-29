# mcp-servers

> Kincaid's custom MCP servers

One Next.js app that hosts several MCP servers, each at its own path:

| Server            | Path      | What it does                                    | Auth  |
| :---------------- | :-------- | :---------------------------------------------- | :---- |
| [Pare](#pare)     | `/pare`   | Sort a list one card at a time, inside the chat | None  |
| [Notion](#notion) | `/notion` | Query Notion databases and saved views          | OAuth |

## Pare

Card-stack triage for the decisions an agent should not make alone: which newsletters to unsubscribe from, which tasks to drop, which files to archive. The agent opens a session with the items, the user works through them one card at a time in an [MCP App](https://github.com/modelcontextprotocol/ext-apps) inside the chat, and the decisions come back as a message with item ids and notes.

| Tool         | Description                                                                                 |
| :----------- | :------------------------------------------------------------------------------------------ |
| `pare-start` | Open a session in the app from a list of items and per-session action labels, or reopen one |

Every session has two primary actions with fixed ids, `keep` (right) and `dispose` (left), whose labels the agent sets per task ("Stay subscribed" / "Unsubscribe"), plus up to four extra actions for a third bucket (Snooze, Delegate). A label is all the agent sets: tooltips name the keyboard key and never carry session text, so a control reads the same everywhere. Each card carries a title, a subtitle for the source, a plain-text body, up to three label/value facts, a web link, and the agent's suggestion with a reason.

In the app:

| Input                          | Effect                                |
| :----------------------------- | :------------------------------------ |
| `→` or `Enter`, or swipe right | Keep                                  |
| `←`, or swipe left             | Dispose                               |
| `1` to `4`                     | Extra actions                         |
| `↓`                            | Later: move to the bottom of the deck |
| `⌘Z`                           | Undo                                  |
| Typing                         | Write a note on the card              |

With text in the note, hold `⌘` with the same keys. A blue sparkle marks the action the agent suggests. A card shows at most four lines of body and never expands.

The server holds nothing. After every decision the app updates the model's context with the whole list so far (quietly, without triggering a reply) and caches the session in browser storage, so a re-render of the conversation picks up where the user stopped. The summary screen sends the full list to the chat as a message. To continue in a later conversation, the agent calls `pare-start` again with the same items, the `session_id`, and the decisions from its context.

#### Setup

Add `<PUBLIC_BASE_URL>/pare` to the agent. No credentials, no environment variables. Claude.ai, Claude Desktop, and ChatGPT render MCP Apps.

#### Developing the UI

The app is a React single-file build under [`app/pare/_internal/ui/`](./app/pare/_internal/ui/), served by the MCP server as the resource `ui://pare/app.html`.

```bash
pnpm ui:dev     # harness at localhost:5173/harness.html: a stand-in host with fixtures, theme toggle, and what the model would see
pnpm ui:build   # writes app/pare/_internal/ui/dist/index.html (pnpm build runs this first)
pnpm test:e2e   # Playwright against the harness, using the built file the way a real host does
pnpm smoke:pare # the tool and the resource over HTTP against a running server
```

## Notion

When this was built, the official Notion MCP offered its database query tools only on Business plans. This MCP server reimplements them, running alongside the official MCP (which exposes CRUD and search).

| Tool                         | Description                                                 |
| :--------------------------- | :---------------------------------------------------------- |
| `notion-query-data-source`   | Query a database with a filter, sorts, and pagination       |
| `notion-query-database-view` | Query a saved view, applying its configured filter and sort |

#### Setup

1. **[Create a Notion integration](https://www.notion.so/profile/integrations).** Enable capabilities **Read content** and **User information including email addresses**. Add redirect URI `<PUBLIC_BASE_URL>/notion/oauth/notion-callback`. Then on the deployment, set:

   | Environment variable           | Value                                              |
   | :----------------------------- | :------------------------------------------------- |
   | `NOTION_OAUTH_CLIENT_ID`       | From the integration                               |
   | `NOTION_OAUTH_CLIENT_SECRET`   | From the integration                               |
   | `ALLOWED_NOTION_EMAILS`        | Comma-separated workspace-owner emails (preferred) |
   | `ALLOWED_NOTION_WORKSPACE_IDS` | Comma-separated workspace UUIDs (fallback)         |

2. **Connect the MCP.** Add `<PUBLIC_BASE_URL>/notion` to the agent, e.g. Claude.ai. Walk through OAuth, pick an account, and connect.

## Architecture

```mermaid
flowchart LR
    client["Claude.ai / ChatGPT"]
    bridge["mcp-servers · Vercel"]
    notion["Notion"]

    client -->|"DCR · OAuth 2.1 · PKCE"| bridge
    client <-->|"pare app · MCP Apps, no auth"| bridge
    bridge -->|"upstream OAuth"| notion
    notion -.->|"allowlist check on callback"| bridge
```

Notion's endpoint is its own OAuth authorization server (shared code in [`lib/oauth-as/`](./lib/oauth-as/)): it issues the tokens clients use and brokers the upstream OAuth flow underneath. Pare touches no upstream and no user data, so it has no auth.

It holds no state: auth codes and access/refresh tokens are self-contained [`jose`](https://github.com/panva/jose) JWTs, so the server needs no database or key-value store. To revoke all issued tokens, rotate `JWT_SIGNING_KEY`.

## Deployment

Deploy the Next.js app (e.g. on Vercel), configuring these environment variables:

| Environment variable | Value                                      |
| :------------------- | :----------------------------------------- |
| `PUBLIC_BASE_URL`    | Deployment apex, no path or trailing slash |
| `JWT_SIGNING_KEY`    | `openssl rand -base64 32`                  |

Pushing to `main` deploys to production. Check it afterwards with `PARE_BASE_URL=https://<deployment> pnpm smoke:pare`.

## Adding a server

1. Add `app/<name>/route.ts`, exporting `GET`, `POST` and `DELETE` from an `mcp-handler` handler with `streamableHttpEndpoint: "/<name>"`. Keep the rest in `app/<name>/_internal/`.
2. If it needs auth, use [`lib/oauth-as/`](./lib/oauth-as/) the way [`app/notion/`](./app/notion/) does. If it needs none, copy the wiring in [`app/pare/`](./app/pare/).
3. If it has a UI, build it to one HTML file and add that file to `outputFileTracingIncludes` in [`next.config.ts`](./next.config.ts), so Vercel ships it with the route.

## Local development

```bash
pnpm install
cp .env.example .env   # fill in
pnpm dev               # localhost:3000/pare and /notion
```

`pnpm test` (vitest), `test:e2e` (Playwright, pare UI), `typecheck`, `lint` (oxlint), `format` (oxfmt), `build`

Drive OAuth locally with `@modelcontextprotocol/inspector`. Notion needs an HTTPS redirect URI, so use ngrok or a preview deploy for the full handshake.

## Note on OAuth phishing

Dynamic client registration lets anyone register a `client_id` for any `redirect_uri`. An attacker may trick users into opening an authorization link and approving, gaining access to the upstream provider.

To blunt this, we render an interstitial consent screen that prominently displays the _registrable domain_ (eTLD+1) of the site requesting access, so `claude.ai.evil.com` shows as `evil.com` rather than `claude.ai`. It also rejects internationalized domains outright, failing closed on homographs like `clаude.ai` (which could be confused with the legitimate `claude.ai`).
