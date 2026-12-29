import { describe, expect, test } from "vitest";
import { buildSession, type AskInput, type Session } from "../schema";
import { contextUpdate, resultsMessage } from "../ui/src/messages";
import * as S from "../ui/src/state";

const options = [{ label: "Keep" }, { label: "Drop" }];
const build = (input: AskInput) => buildSession(input, "abcdefghjkmn");
const at = (n: number) => new Date(Date.UTC(2026, 0, 1, 0, 0, n)).toISOString();
const pick = (s: Session, id: string, label: string, text = "", n = Number(id)) =>
  S.answer(s, id, { choices: [label], text }, at(n));

const mixed = () =>
  build({ title: "Setup", questions: [{ ask: "Keep it?", options }, { ask: "Name?" }] });

describe("the message to the chat", () => {
  test("reads as questions and answers, with context and what was skipped", () => {
    const s = S.finish(pick(mixed(), "1", "Keep", "until May"));
    expect(resultsMessage(s)).toBe(
      "Setup\n\nKeep it?\nKeep\nContext: until May\n\nSkipped (1)\n- Name?",
    );
  });

  test("after that, holds only what is new", () => {
    let s = S.finish(pick(mixed(), "1", "Keep"));
    s = S.markSent(s, s);
    const changed = pick(S.visit(s, "1"), "1", "Drop", "", 9);
    expect(resultsMessage(changed)).toBe("Changed: Setup\n\nKeep it?\nDrop");
    const more = S.answer(s, "2", { choices: [], text: "Ada" }, at(9));
    expect(resultsMessage(more)).toBe("More answers: Setup\n\nName?\nAda");
  });

  test("groups the same call over many things by answer", () => {
    let s = build({ title: "Mail", options, questions: ["A", "B", "C"].map((ask) => ({ ask })) });
    s = pick(pick(pick(s, "1", "Drop"), "2", "Keep", "Sundays only"), "3", "Drop");
    expect(resultsMessage(s)).toBe("Mail\n\nKeep (1)\n- B: Sundays only\n\nDrop (2)\n- A\n- C");
  });

  test("at the largest size, every answer arrives and only the writing is cut", () => {
    const questions = Array.from({ length: 200 }, (_, i) => ({ ask: `Item ${i + 1}` }));
    let s = build({ title: "Big", options, questions });
    for (const { id } of s.questions) s = pick(s, id, "Drop", "x".repeat(2000));
    const text = resultsMessage(s);
    expect(text).toContain("- Item 1:");
    expect(text).toContain("- Item 200:");
    expect(text.length).toBeLessThan(50_000);
  });
});

describe("the quiet context", () => {
  test("carries the answers until they are sent, then stops repeating them", () => {
    const s = S.finish(pick(mixed(), "1", "Keep"));
    expect(contextUpdate(s).text).toContain("Keep it?\nKeep");
    expect(contextUpdate(S.markSent(s, s)).text).toBe('Decide, "Setup": 1 of 2 answered.');
  });
});
