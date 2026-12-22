import Link from "next/link";
import { requireProfile } from "@/lib/session";
import { createCircle, joinCircle } from "@/app/actions/circles";
import { SubmitButton } from "@/components/SubmitButton";
import type { Circle } from "@/lib/types";

export const metadata = { title: "Circles" };

export default async function Circles() {
  const { supabase, profile } = await requireProfile();
  const { data } = await supabase
    .from("circle_members")
    .select("last_read_at, circle:circles(id, name, about, member_count, last_message_at)")
    .eq("user_id", profile.id)
    .order("joined_at", { ascending: false });
  const rows = (data ?? []) as unknown as { last_read_at: string; circle: Pick<Circle, "id" | "name" | "about" | "member_count" | "last_message_at"> | null }[];

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">Circles</h1>
        <p className="text-sm text-ink-soft">Small private groups with their own jams and chat. Up to 50 poets each.</p>
      </div>

      <section className="space-y-3" aria-labelledby="mine-h">
        <h2 id="mine-h" className="font-semibold text-ink-soft">Your circles</h2>
        {rows.length === 0 ? (
          <p className="text-muted">You&apos;re not in a circle yet. Start one for your friends or writing group.</p>
        ) : (
          <ul className="space-y-2">
            {rows.flatMap((r) => (r.circle ? [{ ...r.circle, unread: !!r.circle.last_message_at && r.circle.last_message_at > r.last_read_at }] : [])).map((c) => (
              <li key={c.id}>
                <Link href={`/circles/${c.id}`} className="sheet flex items-center gap-3 p-4">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{c.name}</span>
                    {c.about && <span className="block truncate text-sm text-ink-soft">{c.about}</span>}
                  </span>
                  <span className="text-xs text-muted">{c.member_count} {c.member_count === 1 ? "poet" : "poets"}</span>
                  {c.unread && <span className="size-2 shrink-0 rounded-full bg-marigold"><span className="sr-only">new messages</span></span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <form action={joinCircle} className="sheet flex flex-wrap items-end gap-2 p-4">
        <div className="flex-[1_1_9rem]">
          <label className="label" htmlFor="circle-code">Have a circle code?</label>
          <input id="circle-code" name="code" required maxLength={8} className="field uppercase tracking-widest" placeholder="AB12CD34" autoCapitalize="characters" />
        </div>
        <SubmitButton className="btn btn-ink" pendingText="Joining…">Join</SubmitButton>
      </form>

      <form action={createCircle} className="sheet space-y-3 p-4">
        <h2 className="font-semibold">Start a circle</h2>
        <div>
          <label className="label" htmlFor="circle-name">Name</label>
          <input id="circle-name" name="name" required minLength={2} maxLength={40} className="field" placeholder="Sunday poets" />
        </div>
        <div>
          <label className="label" htmlFor="circle-about">About (optional)</label>
          <input id="circle-about" name="about" maxLength={160} className="field" placeholder="We write one poem together every weekend" />
        </div>
        <SubmitButton pendingText="Starting…">Start the circle</SubmitButton>
        <p className="text-xs text-muted">You can start 2 circles for free, or as many as you like with <Link href="/plus" className="underline">Kavijam Plus</Link>.</p>
      </form>
    </div>
  );
}
