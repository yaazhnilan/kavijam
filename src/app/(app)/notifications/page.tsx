import Link from "next/link";
import { requireProfile } from "@/lib/session";
import { timeAgo } from "@/lib/queries";
import { Avatar } from "@/components/Avatar";
import { LogoMark } from "@/components/Logo";
import { SubmitButton } from "@/components/SubmitButton";
import { acceptFollow, removeFollower } from "@/app/actions/social";
import type { MiniProfile } from "@/lib/types";

export const metadata = { title: "Notifications" };

type N = {
  id: string;
  type: "follow" | "follow_request" | "follow_accepted" | "message" | "jam_invite" | "jam_finished" | "jam_line" | "comment";
  read_at: string | null;
  created_at: string;
  jam_id: string | null;
  conversation_id: string | null;
  actor: MiniProfile | null;
  jam: { title: string | null; form: string } | null;
};

function describe(n: N) {
  const who = n.actor?.pen_name ?? "Someone";
  const jamName = n.jam?.title ? `“${n.jam.title}”` : `a ${n.jam?.form ?? "jam"}`;
  switch (n.type) {
    case "follow":
      return { text: `${who} started following you`, href: n.actor ? `/u/${n.actor.pen_name}` : "#" };
    case "follow_request":
      return { text: `${who} asked to follow you`, href: "/requests" };
    case "follow_accepted":
      return { text: `${who} accepted your follow request`, href: n.actor ? `/u/${n.actor.pen_name}` : "#" };
    case "message":
      return { text: `${who} sent you a message`, href: `/messages/${n.conversation_id}` };
    case "jam_invite":
      return { text: `${who} invited you to ${jamName}`, href: `/jams/${n.jam_id}` };
    case "jam_line":
      return { text: `${who} added a line to ${jamName}. Your turn?`, href: `/jams/${n.jam_id}` };
    case "comment":
      return { text: `${who} commented on ${jamName}`, href: `/jams/${n.jam_id}#comments-h` };
    case "jam_finished":
      return { text: `${jamName} is finished and published`, href: `/jams/${n.jam_id}` };
  }
}

export default async function Notifications() {
  const { supabase, profile } = await requireProfile();
  const { data } = await supabase
    .from("notifications")
    .select("id, type, read_at, created_at, jam_id, conversation_id, actor:profiles!notifications_actor_id_fkey(id, pen_name, display_name, avatar_url), jam:jams(title, form)")
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(60);
  const items = (data ?? []) as unknown as N[];

  // Opening this page marks everything (except chats, which clear when opened) as read.
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", profile.id).is("read_at", null).neq("type", "message");

  return (
    <div className="space-y-4">
      <h1 className="font-serif text-2xl font-semibold">Notifications</h1>
      {items.length === 0 && <p className="text-muted">Nothing yet. Start a jam or follow some poets.</p>}
      <ul className="divide-y divide-rule">
        {items.map((n) => {
          const d = describe(n);
          return (
            <li key={n.id} className={`flex items-center gap-3 py-3 ${n.read_at ? "" : "font-medium"}`}>
              {n.actor ? <Avatar profile={n.actor} size={36} /> : <LogoMark size={36} />}
              <Link href={d.href} className="flex-1 text-sm hover:underline">
                {d.text}
                <span className="ml-2 text-xs font-normal text-muted">{timeAgo(n.created_at)}</span>
              </Link>
              {!n.read_at && <span className="size-2 rounded-full bg-marigold" aria-label="new" />}
              {n.type === "follow_request" && n.actor && (
                <div className="flex gap-1">
                  <form action={acceptFollow}>
                    <input type="hidden" name="user_id" value={n.actor.id} />
                    <SubmitButton className="btn btn-primary px-3 py-1 text-xs">Accept</SubmitButton>
                  </form>
                  <form action={removeFollower}>
                    <input type="hidden" name="user_id" value={n.actor.id} />
                    <SubmitButton className="btn btn-ghost px-3 py-1 text-xs">Decline</SubmitButton>
                  </form>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
