import Link from "next/link";

/** Today's prompt strip. Tapping it starts a jam on the prompt. */
export function DailyPrompt({ prompt, jamsToday = 0 }: { prompt: string; jamsToday?: number }) {
  return (
    <section aria-label="Today's prompt" className="space-y-1">
      <Link href={`/jams/new?prompt=${encodeURIComponent(prompt)}`} className="flex min-h-[46px] items-center gap-2.5 rounded-2xl bg-marigold px-4 py-3 text-on-marigold active:scale-[0.99]">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 4C12 5 7 10 6 18l-2 2M6 18c5-1 9-5 10-10" />
        </svg>
        <span className="min-w-0 flex-1 text-[0.95rem] font-semibold">Today&apos;s prompt: {prompt}</span>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m9 6 6 6-6 6" />
        </svg>
      </Link>
      {jamsToday > 0 && (
        <Link href="/jams#today" className="block px-1 text-xs text-ink-soft underline">
          {jamsToday} open {jamsToday === 1 ? "jam is" : "jams are"} writing about this
        </Link>
      )}
    </section>
  );
}
