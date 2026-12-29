import type { Option } from "../../../schema";
import { Check } from "./icons";
import { Picture } from "./Picture";

interface OptionButtonProps {
  option: Option;
  shortcut: number;
  multiple: boolean;
  selected: boolean;
  suggested: boolean;
  onChoose: () => void;
}

export function OptionButton({
  option,
  shortcut,
  multiple,
  selected,
  suggested,
  onChoose,
}: OptionButtonProps) {
  // Once an option is picked, that is the only thing its color should say.
  const look = selected
    ? "option option--selected"
    : suggested
      ? "option option--suggested"
      : "option";
  return (
    <button
      type="button"
      className={look}
      aria-pressed={selected}
      aria-keyshortcuts={String(shortcut)}
      onClick={onChoose}
    >
      {option.image && <Picture image={option.image} />}
      <span className="option__line">
        {multiple && <span className="option__box">{selected && <Check />}</span>}
        <span className="option__text">
          {option.label}
          {option.detail && <small>{option.detail}</small>}
          {/* On screen the color says it. */}
          {suggested && <span className="unseen">, suggested</span>}
        </span>
      </span>
    </button>
  );
}
