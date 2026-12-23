import { requireProfile } from "@/lib/session";
import Link from "next/link";
import { BADGES, KARMA_RULES, MOODS, currentStreak, isMood, type BadgeId } from "@/lib/rewards";
import { isPlus } from "@/lib/pay";

export const metadata = { title: "Your rewards" };

export default async function Rewards() {
  const { supabase, profile } = await requireProfile();
  const { data } = await supabase.from("badges").select("badge, earned_at").eq("user_id", profile.id);
  const earned = new Map((data ?? []).map((b) => [b.badge as string, b.earned_at as string]));
  const streak = currentStreak(profile);
  const plus = isPlus(profile);
  const { data: history } = plus ? await supabase.rpc("my_mood_history") : { data: [] };
  const months = new Map<string, Record<string, number>>();
  for (const r of (history ?? []) as { month: string; mood: string; n: number }[]) {
    const m = months.get(r.month) ?? {};
    m[r.mood] = r.n;
    months.set(r.month, m);
  }

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Your rewards</h1>
      <dl className="grid grid-cols-[repeat(auto-fit,minmax(5.2rem,1fr))] gap-3 text-center">
        {[
          ["Karma", (profile.karma ?? 0).toLocaleString("en")],
          ["Days in a row", streak],
          ["Best streak", profile.best_streak ?? 0],
        ].map(([label, n]) => (
          <div key={label} className="sheet flex flex-col-reverse justify-end p-4">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="text-2xl font-semibold tabular-nums">{n}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-ink-soft">
        Write a line on any day to keep your streak going. Days follow your own time zone. Karma adds up every few seconds.
      </p>

      <section className="space-y-3" aria-labelledby="badges-h">
        <h2 id="badges-h" className="font-semibold">Badges ({earned.size} of {Object.keys(BADGES).length})</h2>
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2">
          {(Object.keys(BADGES) as BadgeId[]).map((id) => {
            const when = earned.get(id);
            return (
              <li key={id} className={`sheet p-3 ${when ? "" : "text-ink-soft"}`}>
                <p className="font-semibold"><span aria-hidden="true">{when ? "★" : "☆"} </span>{BADGES[id].name}{!when && <span className="sr-only"> (not yet earned)</span>}</p>
                <p className="text-xs text-muted">{BADGES[id].about}</p>
                {when && <p className="mt-1 text-xs text-ok">Earned {new Date(when).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" })}</p>}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="space-y-3" aria-labelledby="moods-h">
        <h2 id="moods-h" className="font-semibold">Mood history</h2>
        {!plus ? (
          <p className="text-sm text-ink-soft">See how readers felt about your poems, month by month, with <Link href="/plus" className="underline">Kavijam Plus</Link>.</p>
        ) : months.size === 0 ? (
          <p className="text-sm text-muted">No moods yet. They appear when readers say how your poems felt.</p>
        ) : (
          <ul className="space-y-2">
            {[...months.entries()].map(([month, counts]) => {
              const total = Object.values(counts).reduce((a, b) => a + b, 0);
              return (
                <li key={month} className="flex items-center gap-3 text-sm">
                  <span className="w-20 shrink-0 text-ink-soft">{new Date(`${month}T00:00:00Z`).toLocaleDateString("en", { month: "short", year: "numeric", timeZone: "UTC" })}</span>
                  <span className="flex h-3 flex-1 overflow-hidden rounded-full bg-paper-2" role="img" aria-label={Object.entries(counts).map(([m, n]) => `${m} ${n}`).join(", ")}>
                    {Object.entries(counts).filter(([m]) => isMood(m)).map(([m, n]) => (
                      <span key={m} style={{ width: `${(n / total) * 100}%`, background: `var(--tint-${MOODS[m as keyof typeof MOODS].tint})` }} title={`${MOODS[m as keyof typeof MOODS].name}: ${n}`} />
                    ))}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        <Link href={`/book/${new Date().getFullYear()}`} className="inline-block text-sm underline">Your {new Date().getFullYear()} book</Link>
      </section>

      <section className="space-y-3" aria-labelledby="karma-h">
        <h2 id="karma-h" className="font-semibold">How karma works</h2>
        <p className="text-sm text-ink-soft">Karma rewards kind acts. Each one counts once, so loving and un-loving a poem doesn&apos;t add up.</p>
        <ul className="divide-y divide-rule">
          {KARMA_RULES.map(([what, pts]) => (
            <li key={what} className="flex justify-between py-2 text-sm">
              <span>{what}</span>
              <span className="font-semibold tabular-nums">+{pts}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
