import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/session";
import { JAM_SELECT, withSortedLines } from "@/lib/queries";
import { BOOK, money, paymentsReady } from "@/lib/pay";
import { startBook } from "@/app/actions/pay";
import { SubmitButton } from "@/components/SubmitButton";
import { PrintButton } from "@/components/PrintButton";
import { FORMS, poemLang } from "@/lib/forms";
import type { Jam } from "@/lib/types";

export const metadata = { title: "Your yearly book" };

const PREVIEW = 2;

export default async function Book({ params }: { params: Promise<{ year: string }> }) {
  const year = Number((await params).year);
  const now = new Date().getUTCFullYear();
  if (!Number.isInteger(year) || year < 2020 || year > now) notFound();
  const { supabase, profile } = await requireProfile();

  const { data: lineRows } = await supabase
    .from("lines")
    .select("jam_id")
    .eq("author_id", profile.id)
    .gte("created_at", `${year}-01-01`)
    .lt("created_at", `${year + 1}-01-01`)
    .limit(2000);
  const ids = [...new Set((lineRows ?? []).map((l) => l.jam_id as string))];
  const [{ data: jamRows }, { data: canRead }] = await Promise.all([
    ids.length ? supabase.from("jams").select(JAM_SELECT).in("id", ids).eq("status", "finished").order("finished_at") : Promise.resolve({ data: [] }),
    supabase.rpc("can_read_book", { p_year: year }),
  ]);
  const jams = ((jamRows ?? []) as unknown as Jam[]).map(withSortedLines);
  const shown = canRead ? jams : jams.slice(0, PREVIEW);
  const name = profile.display_name || profile.pen_name;

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold">Your {year} book</h1>
        {canRead && jams.length > 0 && <PrintButton />}
      </div>
      {!canRead && (
        <section className="no-print sheet space-y-3 p-4">
          <p className="text-sm text-ink-soft">
            This is a preview of the first {PREVIEW} poems. Your book is free with <Link href="/plus" className="underline">Kavijam Plus</Link>, or you can buy this year&apos;s book once.
          </p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(BOOK) as (keyof typeof BOOK)[]).map((kind) => (
              <form key={kind} action={startBook}>
                <input type="hidden" name="year" value={year} />
                <input type="hidden" name="kind" value={kind} />
                <SubmitButton className={`btn ${kind === "book_pdf" ? "btn-primary" : "btn-ghost"}`} pendingText="Opening checkout…" disabled={!paymentsReady() || jams.length === 0}>
                  {BOOK[kind].name.replace("Yearly book ", "")} {money(BOOK[kind].cents)}
                </SubmitButton>
              </form>
            ))}
          </div>
        </section>
      )}
      {jams.length === 0 ? (
        <p className="text-muted">You didn&apos;t write in any finished poems in {year}.</p>
      ) : (
        <div className="space-y-6">
          <section className="book-page sheet flex min-h-80 flex-col items-center justify-center gap-2 p-8 text-center">
            <p className="font-serif text-4xl">{name}</p>
            <p className="text-ink-soft">Poems of {year}</p>
            <p className="text-sm text-muted">{jams.length} poems written together on Kavijam</p>
          </section>
          {shown.map((j) => {
            const poets = [...new Set(j.lines.flatMap((l) => (l.author ? [l.author.pen_name] : [])))];
            return (
              <section key={j.id} className="book-page sheet space-y-4 p-8">
                <h2 lang={j.title ? poemLang(j.language) : undefined} className="text-lg font-semibold">{j.title || `Untitled ${FORMS[j.form].name.toLowerCase()}`}</h2>
                <div className="space-y-1.5">
                  {j.lines.map((l) => (
                    <p key={l.id} dir="auto" lang={poemLang(j.language)} className="font-serif text-[1.35rem] leading-snug">{l.body}</p>
                  ))}
                </div>
                <p className="text-xs text-muted">
                  with {poets.filter((p) => p !== profile.pen_name).map((p) => `@${p}`).join(", ") || "you"} ·{" "}
                  {j.finished_at ? new Date(j.finished_at).toLocaleDateString("en", { day: "numeric", month: "long" }) : ""}
                </p>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
