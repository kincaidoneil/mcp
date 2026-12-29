import { describe, expect, test } from "vitest";
import { buildSession, type Session } from "../schema";
import * as S from "../ui/src/state";

const options = [{ label: "Yes" }, { label: "No" }];
const start = (n = 3): Session =>
  buildSession(
    { title: "T", questions: Array.from({ length: n }, (_, i) => ({ ask: `Q${i + 1}`, options })) },
    "abcdefghjkmn",
  );
const yes = { choices: ["Yes"], text: "" };
const at = (n: number) => `2026-01-01T00:00:0${n}.000Z`;

describe("moving through a session", () => {
  test("answering goes to the next open question, then the end", () => {
    let s = start();
    s = S.answer(s, "1", yes, at(1));
    expect(S.current(s)?.id).toBe("2");
    s = S.answer(S.answer(s, "2", yes, at(2)), "3", yes, at(3));
    expect(S.atEnd(s)).toBe(true);
    expect(S.readyToSend(s)).toBe(true);
  });

  test("later moves a question to the end, and the last open one cannot wait", () => {
    let s = S.defer(start());
    expect(s.order).toEqual(["2", "3", "1"]);
    s = S.answer(S.answer(s, "2", yes, at(1)), "3", yes, at(2));
    expect(S.current(s)?.id).toBe("1");
    expect(S.canDefer(s)).toBe(false);
    expect(S.defer(s)).toBe(s);
  });

  test("changing an earlier answer returns to where the user was", () => {
    let s = S.answer(start(), "1", yes, at(1));
    s = S.back(s);
    expect(S.canNext(s)).toBe(true);
    s = S.answer(s, "1", { choices: ["No"], text: "" }, at(2));
    expect(S.current(s)?.id).toBe("2");
    expect(s.answers["1"]?.choices).toEqual(["No"]);
  });

  test("an empty answer is not an answer", () => {
    const s = start();
    expect(S.answer(s, "1", { choices: [], text: "  " }, at(1))).toBe(s);
  });

  test("ending early keeps the rest unanswered", () => {
    const s = S.finish(S.answer(start(), "1", yes, at(1)));
    expect(S.remaining(s)).toBe(2);
    expect(S.readyToSend(s)).toBe(true);
  });
});

const finished = () => S.finish(S.answer(start(), "1", yes, at(1)));

describe("what still has to be sent", () => {
  test("giving the same answer again sends nothing", () => {
    let s = finished();
    s = S.markSent(s, s);
    s = S.finish(S.answer(S.visit(s, "1"), "1", yes, at(5)));
    expect(S.unsent(s)).toEqual([]);
  });

  test("an answer changed while the message was on its way still goes out", () => {
    const delivered = finished();
    const changed = S.answer(S.visit(delivered, "1"), "1", { choices: ["No"], text: "" }, at(5));
    expect(S.unsent(S.markSent(changed, delivered))).toEqual(["1"]);
  });
});
