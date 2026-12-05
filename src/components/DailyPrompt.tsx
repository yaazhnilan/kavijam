import Link from "next/link";
import { promptForDay } from "@/lib/prompts";

/** Today's prompt, shown on the feed and the jams page. */
export function DailyPrompt({ jamsToday = 0 }: { jamsToday?: number }) {
  const prompt = promptForDay();
  return (
    <section className="flex items-center gap-4 rounded-2xl border border-marigold/50 bg-marigold/15 p-4" aria-label="Today's prompt">
      <div className="min-w-0 flex-1">
        <p className="text-[0.7rem] font-semibold uppercase tracking-wider text-marigold-ink">Today&apos;s prompt</p>
        <p className="font-serif text-lg leading-snug">{prompt}</p>
        {jamsToday > 0 && (
          <Link href="/jams#today" className="text-xs text-ink-soft underline">
            {jamsToday} {jamsToday === 1 ? "jam is" : "jams are"} writing about this
          </Link>
        )}
      </div>
      <Link href={`/jams/new?prompt=${encodeURIComponent(prompt)}`} className="btn btn-primary shrink-0">Write</Link>
    </section>
  );
}
