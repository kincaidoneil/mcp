// Everything that is not the decision, in one quiet row under it.

import { ArrowLeft, ArrowRight, Collapse, Expand } from "./icons";

interface FooterProps {
  later: { label: string; run: () => void } | undefined;
  onBack: (() => void) | undefined;
  onNext: (() => void) | undefined;
  wide: boolean;
  onResize: (() => void) | undefined;
}

export function Footer({ later, onBack, onNext, wide, onResize }: FooterProps) {
  const resizeLabel = wide ? "Back to the chat" : "Open larger";
  return (
    <footer className="foot">
      {later && (
        <button type="button" className="quiet" onClick={later.run}>
          {later.label}
        </button>
      )}
      <span className="foot__space" />
      {onBack && (
        <button type="button" className="quiet" onClick={onBack}>
          <ArrowLeft />
          Back
        </button>
      )}
      {onNext && (
        <button type="button" className="quiet" onClick={onNext}>
          Next
          <ArrowRight />
        </button>
      )}
      {onResize && (
        <button
          type="button"
          className="quiet quiet--resize"
          onClick={onResize}
          aria-label={resizeLabel}
          title={resizeLabel}
        >
          {wide ? <Collapse /> : <Expand />}
        </button>
      )}
    </footer>
  );
}
