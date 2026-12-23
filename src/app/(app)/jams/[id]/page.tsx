import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/session";
import { JAM_SELECT, withSortedLines } from "@/lib/queries";
import { viewerMarks } from "@/lib/viewer";
import { FORMS, poemLang, targetFor } from "@/lib/forms";
import { addLine, inviteToJam, joinJam, leaveJam, setJamPhoto, togglePick } from "@/app/actions/jams";
import { PhotoPicker } from "@/components/PhotoPicker";
import { MoodPicker } from "@/components/MoodPicker";
import { isMood } from "@/lib/rewards";
import { sharePoem } from "@/app/actions/messages";
import { PoemCard } from "@/components/PoemCard";
import { LineComposer } from "@/components/LineComposer";
import { LiveRefresh } from "@/components/LiveRefresh";
import { CopyButton } from "@/components/CopyButton";
import { Avatar } from "@/components/Avatar";
import { ReportForm } from "@/components/ReportForm";
import { SubmitButton } from "@/components/SubmitButton";
import { Comments } from "@/components/Comments";
import { LiveTyping } from "@/components/LiveTyping";
import type { Comment, Jam, MiniProfile } from "@/lib/types";

export default async function JamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, profile } = await requireProfile();

  const [{ data: jamRow }, { data: memberRows }] = await Promise.all([
    supabase.from("jams").select(JAM_SELECT).eq("id", id).maybeSingle(),
    supabase.from("jam_members").select("user_id, profile:profiles(id, pen_name, display_name, avatar_url)").eq("jam_id", id).order("joined_at"),
  ]);
  if (!jamRow) notFound();
  const jam = withSortedLines(jamRow as unknown as Jam);
  const members = (memberRows ?? []).map((m) => m.profile as unknown as MiniProfile).filter(Boolean);
  const isMember = members.some((m) => m.id === profile.id);
  const lastAuthor = jam.lines[jam.lines.length - 1]?.author_id;
  const nextPosition = jam.lines.length + 1;
  const myTurn = isMember && jam.status === "open" && lastAuthor !== profile.id;
  const full = members.length >= jam.line_count;
  const wroteHere = jam.lines.some((l) => l.author_id === profile.id);
  const form = FORMS[jam.form];
  const [{ liked, saved }, { data: commentRows }] = await Promise.all([
    viewerMarks(supabase, profile.id, [jam.id]),
    jam.status === "finished"
      ? supabase.from("comments").select("id, jam_id, author_id, body, created_at, author:profiles(id, pen_name, display_name, avatar_url, is_bot)").eq("jam_id", jam.id).order("created_at").limit(200)
      : Promise.resolve({ data: [] }),
  ]);
  const comments = (commentRows ?? []) as unknown as Comment[];
  const { data: pickRow } = jam.status === "finished" ? await supabase.from("picks").select("jam_id").eq("jam_id", jam.id).maybeSingle() : { data: null };
  const picked = !!pickRow;
  const [{ data: myMood }, { data: challenge }, { data: circle }] = await Promise.all([
    jam.status === "finished" ? supabase.from("mood_votes").select("mood").eq("jam_id", jam.id).eq("user_id", profile.id).maybeSingle() : Promise.resolve({ data: null }),
    jam.challenge_id ? supabase.from("challenges").select("title").eq("id", jam.challenge_id).maybeSingle() : Promise.resolve({ data: null }),
    jam.circle_id ? supabase.from("circles").select("id, name").eq("id", jam.circle_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);

  // People I can invite: those I follow or who follow me, not already in the jam.
  let invitees: MiniProfile[] = [];
  let chats: { id: string; other: MiniProfile }[] = [];
  if (isMember && jam.status === "open") {
    const { data } = await supabase
      .from("follows")
      .select("follower:profiles!follows_follower_id_fkey(id, pen_name, display_name, avatar_url), followee:profiles!follows_followee_id_fkey(id, pen_name, display_name, avatar_url)")
      .eq("status", "accepted")
      .or(`follower_id.eq.${profile.id},followee_id.eq.${profile.id}`)
      .limit(200);
    const seen = new Set(members.map((m) => m.id));
    for (const row of data ?? []) {
      const f = row.follower as unknown as MiniProfile;
      const e = row.followee as unknown as MiniProfile;
      const other = f.id === profile.id ? e : f;
      if (!seen.has(other.id)) {
        seen.add(other.id);
        invitees.push(other);
      }
    }
    if (jam.circle_id) {
      const { data: inCircle } = await supabase.from("circle_members").select("user_id").eq("circle_id", jam.circle_id);
      const ids = new Set((inCircle ?? []).map((m) => m.user_id as string));
      invitees = invitees.filter((p) => ids.has(p.id));
    }
    invitees = invitees.sort((a, b) => a.pen_name.localeCompare(b.pen_name));
  }
  if (jam.status === "finished") {
    const { data } = await supabase
      .from("conversation_members")
      .select("conversation_id, status, conversations(conversation_members(user_id, profile:profiles(id, pen_name, display_name, avatar_url)))")
      .eq("user_id", profile.id)
      .eq("status", "accepted")
      .limit(50);
    chats = (data ?? []).flatMap((c) => {
      const conv = c.conversations as unknown as { conversation_members: { user_id: string; profile: MiniProfile }[] } | null;
      const other = conv?.conversation_members.find((m) => m.user_id !== profile.id)?.profile;
      return other ? [{ id: c.conversation_id as string, other }] : [];
    });
  }

  return (
    <div className="space-y-6">
      <LiveRefresh jamId={jam.id} />
      {(picked || challenge || circle) && (
        <div className="flex flex-wrap gap-1.5">
          {picked && <span className="chip">Editors&apos; pick</span>}
          {challenge && <Link href="/challenges" className="chip">Weekly challenge: {challenge.title}</Link>}
          {circle && <Link href={`/circles/${circle.id}`} className="chip">Circle: {circle.name} (only its poets can see this)</Link>}
        </div>
      )}
      <PoemCard showJoin={false} jam={jam} liked={liked.has(jam.id)} saved={saved.has(jam.id)} pinned={jam.status === "finished" && isMember ? profile.pinned_jam_ids.includes(jam.id) : undefined} />

      {jam.status === "open" && (
        <section className="card space-y-4 p-4">
          <p className="text-sm text-ink-soft">
            {jam.lines.length} of {jam.line_count} lines written.{" "}
            {form.pattern ? `Line ${nextPosition} should have about ${targetFor(jam.form, nextPosition)} ${form.unit}.` : ""}
          </p>
          {/* A new key when a visitor joins: what they may send is decided when the live channel opens. */}
          <LiveTyping key={isMember ? "poet" : "visitor"} jamId={jam.id} meId={profile.id} mePen={profile.pen_name} lang={poemLang(jam.language)} lines={jam.lines.length} />
          {myTurn && (
            <form action={addLine}>
              <input type="hidden" name="jam_id" value={jam.id} />
              <LineComposer lang={poemLang(jam.language)} live={{ jamId: jam.id, id: profile.id, pen: profile.pen_name }} form={jam.form} position={nextPosition} placeholder={jam.lines.length ? "Write the next line…" : "Write the first line…"} />
            </form>
          )}
          {isMember && !myTurn && <p className="font-serif text-ink-soft">You wrote the last line. Waiting for another poet…</p>}
          {!isMember && !full && (
            <form action={joinJam}>
              <input type="hidden" name="jam_id" value={jam.id} />
              <SubmitButton pendingText="Joining…">Join this jam</SubmitButton>
            </form>
          )}
          {!isMember && full && <p className="text-muted">This jam is full.</p>}
        </section>
      )}

      {jam.status === "open" && jam.created_by === profile.id && (
        <form action={setJamPhoto} className="card space-y-2 p-4">
          <input type="hidden" name="jam_id" value={jam.id} />
          <h2 className="font-semibold">Photo</h2>
          <p className="text-xs text-muted">Shown behind the poem. You can change it until the poem is finished.</p>
          <PhotoPicker initial={jam.photo_path} autoSubmit />
        </form>
      )}

      {jam.status === "finished" && (
        <div className="flex flex-wrap items-center gap-2">
          {!jam.circle_id && <a href={`/api/poems/${jam.id}/image`} download={`kavijam-${jam.id.slice(0, 8)}.png`} className="btn btn-ghost">Save as image</a>}
          {!jam.circle_id && <Link href={`/jams/${jam.id}/print`} className="btn btn-ghost">Order a print</Link>}
          {profile.is_admin && (
            <form action={togglePick}>
              <input type="hidden" name="jam_id" value={jam.id} />
              <input type="hidden" name="picked" value={picked ? "1" : "0"} />
              <SubmitButton className="btn btn-ghost" pendingText="…">{picked ? "Remove from editors' picks" : "Add to editors' picks"}</SubmitButton>
            </form>
          )}
        </div>
      )}

      {jam.status === "finished" && (
        <MoodPicker jamId={jam.id} meId={profile.id} initial={myMood && isMood(myMood.mood) ? myMood.mood : null} counts={jam.mood_counts ?? {}} />
      )}

      {jam.status === "finished" && <Comments jamId={jam.id} meId={profile.id} canModerate={isMember || profile.is_admin} initial={comments} />}

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-ink-soft">Poets ({members.length}/{jam.line_count})</h2>
        <ul className="flex flex-wrap gap-3">
          {members.map((m) => (
            <li key={m.id}>
              <Link href={`/u/${m.pen_name}`} className="flex items-center gap-2 text-sm hover:underline">
                <Avatar profile={m} size={28} /> {m.pen_name}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {isMember && jam.status === "open" && (
        <section className="card space-y-3 p-4">
          <h2 className="font-semibold">Invite poets</h2>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-paper-2 px-3 py-1.5 font-mono tracking-widest" role="group" aria-label="Invite code">{jam.invite_code}</span>
            <CopyButton text={`/jams/${jam.id}`} label="Share link" />
          </div>
          {invitees.length > 0 && (
            <form action={inviteToJam} className="flex gap-2">
              <input type="hidden" name="jam_id" value={jam.id} />
              <select name="user_id" className="field" aria-label="Choose someone to invite" required>
                {invitees.map((p) => (
                  <option key={p.id} value={p.id}>{p.pen_name}{p.display_name ? ` (${p.display_name})` : ""}</option>
                ))}
              </select>
              <SubmitButton className="btn btn-ink" pendingText="…">Invite</SubmitButton>
            </form>
          )}
          {!wroteHere && (
            <form action={leaveJam}>
              <input type="hidden" name="jam_id" value={jam.id} />
              <button className="text-sm text-muted underline">Leave this jam</button>
            </form>
          )}
        </section>
      )}

      {jam.status === "finished" && chats.length > 0 && (
        <form action={sharePoem} className="card flex gap-2 p-4">
          <input type="hidden" name="jam_id" value={jam.id} />
          <select name="conversation_id" className="field" aria-label="Share in a chat" required>
            {chats.map((c) => (
              <option key={c.id} value={c.id}>Send to {c.other.pen_name}</option>
            ))}
          </select>
          <SubmitButton className="btn btn-ink" pendingText="…">Share</SubmitButton>
        </form>
      )}

      <section className="space-y-1">
        <h2 className="text-sm font-semibold text-ink-soft">Report</h2>
        <div className="flex flex-wrap gap-4">
          <ReportForm targetType="jam" targetId={jam.id} label="Report this poem" />
          {jam.lines
            .filter((l) => l.author_id !== profile.id)
            .map((l) => (
              <ReportForm key={l.id} targetType="line" targetId={l.id} label={`Report line ${l.position}`} />
            ))}
        </div>
      </section>
    </div>
  );
}
