// Sessions for the harness and the browser tests.

import type { AskInput } from "../../schema";

const trip: AskInput = {
  title: "Trip home",
  questions: [
    {
      ask: "Which flight home?",
      why: "Fares usually go up inside a week, so this one first.",
      suggest: ["Saturday morning"],
      options: [
        { label: "Saturday morning", detail: "Lands 11:40. Leaves the whole weekend." },
        { label: "Sunday night", detail: "$90 cheaper, but lands after midnight." },
      ],
      context: [
        {
          type: "table",
          columns: ["", "Saturday", "Sunday"],
          rows: [
            ["Fare", "$240", "$150"],
            ["Airport", "LaGuardia", "Newark"],
          ],
        },
        {
          type: "quote",
          from: "Sam, Tuesday",
          text: "I can grab you Saturday if you land by noon.",
        },
        { type: "facts", items: [{ label: "Bag", value: "Included" }] },
      ],
      links: [{ label: "Fare page", url: "https://example.com/fares" }],
    },
    {
      ask: "What should I pack for you?",
      multiple: true,
      suggest: ["Running shoes", "Laptop"],
      options: [{ label: "Running shoes" }, { label: "Laptop" }, { label: "Suit" }],
    },
    { ask: "What do you want to tell Sam?", why: "I'll send it once you approve it." },
  ],
};

const senders = [
  "Morning Brew",
  "The Hustle",
  "Stratechery",
  "Dense Discovery",
  "Product Hunt Daily",
  "TLDR",
  "Strava monthly recap",
  "Uniqlo",
  "NYRR",
  "Substack digest",
];
const newsletters: AskInput = {
  title: "Newsletters",
  options: [{ label: "Keep" }, { label: "Unsubscribe" }],
  questions: senders.map((ask, i) => ({
    ask,
    why: `${(i * 7) % 11} opened of the last 20.`,
    suggest: i % 3 === 1 ? ["Unsubscribe"] : [],
  })),
};

const single: AskInput = {
  title: "Deploy",
  questions: [
    {
      ask: "Ship it now?",
      options: [{ label: "Yes" }, { label: "Wait for Monday" }],
      context: [
        { type: "text", text: "Tests pass on `main`. The **migration** can't be undone." },
        { type: "code", text: "alter table users drop column legacy_id;" },
      ],
    },
  ],
};

const poster = (ground: string, ink: string, shape: string) =>
  `<svg viewBox="0 0 400 300"><rect width="400" height="300" fill="${ground}"/>${shape}` +
  `<text x="32" y="260" font-family="Georgia" font-size="34" fill="${ink}">Winter run</text></svg>`;

const design: AskInput = {
  title: "Poster",
  questions: [
    {
      ask: "Which poster?",
      options: [
        {
          label: "Moon",
          image: {
            src: poster("#1d2540", "#f4efe2", '<circle cx="290" cy="105" r="62" fill="#f4d58d"/>'),
            alt: "A yellow moon on dark blue",
          },
        },
        {
          label: "Hills",
          image: {
            src: poster(
              "#eef3ee",
              "#22402f",
              '<path d="M0 210 Q110 90 220 190 T400 150 V300 H0Z" fill="#a9cdb4"/>',
            ),
            alt: "Pale green hills",
          },
        },
      ],
    },
    {
      ask: "Use this photo?",
      options: [{ label: "Yes" }, { label: "No" }],
      context: [
        {
          type: "images",
          items: [
            { src: "https://example.com/one.jpg", alt: "The start line", caption: "Start" },
            { src: "https://example.com/two.jpg", alt: "The finish line", caption: "Finish" },
          ],
        },
      ],
    },
  ],
};

export const FIXTURES: Record<string, AskInput> = { trip, newsletters, single, design };
