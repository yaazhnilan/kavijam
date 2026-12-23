import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/session";
import { Avatar } from "@/components/Avatar";
import { ChatRoom, type ChatMessage } from "@/components/ChatRoom";
import { SubmitButton } from "@/components/SubmitButton";
import { ReportForm } from "@/components/ReportForm";
import { acceptConversation, declineConversation, toggleMute } from "@/app/actions/messages";
import { block } from "@/app/actions/social";
import { poemLang } from "@/lib/forms";
import type { MiniProfile } from "@/lib/types";

export const metadata = { title: "Chat" };

export default async function Chat({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, profile } = await requireProfile();

  const { data: members } = await supabase
    .from("conversation_members")
    .select("user_id, status, muted, profile:profiles(id, pen_name, display_name, avatar_url)")
    .eq("conversation_id", id);
  const mine = members?.find((m) => m.user_id === profile.id);
  if (!mine) notFound();
  const other = members?.find((m) => m.user_id !== profile.id)?.profile as unknown as MiniProfile | undefined;

  const [{ data: msgs }, { data: blockedEither }] = await Promise.all([
    supabase.from("messages").select("id, sender_id, body, shared_jam_id, created_at, shared:jams(title, form, language)").eq("conversation_id", id).order("created_at", { ascending: true }).limit(200),
    other ? supabase.rpc("is_blocked_between", { a: profile.id, b: other.id }) : Promise.resolve({ data: false }),
  ]);

  await Promise.all([
    supabase.from("conversation_members").update({ last_read_at: new Date().toISOString() }).eq("conversation_id", id).eq("user_id", profile.id),
    supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", profile.id).eq("conversation_id", id).is("read_at", null),
  ]);

  const initial: ChatMessage[] = (msgs ?? []).map((m) => {
    const shared = m.shared as unknown as { title: string | null; form: string; language: string } | null;
    return {
      id: m.id,
      sender_id: m.sender_id,
      body: m.body,
      shared_jam_id: m.shared_jam_id,
      created_at: m.created_at,
      shared_lang: shared?.title ? poemLang(shared.language) : undefined,
      shared_title: shared ? shared.title || `A ${shared.form}` : null,
    };
  });

  const isRequest = mine.status === "request";
  const canSend = !isRequest && !blockedEither && !!other && !profile.suspended_at;
  const reason = !other ? "This poet has left Kavijam." : blockedEither ? "You can't message each other." : profile.suspended_at ? "Your account is suspended." : "";

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center gap-3 border-b border-rule pb-3">
        <Link href="/messages" className="text-muted" aria-label="Back to messages">←</Link>
        {other ? (
          <Link href={`/u/${other.pen_name}`} className="flex min-w-0 items-center gap-2">
            <Avatar profile={other} size={36} />
            <span className="min-w-0 break-words">
              <span className="block font-semibold leading-tight">{other.display_name || other.pen_name}</span>
              <span className="block text-xs text-muted">@{other.pen_name}</span>
            </span>
          </Link>
        ) : (
          <span className="text-muted">former poet</span>
        )}
        <div className="ml-auto flex items-center gap-3">
          {!isRequest && (
            <form action={toggleMute}>
              <input type="hidden" name="conversation_id" value={id} />
              <input type="hidden" name="muted" value={mine.muted ? "1" : "0"} />
              <button className="text-sm text-muted hover:text-ink">{mine.muted ? "Unmute" : "Mute"}</button>
            </form>
          )}
          {other && <ReportForm targetType="user" targetId={other.id} label="Report" />}
        </div>
      </header>

      {isRequest && other && (
        <div className="card space-y-3 p-4">
          <p className="text-sm">
            <strong>@{other.pen_name}</strong> wants to message you. Accept to reply. They won&apos;t know you&apos;ve seen this unless you accept.
          </p>
          <div className="flex flex-wrap gap-2">
            <form action={acceptConversation}>
              <input type="hidden" name="conversation_id" value={id} />
              <SubmitButton>Accept</SubmitButton>
            </form>
            <form action={declineConversation}>
              <input type="hidden" name="conversation_id" value={id} />
              <SubmitButton className="btn btn-ghost">Decline</SubmitButton>
            </form>
            <form action={block}>
              <input type="hidden" name="user_id" value={other.id} />
              <SubmitButton className="btn btn-danger">Block</SubmitButton>
            </form>
          </div>
        </div>
      )}

      <ChatRoom conversationId={id} meId={profile.id} initial={initial} canSend={canSend} disabledReason={isRequest ? "Accept the request to reply." : reason} />

      {initial.filter((m) => m.sender_id && m.sender_id !== profile.id).length > 0 && (
        <details className="text-sm text-muted">
          <summary className="cursor-pointer">Report a message</summary>
          <ul className="mt-2 space-y-2">
            {initial
              .filter((m) => m.sender_id !== profile.id)
              .slice(-10)
              .map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-2">
                  <span lang={m.body ? undefined : m.shared_lang} className="min-w-0 truncate">“{m.body || m.shared_title}”</span>
                  <ReportForm targetType="message" targetId={m.id} />
                </li>
              ))}
          </ul>
        </details>
      )}
    </div>
  );
}
