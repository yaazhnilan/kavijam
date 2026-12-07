import { MOOD_IDS, MOODS } from "@/lib/rewards";

/** How a poem (or a poet's poems) felt to readers, as labelled bars. */
export function MoodBars({ counts, label }: { counts: Record<string, number>; label: string }) {
  const total = MOOD_IDS.reduce((n, m) => n + (counts[m] ?? 0), 0);
  if (total === 0) return null;
  const max = Math.max(...MOOD_IDS.map((m) => counts[m] ?? 0));
  return (
    <figure className="space-y-1.5" aria-label={label}>
      <figcaption className="text-sm font-semibold text-ink-soft">{label}</figcaption>
      <ul className="space-y-1">
        {MOOD_IDS.filter((m) => counts[m]).sort((a, b) => (counts[b] ?? 0) - (counts[a] ?? 0)).map((m) => (
          <li key={m} className="flex items-center gap-2 text-xs">
            <span className="w-16 shrink-0 text-ink-soft">{MOODS[m].name}</span>
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-paper-2">
              <span className="block h-full rounded-full" style={{ width: `${((counts[m] ?? 0) / max) * 100}%`, background: `var(--tint-${MOODS[m].tint})` }} />
            </span>
            <span className="w-10 shrink-0 text-right tabular-nums text-muted">{Math.round(((counts[m] ?? 0) / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
