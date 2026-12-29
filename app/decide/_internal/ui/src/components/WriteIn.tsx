// The last row of every list: the user's own answer, or context for a pick.
// It sits in the list and grows with the text.

import { useLayoutEffect, useRef } from "react";
import { MAX_TEXT } from "../../../schema";

interface WriteInProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  placeholder: string;
  tall: boolean;
  showButton: boolean;
}

export function WriteIn({
  value,
  onChange,
  onSubmit,
  placeholder,
  tall,
  showButton,
}: WriteInProps) {
  const field = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    // Collapse first, so deleting text can shrink the row.
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  const ready = value.trim().length > 0;
  return (
    <div className={tall ? "write write--tall" : "write"}>
      <textarea
        ref={field}
        rows={1}
        value={value}
        maxLength={MAX_TEXT}
        placeholder={placeholder}
        aria-label={placeholder.replace("…", "")}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          // Enter while an input method is composing confirms its characters.
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            if (ready) onSubmit();
          }
          if (event.key === "Escape") event.currentTarget.blur();
        }}
      />
      {showButton && ready && (
        <button type="button" className="primary" onClick={onSubmit}>
          Answer
        </button>
      )}
    </div>
  );
}
