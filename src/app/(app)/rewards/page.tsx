import { requireProfile } from "@/lib/session";
import { BADGES, KARMA_RULES, currentStreak, type BadgeId } from "@/lib/rewards";

export const metadata = { title: "Your rewards" };

export default async function Rewards() {
  const { supabase, profile } = await requireProfile();
  const { data } = await supabase.from("badges").select("badge, earned_at").eq("user_id", profile.id);
  const earned = new Map((data ?? []).map((b) => [b.badge as string, b.earned_at as string]));
  const streak = currentStreak(profile);

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Your rewards</h1>
      <dl className="grid grid-cols-3 gap-3 text-center">
        {[
          ["Karma", profile.karma.toLocaleString("en")],
          ["Days in a row", streak],
          ["Best streak", profile.best_streak],
        ].map(([label, n]) => (
          <div key={label} className="sheet p-4">
            <dd className="text-2xl font-semibold tabular-nums">{n}</dd>
            <dt className="text-xs text-muted">{label}</dt>
          </div>
        ))}
      </dl>
      <p className="text-sm text-ink-soft">
        Write a line on any day to keep your streak going. Days follow your own time zone. Karma adds up every few seconds.
      </p>

      <section className="space-y-3" aria-labelledby="badges-h">
        <h2 id="badges-h" className="font-semibold">Badges ({earned.size} of {Object.keys(BADGES).length})</h2>
        <ul className="grid grid-cols-2 gap-2">
          {(Object.keys(BADGES) as BadgeId[]).map((id) => {
            const when = earned.get(id);
            return (
              <li key={id} className={`sheet p-3 ${when ? "" : "opacity-55"}`}>
                <p className="font-semibold">{when ? "★" : "☆"} {BADGES[id].name}</p>
                <p className="text-xs text-muted">{BADGES[id].about}</p>
                {when && <p className="mt-1 text-xs text-ok">Earned {new Date(when).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" })}</p>}
              </li>
            );
          })}
        </ul>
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
