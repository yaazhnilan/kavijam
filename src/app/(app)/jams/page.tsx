import Link from "next/link";
import { requireProfile } from "@/lib/session";
import { JAM_SELECT, timeAgo, withSortedLines } from "@/lib/queries";
import { FORMS, languageName, poemLang, promptLang } from "@/lib/forms";
import { joinByCode } from "@/app/actions/jams";
import { SubmitButton } from "@/components/SubmitButton";
import type { Jam } from "@/lib/types";
import { todaysPrompt } from "@/lib/today";
import { DailyPrompt } from "@/components/DailyPrompt";
import { QuickMatch } from "@/components/QuickMatch";

export const metadata = { title: "Jams" };

function JamRow({ jam, mine }: { jam: Jam; mine?: boolean }) {
  const form = FORMS[jam.form];
  const last = jam.lines[jam.lines.length - 1];
  return (
    <li>
      <Link href={`/jams/${jam.id}`} className="card block space-y-1 p-4 hover:bg-paper-2">
        <div className="flex flex-wrap items-center gap-2">
          <span lang={jam.title ? poemLang(jam.language) : undefined} className="font-semibold">{jam.title || `Untitled ${form.name.toLowerCase()}`}</span>
          <span className="chip">{form.name}</span>
          <span className="chip">{languageName(jam.language)}</span>
          <span className="ml-auto text-xs text-muted">{timeAgo(jam.created_at)}</span>
        </div>
        {jam.prompt && <p lang={promptLang(jam)} className="text-sm italic text-ink-soft">{jam.prompt}</p>}
        <p dir="auto" lang={last ? poemLang(jam.language) : undefined} className="font-serif text-ink-soft">{last ? `“${last.body}”` : "No lines yet. Write the first one."}</p>
        <p className="text-xs text-muted">
          {jam.lines.length} of {jam.line_count} lines{mine ? " · you're in" : ""}
        </p>
      </Link>
    </li>
  );
}

export default async function Jams() {
  const { supabase, profile } = await requireProfile();
  const [{ data: open }, { data: memberships }] = await Promise.all([
    supabase.from("jams").select(JAM_SELECT).eq("status", "open").order("created_at", { ascending: false }).limit(40),
    supabase.from("jam_members").select("jam_id").eq("user_id", profile.id),
  ]);
  const mineIds = new Set((memberships ?? []).map((m) => m.jam_id as string));
  const jams = ((open ?? []) as unknown as Jam[]).map(withSortedLines);
  const mine = jams.filter((j) => mineIds.has(j.id));
  const today = await todaysPrompt();
  const todays = jams.filter((j) => !mineIds.has(j.id) && j.prompt === today);
  const others = jams.filter((j) => !mineIds.has(j.id) && j.prompt !== today);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold">Jams</h1>
        <Link href="/challenges" className="btn btn-ghost px-3 py-1.5 text-sm">Challenge</Link>
        <Link href="/circles" className="btn btn-ghost px-3 py-1.5 text-sm">Circles</Link>
        <Link href="/jams/new" className="btn btn-ghost px-3 py-1.5 text-sm">Start a jam</Link>
      </div>

      <QuickMatch />

      <DailyPrompt prompt={today} />

      <form action={joinByCode} className="card flex flex-wrap items-end gap-2 p-4">
        <div className="flex-[1_1_9rem]">
          <label className="label" htmlFor="code">Have an invite code?</label>
          <input id="code" name="code" required maxLength={6} className="field uppercase tracking-widest" placeholder="AB12CD" autoCapitalize="characters" />
        </div>
        <SubmitButton className="btn btn-ink" pendingText="Joining…">Join</SubmitButton>
      </form>

      {mine.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold text-ink-soft">Your jams in progress</h2>
          <ul className="space-y-3">{mine.map((j) => <JamRow key={j.id} jam={j} mine />)}</ul>
        </section>
      )}

      {todays.length > 0 && (
        <section id="today" className="space-y-3">
          <h2 className="font-semibold text-ink-soft">Writing about today&apos;s prompt</h2>
          <ul className="space-y-3">{todays.map((j) => <JamRow key={j.id} jam={j} />)}</ul>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="font-semibold text-ink-soft">Open jams</h2>
        {others.length === 0 ? (
          <p className="text-muted">No open jams right now. Start one and invite friends.</p>
        ) : (
          <ul className="space-y-3">{others.map((j) => <JamRow key={j.id} jam={j} />)}</ul>
        )}
      </section>
    </div>
  );
}
