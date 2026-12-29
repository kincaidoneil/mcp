// An image in a frame of a fixed shape, so nothing moves when it arrives.

import { useEffect, useState } from "react";
import type { Image } from "../../../schema";
import { useHost } from "../host";
import { inlineImage } from "../images";

export function Picture({ image }: { image: Image }) {
  const host = useHost();
  const [src, setSrc] = useState(() => inlineImage(image.src));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (inlineImage(image.src)) return undefined;
    let gone = false;
    host.loadImage(image.src).then(
      (loaded) => !gone && setSrc(loaded),
      () => !gone && setFailed(true),
    );
    return () => {
      gone = true;
    };
  }, [host, image.src]);

  return (
    <span className={src || failed ? "picture" : "picture picture--loading"}>
      {src && !failed && <img src={src} alt={image.alt} onError={() => setFailed(true)} />}
      {/* Without the picture, what it shows is the next best thing. */}
      {failed && <span className="picture__alt">Image didn’t load: {image.alt}</span>}
    </span>
  );
}
