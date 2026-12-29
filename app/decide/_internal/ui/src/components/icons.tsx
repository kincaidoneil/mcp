// Line icons on a 16px grid. Decorative: the control beside each has a name.

import type { ReactNode } from "react";

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const icon = (d: string) => () => (
  <Icon>
    <path d={d} />
  </Icon>
);

export const ArrowLeft = icon("M13 8H3m4-4L3 8l4 4");
export const ArrowRight = icon("M3 8h10M9 4l4 4-4 4");
export const Check = icon("M3.5 8.5l3 3 6-7");
export const Chevron = icon("M4 6l4 4 4-4");
export const Collapse = icon("M13 3L9 7m0-3.5V7h3.5M3 13l4-4m0 3.5V9H3.5");
export const Expand = icon("M9.5 3H13v3.5M13 3L9 7M6.5 13H3V9.5M3 13l4-4");
export const External = icon("M6 4h6v6m0-6l-8 8");
