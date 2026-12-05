import type { Jam } from "./types";

export const JAM_SELECT =
  "*, lines(id, position, body, author_id, author:profiles(id, pen_name, display_name, avatar_url, is_bot)), likes(count), comments(count)";

/** Sort a jam's lines by position (embedded rows don't keep order). */
export function withSortedLines<T extends Jam>(jam: T): T {
  return { ...jam, lines: [...(jam.lines ?? [])].sort((a, b) => a.position - b.position) };
}

export function authorTints(jam: Jam): Map<string, number> {
  const map = new Map<string, number>();
  for (const l of jam.lines ?? []) {
    const key = l.author_id ?? "gone";
    if (!map.has(key)) map.set(key, (map.size % 6) + 1);
  }
  return map;
}

export function timeAgo(iso: string): string {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d}d`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
