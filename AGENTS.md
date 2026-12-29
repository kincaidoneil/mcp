# mcp-servers

MCP apps that put decisions on screen one at a time, inside the chat. One Next.js app on Vercel, and one connector for everything.

`README.md` is for people who might use the apps. Keep it to what they do and how to add them. Anything about working on the code goes here.

- `app/_internal/server.ts` registers every app's tools on one MCP server, at `/`. Its instructions tell the model which app is for what: Pare for the same question over many things, Decide for different questions.
- `app/<name>/_internal/` holds an app. `schema.ts` is the contract between its server and its UI.
- Nothing is stored on the server, so there is no login.

## Commands

```bash
pnpm install
pnpm dev          # the server, at localhost:3000
pnpm ui:dev       # Pare in a stand-in chat, at localhost:5173/harness.html
pnpm decide:dev   # Decide in a stand-in chat, at localhost:5174/harness.html
pnpm test         # unit tests
pnpm test:e2e     # browser tests for both apps, against the built files
pnpm build        # both UIs, then Next.js
```

Before pushing, run `pnpm typecheck`, `lint`, `format`, `test` and `test:e2e`. Pushing to `main` deploys to production. Check it afterwards with `PARE_BASE_URL=https://mcp.kincaidoneil.com pnpm smoke:pare`.

## Adding an app

1. Put it in `app/<name>/_internal/`, export a function that registers its tools, and call that in `app/_internal/server.ts`. Add a line to the instructions there about when to use it.
2. Build its UI to `app/<name>/_internal/ui/dist/index.html`. `next.config.ts` ships that with the root route.
3. If it needs a login, give it its own route (`app/<name>/route.ts`) and its own line in `next.config.ts`, so that signing in is not asked of the other apps. Use `lib/oauth-as/`, below.

# Decide

Different questions, one at a time. `decide-ask` opens the app. After every answer the app quietly updates the model's context. The answers go to the chat as one message, two seconds after the last one so a slip can be undone. Don't send them one by one: each message starts a reply, and that scrolls the app away.

Keep the screen to the decision. Anything else has to earn its place, and goes in the one quiet row under it.

- The rules for moving between questions are pure functions in `ui/src/state.ts`. Test them there.
- For a new kind of context, add a schema to `BlockSchema` in `schema.ts` and a case to `ui/src/components/Context.tsx`.
- A chat's sandbox blocks images from the web, so the app gets them through `decide-image`, which is hidden from the model. That endpoint is public. Keep `images.ts` to https links on public addresses, and to pictures it has redrawn.
- In the harness, `?fixture=` picks a session, and `?send=fail|slow` and `?image=fail` make the chat misbehave.

# Pare

The same quick question over many things, one card at a time. `pare-start` opens a session with two actions, `keep` (right) and `dispose` (left), whose labels the agent sets, plus up to four extra ones. Tooltips name the key and never carry session text. A card shows at most four lines of body and never expands.

After every decision the app quietly updates the model's context with the whole list so far, and caches the session in the browser. The summary screen sends the list to the chat. To continue in a later conversation, the agent calls `pare-start` again with the same items, the `session_id`, and the decisions from its context.

`app/pare/` is a bridge like the others plus a UI. The contract between server and UI is `app/pare/_internal/schema.ts`; both sides parse with it, so change it there and nowhere else. The UI lives in `app/pare/_internal/ui/` (Vite, React, `motion`, plain CSS in `src/styles.css`) and builds to one HTML file that the server reads at `resources/read` time.

Work on the UI in the harness, not in Claude: `pnpm ui:dev`, then open `localhost:5173/harness.html`. `?src=dev` hot-reloads the source; the default `src=dist` loads the built file through `srcdoc` the way a host does, and is what `pnpm test:e2e` uses (it builds first). The harness replays `pare-start` and shows what the model would see: the latest context update and any chat messages. "Reopen from context" clears the browser cache and re-sends the decisions from that update, which is what a model does in a new conversation. `?src=<path>` loads any built HTML under the UI folder (e.g. `src=variants/x` loads `variants/x.html`) for side-by-side comparison. `?send=fail` makes the host decline the final message, which is how the app is checked for what it claims after a hand-off that did not land. Keyboard events from the Claude Code browser tool land on the harness page, not the iframe; dispatch them with `javascript_tool` or use Playwright.

`pnpm smoke:pare` exercises the real server over HTTP (the tool and the resource read); run it after touching tool wiring.

# Servers that need a login

`lib/oauth-as/` makes an MCP endpoint its own OAuth authorization server: it issues the tokens clients use, and brokers an upstream OAuth flow or collects an API key underneath. No server uses it today. The removed Notion server is a full example, at [`app/notion/` in an earlier commit](https://github.com/kincaidoneil/mcp-servers/tree/f350148d8e366d9cb917d0f368d63dde24adaf88/app/notion).

Codes and tokens are self-contained `jose` JWTs, so there is no database, and rotating `JWT_SIGNING_KEY` revokes them all. It needs two environment variables:

- `PUBLIC_BASE_URL`: the deployment's address, with no path or trailing slash
- `JWT_SIGNING_KEY`: from `openssl rand -base64 32`

Dynamic client registration lets anyone register a client for any `redirect_uri`, so an attacker could trick someone into approving access to the upstream provider. To blunt that, `lib/consent.tsx` shows a consent screen with the registrable domain of the site asking, so `claude.ai.evil.com` shows as `evil.com`. It refuses internationalized domains outright, because `claude.ai` spelled with a Cyrillic letter looks like the real one.
