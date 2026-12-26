import Link from "next/link";
import type { Challenge } from "@/lib/types";

/** This week's challenge, as a strip on the feed. */
export function ChallengeCard({ challenge, entries }: { challenge: Challenge | null; entries: number }) {
  if (!challenge) return null;
  return (
    <Link href="/challenges" className="flex items-baseline gap-2 text-[0.95rem]">
      <span className="min-w-0 flex-1 text-ink-soft">This week&apos;s challenge: <span className="font-bold text-ink">{challenge.title}</span></span>
      <span className="shrink-0 text-muted">{entries} {entries === 1 ? "poem" : "poems"}</span>
    </Link>
  );
}
