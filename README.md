# Decide and Pare

Two apps that let you answer your AI agent by tapping instead of typing. They open right inside the chat, in Claude, ChatGPT and others.

## Decide

Planning a trip, your agent needs to know six things, so it sends six questions in one long message. With Decide it shows you one at a time, with what you need to answer it and nothing else.

<img src="docs/decide.png" width="640" alt="Decide asking: Which flight home? A small table compares two fares. Under it are two answers and a field for writing something else">

Tap an answer, write your own, or add a note to your pick. When you're done, it gets all your answers in one message and carries on.

## Pare

You have 60 newsletters, and only you know which ones you still want. Pare deals them out like a deck of cards. Swipe right to keep one, left to unsubscribe.

<img src="docs/pare.png" width="640" alt="Pare showing one newsletter on a card, with an Unsubscribe button on the left and a Stay subscribed button on the right">

It works for old tasks, files, or any other pile that needs the same quick call on each thing. Stop whenever you like, and your agent takes it from there.

## Add them to your chat

One address gets you both. They're free, and there's no account to make.

```
https://mcp.kincaidoneil.com
```

**Claude:** go to [Customize > Connectors](https://claude.ai/customize/connectors), choose **Add**, then **Add custom connector**, and paste the address.

**ChatGPT:** on the web, go to **Plugins**, choose **+**, then **Add custom MCP server**. Paste the address and pick **No authentication**. Not every plan allows custom servers.

**Anything else:** they work in any chat that supports [MCP Apps](https://modelcontextprotocol.io/extensions/apps/overview).

Then try one:

> Help me plan a weekend in Montreal. Use Decide to ask me what you need to know.

> Go through my open tasks and use Pare to ask me which ones to drop.

The server doesn't save your questions or your answers.
