import Link from "next/link";
import { requireProfile } from "@/lib/session";
import { timeAgo } from "@/lib/queries";
import { Avatar } from "@/components/Avatar";
import type { MiniProfile } from "@/lib/types";

export const metadata = { title: "Messages" };

type Row = {
  conversation_id: string;
  status: "accepted" | "request";
  muted: boolean;
  last_read_at: string;
  conversations: {
    last_message_at: string;
    conversation_members: { user_id: string; profile: MiniProfile }[];
    messages: { body: string; shared_jam_id: string | null; sender_id: string | null; created_at: string }[];
  };
};

export default async function Inbox({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { supabase, profile } = await requireProfile();
  const tab = (await searchParams).tab === "requests" ? "requests" : "chats";
  const { data } = await supabase
    .from("conversation_members")
    .select(
      "conversation_id, status, muted, last_read_at, conversations(last_message_at, conversation_members(user_id, profile:profiles(id, pen_name, display_name, avatar_url)), messages(body, shared_jam_id, sender_id, created_at))",
    )
    .eq("user_id", profile.id)
    .order("created_at", { referencedTable: "conversations.messages", ascending: false })
    .limit(1, { referencedTable: "conversations.messages" });

  const rows = ((data ?? []) as unknown as Row[])
    .filter((r) => r.conversations && r.conversations.messages.length > 0)
    .sort((a, b) => b.conversations.last_message_at.localeCompare(a.conversations.last_message_at));
  const chats = rows.filter((r) => r.status === "accepted");
  const requests = rows.filter((r) => r.status === "request");
  const list = tab === "requests" ? requests : chats;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Messages</h1>
      <nav className="flex flex-wrap gap-2" aria-label="Kinds of messages">
        <Link href="/messages" aria-current={tab === "chats" ? "page" : undefined} className={`btn ${tab === "chats" ? "btn-ink" : "btn-ghost"} px-4 py-1.5`}>Chats</Link>
        <Link href="/messages?tab=requests" aria-current={tab === "requests" ? "page" : undefined} className={`btn ${tab === "requests" ? "btn-ink" : "btn-ghost"} px-4 py-1.5`}>
          Requests{requests.length ? ` (${requests.length})` : ""}
        </Link>
        <Link href="/circles" className="btn btn-ghost px-4 py-1.5">Circles</Link>
      </nav>
      {tab === "requests" && <p className="text-sm text-muted">Messages from people you don&apos;t follow. They won&apos;t know you&apos;ve seen them until you accept.</p>}
      {list.length === 0 ? (
        <p className="text-muted">{tab === "requests" ? "No message requests." : "No chats yet. Open a poet's profile and tap Message."}</p>
      ) : (
        <ul className="divide-y divide-rule">
          {list.map((r) => {
            const other = r.conversations.conversation_members.find((m) => m.user_id !== profile.id)?.profile;
            const last = r.conversations.messages[0];
            const unread = new Date(r.conversations.last_message_at) > new Date(r.last_read_at);
            return (
              <li key={r.conversation_id}>
                <Link href={`/messages/${r.conversation_id}`} className="flex items-center gap-3 py-3">
                  <Avatar profile={other ?? null} size={44} />
                  <span className="min-w-0 flex-1">
                    <span className={`block ${unread ? "font-semibold" : "font-medium"}`}>
                      {other?.display_name || other?.pen_name || "former poet"} {r.muted && <span className="text-xs text-muted">· muted</span>}
                    </span>
                    <span className={`block truncate text-sm ${unread ? "text-ink" : "text-muted"}`}>
                      {last.sender_id === profile.id ? "You: " : ""}
                      {last.shared_jam_id && !last.body ? "Shared a poem" : last.body}
                    </span>
                  </span>
                  <span className="text-xs text-muted">{timeAgo(last.created_at)}</span>
                  {unread && <span className="size-2.5 shrink-0 rounded-full bg-marigold"><span className="sr-only">unread</span></span>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
