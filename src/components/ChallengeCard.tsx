import Link from "next/link";
import type { Challenge } from "@/lib/types";

/** This week's challenge, as a strip on the feed. */
export function ChallengeCard({ challenge, entries }: { challenge: Challenge | null; entries: number }) {
  if (!challenge) return null;
  return (
    <Link href="/challenges" className="sheet flex items-center gap-3 p-4">
      <span className="poet-dot" style={{ "--t": "var(--tint-3)" } as React.CSSProperties} aria-hidden="true">★</span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold uppercase tracking-wide text-muted">This week&apos;s challenge</span>
        <span className="block font-semibold">{challenge.title}</span>
        <span className="block truncate text-sm text-ink-soft">{challenge.prompt}</span>
      </span>
      <span className="shrink-0 text-xs text-muted">{entries} {entries === 1 ? "poem" : "poems"}</span>
    </Link>
  );
}
