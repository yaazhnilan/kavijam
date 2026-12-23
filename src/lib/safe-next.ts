/** Where to send someone after signing in: a page of this app, or the feed if the address points anywhere else. */
export function safeNext(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/")) return "/feed";
  try {
    // Read it the way a browser does, so "//elsewhere" and "/\elsewhere" count as other websites.
    const url = new URL(next, "http://app.invalid");
    return url.host === "app.invalid" && !url.pathname.startsWith("//") ? url.pathname + url.search + url.hash : "/feed";
  } catch {
    return "/feed";
  }
}
