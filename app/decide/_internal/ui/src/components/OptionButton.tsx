import type { Option } from "../../../schema";
import { Check } from "./icons";
import { Picture } from "./Picture";

interface OptionButtonProps {
  option: Option;
  shortcut: number;
  multiple: boolean;
  selected: boolean;
  onChoose: () => void;
}

export function OptionButton({
  option,
  shortcut,
  multiple,
  selected,
  onChoose,
}: OptionButtonProps) {
  return (
    <button
      type="button"
      className={selected ? "option option--selected" : "option"}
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
        </span>
      </span>
    </button>
  );
}
