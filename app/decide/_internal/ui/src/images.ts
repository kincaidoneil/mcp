// An image the app can show as it is, or null for one that has to be fetched.
// Drawings go through <img>, where an SVG can neither run scripts nor load
// anything.

export function inlineImage(src: string): string | null {
  if (/^data:image\//i.test(src)) return src;
  if (!/^\s*<svg[\s>]/i.test(src)) return null;
  const svg = src.trim();
  const named = svg.includes("xmlns=")
    ? svg
    : svg.replace(/^<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  return `data:image/svg+xml,${encodeURIComponent(named)}`;
}
