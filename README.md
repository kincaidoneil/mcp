# mcp-servers

> Kincaid's custom MCP servers

One Next.js app that hosts several MCP servers, each at its own path:

| Server        | Path    | What it does                                    | Auth |
| :------------ | :------ | :---------------------------------------------- | :--- |
| [Pare](#pare) | `/pare` | Sort a list one card at a time, inside the chat | None |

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

## Architecture

Each server is a route in one Next.js app on Vercel, and none of them stores anything. Pare touches no upstream and no user data, so it has no auth.

[`lib/oauth-as/`](./lib/oauth-as/) is shared code for servers that do need auth. No server uses it today. It makes an MCP endpoint its own OAuth authorization server, which issues the tokens clients use and brokers an upstream OAuth flow or collects an API key underneath. Auth codes and tokens are self-contained [`jose`](https://github.com/panva/jose) JWTs, so it needs no database, and rotating `JWT_SIGNING_KEY` revokes them all.

## Deployment

Deploy the Next.js app (e.g. on Vercel). Pare needs no environment variables. A server that uses `lib/oauth-as/` needs these:

| Environment variable | Value                                      |
| :------------------- | :----------------------------------------- |
| `PUBLIC_BASE_URL`    | Deployment apex, no path or trailing slash |
| `JWT_SIGNING_KEY`    | `openssl rand -base64 32`                  |

Pushing to `main` deploys to production. Check it afterwards with `PARE_BASE_URL=https://<deployment> pnpm smoke:pare`.

## Adding a server

1. Add `app/<name>/route.ts`, exporting `GET`, `POST` and `DELETE` from an `mcp-handler` handler with `streamableHttpEndpoint: "/<name>"`. Keep the rest in `app/<name>/_internal/`.
2. If it needs auth, use [`lib/oauth-as/`](./lib/oauth-as/); the removed Notion server is a full example, at [`app/notion/` in an earlier commit](https://github.com/kincaidoneil/mcp-servers/tree/f350148d8e366d9cb917d0f368d63dde24adaf88/app/notion). If it needs none, copy the wiring in [`app/pare/`](./app/pare/).
3. If it has a UI, build it to one HTML file and add that file to `outputFileTracingIncludes` in [`next.config.ts`](./next.config.ts), so Vercel ships it with the route.

## Local development

```bash
pnpm install
pnpm dev               # localhost:3000/pare
```

`pnpm test` (vitest), `test:e2e` (Playwright, pare UI), `typecheck`, `lint` (oxlint), `format` (oxfmt), `build`

## Note on OAuth phishing

Dynamic client registration lets anyone register a `client_id` for any `redirect_uri`. An attacker may trick users into opening an authorization link and approving, gaining access to the upstream provider.

To blunt this, [`lib/consent.tsx`](./lib/consent.tsx) renders an interstitial consent screen that prominently displays the _registrable domain_ (eTLD+1) of the site requesting access, so `claude.ai.evil.com` shows as `evil.com` rather than `claude.ai`. It also rejects internationalized domains outright, failing closed on homographs like `clаude.ai` (which could be confused with the legitimate `claude.ai`).
