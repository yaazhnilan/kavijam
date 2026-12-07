import Link from "next/link";
import { requireProfile } from "@/lib/session";
import { cachedChallenges } from "@/lib/public-feed";
import { viewerMarks } from "@/lib/viewer";
import { PoemCard } from "@/components/PoemCard";
import { SubmitButton } from "@/components/SubmitButton";
import { setNextChallenge } from "@/app/actions/rewards";

export const metadata = { title: "Weekly challenge" };

const weekLabel = (iso: string) => `Week of ${new Date(`${iso}T00:00:00Z`).toLocaleDateString("en", { day: "numeric", month: "short", timeZone: "UTC" })}`;

export default async function Challenges() {
  const { supabase, profile } = await requireProfile();
  const { current, past, entries, winners, inProgress } = await cachedChallenges();
  const { liked, saved } = await viewerMarks(supabase, profile.id, [...entries, ...winners].map((j) => j.id));
  const winnerOf = new Map(winners.map((j) => [j.id, j]));

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Weekly challenge</h1>
      {current ? (
        <section className="sheet space-y-3 p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{weekLabel(current.week_start)} · ends Sunday at midnight UTC</p>
          <h2 className="text-xl font-semibold">{current.title}</h2>
          <p className="font-serif text-[1.35rem] leading-tight">{current.prompt}</p>
          <p className="text-sm text-ink-soft">
            Start a jam for this challenge. The finished poem with the most loves when the week ends wins, and its poets get a badge and 25 karma.
            {inProgress > 0 && ` ${inProgress} ${inProgress === 1 ? "jam is" : "jams are"} being written now.`}
          </p>
          <Link href="/jams/new?challenge=1" className="btn btn-primary">Write for this challenge</Link>
        </section>
      ) : (
        <p className="text-muted">This week&apos;s challenge is on its way.</p>
      )}

      <section className="space-y-3" aria-labelledby="entries-h">
        <h2 id="entries-h" className="font-semibold text-ink-soft">Most loved so far</h2>
        {entries.length === 0 ? (
          <p className="text-muted">No finished poems yet. Yours could be the first.</p>
        ) : (
          <div className="space-y-4">
            {entries.map((j) => <PoemCard key={j.id} jam={j} liked={liked.has(j.id)} saved={saved.has(j.id)} />)}
          </div>
        )}
      </section>

      {past.length > 0 && (
        <section className="space-y-3" aria-labelledby="past-h">
          <h2 id="past-h" className="font-semibold text-ink-soft">Past challenges</h2>
          {past.map((c) => {
            const w = c.winner_jam_id ? winnerOf.get(c.winner_jam_id) : undefined;
            return (
              <div key={c.id} className="space-y-2">
                <p className="text-sm"><strong>{c.title}</strong> <span className="text-muted">· {weekLabel(c.week_start)}{w ? " · winner" : " · no finished entries"}</span></p>
                {w && <PoemCard jam={w} liked={liked.has(w.id)} saved={saved.has(w.id)} />}
              </div>
            );
          })}
        </section>
      )}

      {profile.is_admin && (
        <form action={setNextChallenge} className="sheet space-y-3 p-4">
          <h2 className="font-semibold">Set next week&apos;s challenge</h2>
          <p className="text-xs text-muted">If you don&apos;t, one is chosen from the built-in list.</p>
          <div>
            <label className="label" htmlFor="ch-title">Title</label>
            <input id="ch-title" name="title" required minLength={2} maxLength={60} className="field" />
          </div>
          <div>
            <label className="label" htmlFor="ch-prompt">Prompt</label>
            <input id="ch-prompt" name="prompt" required minLength={2} maxLength={140} className="field" />
          </div>
          <SubmitButton pendingText="Saving…">Save</SubmitButton>
        </form>
      )}
    </div>
  );
}
