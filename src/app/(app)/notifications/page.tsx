import Link from "next/link";
import { requireProfile } from "@/lib/session";
import { timeAgo } from "@/lib/queries";
import { Avatar } from "@/components/Avatar";
import { LogoMark } from "@/components/Logo";
import { SubmitButton } from "@/components/SubmitButton";
import { acceptFollow, removeFollower } from "@/app/actions/social";
import type { MiniProfile } from "@/lib/types";
import { poemLang } from "@/lib/forms";
import { describe, type Notice } from "@/lib/notice";

export const metadata = { title: "Notifications" };

type N = Notice & { id: string; read_at: string | null; created_at: string; actor: MiniProfile | null };

/** The notice, with the poem's title marked in the poem's language. */
function NoticeText({ text, title, language }: { text: string; title?: string | null; language?: string }) {
  const at = title ? text.indexOf(`“${title}”`) : -1;
  if (!title || !language || at < 0) return text;
  return <>{text.slice(0, at)}<span lang={poemLang(language)}>“{title}”</span>{text.slice(at + title.length + 2)}</>;
}

export default async function Notifications() {
  const { supabase, profile } = await requireProfile();
  const { data } = await supabase
    .from("notifications")
    .select("id, type, detail, read_at, created_at, jam_id, conversation_id, actor:profiles!notifications_actor_id_fkey(id, pen_name, display_name, avatar_url), jam:jams(title, form, language)")
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(60);
  const items = (data ?? []) as unknown as N[];

  // Opening this page marks everything (except chats, which clear when opened) as read.
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", profile.id).is("read_at", null).neq("type", "message");

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Notifications</h1>
      {items.length === 0 && <p className="text-muted">Nothing yet. Start a jam or follow some poets.</p>}
      <ul className="divide-y divide-rule">
        {items.map((n) => {
          const d = describe(n);
          return (
            <li key={n.id} className={`flex items-center gap-3 py-3 ${n.read_at ? "" : "font-medium"}`}>
              {n.actor ? <Avatar profile={n.actor} size={36} /> : <LogoMark size={36} />}
              <Link href={d.href} className="flex-1 text-sm hover:underline">
                <NoticeText text={d.text} title={n.jam?.title} language={n.jam?.language} />
                <span className="ml-2 text-xs font-normal text-muted">{timeAgo(n.created_at)}</span>
              </Link>
              {!n.read_at && <span className="size-2 shrink-0 rounded-full bg-marigold"><span className="sr-only">new</span></span>}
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
