import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/session";
import { poemLang } from "@/lib/forms";
import { JAM_SELECT, withSortedLines } from "@/lib/queries";
import { viewerMarks } from "@/lib/viewer";
import { deleteCircle, leaveCircle, removeFromCircle } from "@/app/actions/circles";
import { Avatar } from "@/components/Avatar";
import { CopyButton } from "@/components/CopyButton";
import { PoemCard } from "@/components/PoemCard";
import { SubmitButton } from "@/components/SubmitButton";
import { CircleChat, type CircleMessage } from "@/components/CircleChat";
import type { Circle, Jam, MiniProfile } from "@/lib/types";

export const metadata = { title: "Circle" };

export default async function CirclePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, profile } = await requireProfile();
  const { data: circleRow } = await supabase.from("circles").select("*").eq("id", id).maybeSingle();
  if (!circleRow) notFound();
  const circle = circleRow as Circle;
  const isOwner = circle.owner_id === profile.id;

  const [{ data: memberRows }, { data: jamRows }, { data: messageRows }] = await Promise.all([
    supabase.from("circle_members").select("role, profile:profiles(id, pen_name, display_name, avatar_url)").eq("circle_id", id).order("joined_at"),
    supabase.from("jams").select(JAM_SELECT).eq("circle_id", id).order("created_at", { ascending: false }).limit(30),
    supabase.from("circle_messages").select("id, sender_id, body, created_at, sender:profiles(pen_name)").eq("circle_id", id).order("created_at", { ascending: false }).limit(50),
  ]);
  const members = (memberRows ?? []) as unknown as { role: string; profile: MiniProfile }[];
  const jams = ((jamRows ?? []) as unknown as Jam[]).map(withSortedLines);
  const open = jams.filter((j) => j.status === "open");
  const finished = jams.filter((j) => j.status === "finished");
  const messages = ((messageRows ?? []) as unknown as CircleMessage[]).reverse();
  const { liked, saved } = await viewerMarks(supabase, profile.id, finished.map((j) => j.id));

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Private circle · {circle.member_count} {circle.member_count === 1 ? "poet" : "poets"}</p>
        <h1 className="text-2xl font-semibold">{circle.name}</h1>
        {circle.about && <p className="text-ink-soft">{circle.about}</p>}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Link href={`/jams/new?circle=${circle.id}`} className="btn btn-primary">Start a circle jam</Link>
          <span className="rounded-lg bg-paper-2 px-3 py-1.5 font-mono tracking-widest" role="group" aria-label="Circle code">{circle.invite_code}</span>
          <CopyButton text={circle.invite_code} label="Copy code" />
        </div>
        <p className="text-xs text-muted">Share the code with people you want in this circle. Only its poets can see its jams and chat.</p>
      </header>

      <section className="space-y-3" aria-labelledby="open-h">
        <h2 id="open-h" className="font-semibold text-ink-soft">Jams in progress</h2>
        {open.length === 0 ? (
          <p className="text-muted">None right now.</p>
        ) : (
          <ul className="space-y-2">
            {open.map((j) => (
              <li key={j.id}>
                <Link href={`/jams/${j.id}`} className="sheet block p-4">
                  <span lang={j.title ? poemLang(j.language) : undefined} className="font-semibold">{j.title || "Untitled jam"}</span>
                  <span className="block text-sm text-ink-soft">{j.lines.length} of {j.line_count} lines</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <CircleChat circleId={circle.id} meId={profile.id} initial={messages} />

      {finished.length > 0 && (
        <section className="space-y-3" aria-labelledby="poems-h">
          <h2 id="poems-h" className="font-semibold text-ink-soft">The circle&apos;s poems</h2>
          {finished.map((j) => <PoemCard key={j.id} jam={j} liked={liked.has(j.id)} saved={saved.has(j.id)} />)}
        </section>
      )}

      <section className="space-y-2" aria-labelledby="members-h">
        <h2 id="members-h" className="font-semibold text-ink-soft">Poets</h2>
        <ul className="divide-y divide-rule">
          {members.map((m) => (
            <li key={m.profile.id} className="flex items-center gap-3 py-2">
              <Link href={`/u/${m.profile.pen_name}`} className="flex flex-1 items-center gap-2 text-sm hover:underline">
                <Avatar profile={m.profile} size={28} /> {m.profile.pen_name}
                {m.role === "owner" && <span className="chip">starter</span>}
              </Link>
              {isOwner && m.profile.id !== profile.id && (
                <form action={removeFromCircle}>
                  <input type="hidden" name="circle_id" value={circle.id} />
                  <input type="hidden" name="user_id" value={m.profile.id} />
                  <SubmitButton className="btn btn-ghost px-3 py-1 text-xs" pendingText="…">Remove<span className="sr-only"> {m.profile.pen_name}</span></SubmitButton>
                </form>
              )}
            </li>
          ))}
        </ul>
      </section>

      {isOwner ? (
        <form action={deleteCircle} className="space-y-2">
          <input type="hidden" name="circle_id" value={circle.id} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="confirm" className="size-4" /> Delete this circle, its chat and its jams for everyone
          </label>
          <SubmitButton className="btn btn-danger" pendingText="Deleting…">Delete circle</SubmitButton>
        </form>
      ) : (
        <form action={leaveCircle}>
          <input type="hidden" name="circle_id" value={circle.id} />
          <button className="text-sm text-muted underline">Leave this circle</button>
        </form>
      )}
    </div>
  );
}
