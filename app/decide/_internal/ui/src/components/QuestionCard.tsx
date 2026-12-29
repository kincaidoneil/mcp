// One decision: the question, what bears on it, and the ways to answer.

import { useEffect, useState, type RefObject } from "react";
import type { Answer, Question } from "../../../schema";
import { Context } from "./Context";
import { OptionButton } from "./OptionButton";
import { WriteIn } from "./WriteIn";

interface QuestionCardProps {
  question: Question;
  position: string;
  given: Answer | undefined;
  draft: string | undefined;
  onDraft: (text: string) => void;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onAnswer: (given: Pick<Answer, "choices" | "text">) => void;
}

export function QuestionCard({
  question,
  position,
  given,
  draft,
  onDraft,
  headingRef,
  onAnswer,
}: QuestionCardProps) {
  const { options, multiple, suggest } = question;
  const [text, setText] = useState(draft ?? given?.text ?? "");
  const [choices, setChoices] = useState(given?.choices ?? []);
  const open = options.length === 0;
  const pictures = options.some((option) => option.image);

  const write = (value: string) => {
    setText(value);
    onDraft(value);
  };

  const choose = (label: string) => {
    // Tapping the pick of an answered question takes it back, which is how to
    // swap it for a written answer.
    if (!multiple && !choices.includes(label)) {
      onAnswer({ choices: [label], text });
      return;
    }
    setChoices((now) =>
      now.includes(label) ? now.filter((other) => other !== label) : [...now, label],
    );
  };

  // Digits pick an option, unless the user is typing.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLTextAreaElement || event.repeat) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const option = /^[1-9]$/.test(event.key) ? options[Number(event.key) - 1] : undefined;
      if (option) choose(option.label);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Sent in the order they are listed, not the order they were ticked.
  const ticked = options.map((option) => option.label).filter((label) => choices.includes(label));
  const placeholder = open
    ? "Type your answer…"
    : multiple
      ? "Anything to add…"
      : "Something else, or add context…";

  return (
    <section>
      <h1 className="ask" ref={headingRef} tabIndex={-1} aria-describedby="position">
        {question.ask}
      </h1>
      {/* Not shown: the decision is the only thing to look at. */}
      <span id="position" hidden>
        {position}
      </span>
      {question.why && <p className="why">{question.why}</p>}
      <Context blocks={question.context} links={question.links} />

      <div className="answers">
        {options.length > 0 && (
          <div className={pictures ? "options options--pictures" : "options"}>
            {options.map((option, i) => (
              <OptionButton
                key={option.label}
                option={option}
                shortcut={i + 1}
                multiple={multiple}
                selected={choices.includes(option.label)}
                suggested={suggest.includes(option.label)}
                onChoose={() => choose(option.label)}
              />
            ))}
          </div>
        )}
        <WriteIn
          value={text}
          onChange={write}
          placeholder={placeholder}
          tall={open}
          onSubmit={() => onAnswer({ choices: ticked, text })}
          // With several picks, the one button below sends everything.
          showButton={!multiple}
        />
        {multiple && (
          <button
            type="button"
            className="primary"
            disabled={ticked.length === 0 && !text.trim()}
            onClick={() => onAnswer({ choices: ticked, text })}
          >
            Answer
          </button>
        )}
      </div>
    </section>
  );
}
