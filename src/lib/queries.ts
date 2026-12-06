import type { Jam } from "./types";

export const JAM_SELECT =
  "*, lines(id, position, body, author_id, author:profiles(id, pen_name, display_name, avatar_url, is_bot))";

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
  return new Date(iso).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });
}

/** Public web address of a poem's photo (served by the storage CDN). */
export function photoUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/jam-photos/${path}`;
}

/** Splits text into plain parts and @mentions, for linking pen names. */
export function splitMentions(text: string): { text: string; pen?: string }[] {
  const parts: { text: string; pen?: string }[] = [];
  const re = /(^|[^A-Za-z0-9_@])@([A-Za-z0-9_]{3,20})/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const at = m.index + m[1].length;
    if (at > last) parts.push({ text: text.slice(last, at) });
    parts.push({ text: `@${m[2]}`, pen: m[2].toLowerCase() });
    last = at + m[2].length + 1;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}
