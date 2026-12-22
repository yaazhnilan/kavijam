"use client";

import { useState } from "react";
import { browserClient } from "@/lib/supabase/client";
import { MOOD_IDS, MOODS, type MoodId } from "@/lib/rewards";
import { MoodBars } from "./MoodBars";

/** Readers say how a finished poem felt. One mood each; tap again to take it back. */
export function MoodPicker({ jamId, meId, initial, counts: initialCounts }: { jamId: string; meId: string; initial: MoodId | null; counts: Record<string, number> }) {
  const [mine, setMine] = useState<MoodId | null>(initial);
  const [counts, setCounts] = useState(initialCounts);
  const [busy, setBusy] = useState(false);

  async function pick(m: MoodId) {
    if (busy) return;
    setBusy(true);
    const before = { mine, counts };
    const next = mine === m ? null : m;
    const c = { ...counts };
    if (mine) c[mine] = Math.max(0, (c[mine] ?? 0) - 1);
    if (next) c[next] = (c[next] ?? 0) + 1;
    setMine(next);
    setCounts(c);
    const db = browserClient().from("mood_votes");
    const { error } = !next
      ? await db.delete().eq("jam_id", jamId).eq("user_id", meId)
      : mine
        ? await db.update({ mood: next }).eq("jam_id", jamId).eq("user_id", meId)
        : await db.insert({ jam_id: jamId, user_id: meId, mood: next });
    if (error) {
      setMine(before.mine);
      setCounts(before.counts);
    }
    setBusy(false);
  }

  return (
    <section className="sheet space-y-3 p-4" aria-labelledby="mood-h">
      <h2 id="mood-h" className="font-semibold">How did this poem feel?</h2>
      <div className="flex flex-wrap gap-2">
        {MOOD_IDS.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => pick(m)}
            aria-pressed={mine === m}
            className={`btn px-3 py-1.5 text-sm ${mine === m ? "text-[var(--on-tint)]" : "btn-ghost"}`}
            style={mine === m ? { background: `var(--tint-${MOODS[m].tint})` } : undefined}
          >
            {MOODS[m].name}
          </button>
        ))}
      </div>
      <MoodBars counts={counts} label="What readers felt" />
    </section>
  );
}
