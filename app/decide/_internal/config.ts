import path from "node:path";

// The built app. DECIDE_UI_HTML_PATH lets tests point at a stand-in file.
export function uiHtmlPath(): string {
  return (
    process.env["DECIDE_UI_HTML_PATH"] ??
    path.join(process.cwd(), "app", "decide", "_internal", "ui", "dist", "index.html")
  );
}
