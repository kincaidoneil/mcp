// What the user might need to look at. The first block shows; the rest wait
// behind one button, so the question stays the biggest thing on screen.
// A new kind of block needs a schema in schema.ts and a case in `Body`.

import { useState } from "react";
import type { Block, Question } from "../../../schema";
import { Chevron, External } from "./icons";
import { useHost } from "../host";
import { Marked } from "./Marked";
import { Picture } from "./Picture";

interface ContextProps {
  blocks: Block[];
  links: Question["links"];
}

export function Context({ blocks, links }: ContextProps) {
  const host = useHost();
  const [open, setOpen] = useState(false);
  const [first, ...rest] = blocks;
  return (
    <>
      {first && <Body block={first} />}
      {open && rest.map((block, i) => <Body key={i} block={block} />)}
      {(rest.length > 0 || links.length > 0) && (
        <div className="more">
          {rest.length > 0 && (
            <button type="button" aria-expanded={open} onClick={() => setOpen((now) => !now)}>
              {open ? "Less context" : "More context"}
              <Chevron />
            </button>
          )}
          {links.map((link) => (
            <button key={link.url} type="button" onClick={() => void host.openLink(link.url)}>
              {link.label}
              <External />
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function Body({ block }: { block: Block }) {
  switch (block.type) {
    case "text":
      return (
        <p className="block block--text">
          <Marked text={block.text} />
        </p>
      );
    case "facts":
      return (
        <dl className="block block--facts">
          {block.items.map((item) => (
            <div key={item.label}>
              <dt>{item.label}</dt>
              <dd>{item.value}</dd>
            </div>
          ))}
        </dl>
      );
    case "table":
      return (
        <div className="block block--table">
          <table>
            <thead>
              <tr>
                {block.columns.map((column, i) => (
                  <th key={i} scope="col">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((cells, i) => (
                <tr key={i}>
                  {cells.map((cell, j) => (
                    <td key={j}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "quote":
      return (
        <figure className="block block--quote">
          {block.from && <figcaption>{block.from}</figcaption>}
          <blockquote>{block.text}</blockquote>
        </figure>
      );
    case "code":
      return (
        <pre className="block block--code">
          <code>{block.text}</code>
        </pre>
      );
    case "images":
      return (
        <div className="block block--images">
          {block.items.map((image, i) => (
            <figure key={i}>
              <Picture image={image} />
              {image.caption && <figcaption>{image.caption}</figcaption>}
            </figure>
          ))}
        </div>
      );
  }
}
