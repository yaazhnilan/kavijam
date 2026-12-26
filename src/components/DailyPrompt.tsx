import Link from "next/link";

/** Today's prompt strip. Tapping it starts a jam on the prompt. */
export function DailyPrompt({ prompt, jamsToday = 0 }: { prompt: string; jamsToday?: number }) {
  return (
    <section aria-label="Today's prompt" className="space-y-1">
      <Link href={`/jams/new?prompt=${encodeURIComponent(prompt)}`} className="flex items-end gap-4 rounded-2xl bg-marigold p-4 text-on-marigold active:scale-[0.99]">
        <span className="min-w-0 flex-1">
          <span className="block text-[0.95rem] font-medium">Today&apos;s prompt</span>
          <span className="block font-serif text-[1.6rem] font-medium leading-[1.15]">{prompt}</span>
        </span>
        <span className="btn btn-ink shrink-0 px-4 !bg-[var(--on-marigold)] !text-white">Write</span>
      </Link>
      {jamsToday > 0 && (
        <Link href="/jams#today" className="block px-1 text-xs text-ink-soft underline">
          {jamsToday} open {jamsToday === 1 ? "jam is" : "jams are"} writing about this
        </Link>
      )}
    </section>
  );
}
