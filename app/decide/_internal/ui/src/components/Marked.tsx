// The little formatting text can carry: **bold**, `code` and
// [links](https://…). Everything becomes elements, never markup.

import { useHost } from "../host";

const PATTERN = /(\*\*.+?\*\*|`[^`]+`|\[[^\]]+\]\(https:\/\/[^\s)]+\))/;

export function Marked({ text }: { text: string }) {
  const host = useHost();
  return text.split(PATTERN).map((part, i) => {
    if (i % 2 === 0) return part;
    if (part.startsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`")) return <code key={i}>{part.slice(1, -1)}</code>;
    const split = part.indexOf("](");
    const url = part.slice(split + 2, -1);
    return (
      <button key={i} type="button" className="link" onClick={() => void host.openLink(url)}>
        {part.slice(1, split)}
      </button>
    );
  });
}
