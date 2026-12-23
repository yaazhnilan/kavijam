"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { browserClient } from "@/lib/supabase/client";

export type ChatMessage = {
  id: string;
  sender_id: string | null;
  body: string;
  shared_jam_id: string | null;
  created_at: string;
  shared_title?: string | null;
  shared_lang?: string;
};

export function ChatRoom({
  conversationId,
  meId,
  initial,
  canSend,
  disabledReason,
}: {
  conversationId: string;
  meId: string;
  initial: ChatMessage[];
  canSend: boolean;
  disabledReason?: string;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>(initial);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const supabase = browserClient();

  useEffect(() => {
    const channel = supabase
      .channel(`chat:${conversationId}`)
      .on(
        "broadcast",
        { event: "message" },
        async ({ payload }) => {
          const id = (payload as { id: string }).id;
          const { data } = await supabase.from("messages").select("id, sender_id, body, shared_jam_id, created_at").eq("id", id).maybeSingle();
          if (!data) return;
          const m = data as ChatMessage;
          setMessages((prev) => (prev.some((p) => p.id === m.id) ? prev : [...prev, m]));
          if (m.sender_id !== meId) {
            supabase
              .from("conversation_members")
              .update({ last_read_at: new Date().toISOString() })
              .eq("conversation_id", conversationId)
              .eq("user_id", meId)
              .then(() => undefined);
          }
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, meId, supabase]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    const { data, error } = await supabase
      .from("messages")
      .insert({ conversation_id: conversationId, sender_id: meId, body })
      .select("id, sender_id, body, shared_jam_id, created_at")
      .single();
    setSending(false);
    if (error) {
      setError(error.message.includes("row-level security") ? "You can't send messages in this chat." : error.message);
      return;
    }
    setText("");
    setMessages((prev) => (prev.some((p) => p.id === data.id) ? prev : [...prev, data as ChatMessage]));
  }

  return (
    <div className="flex flex-col gap-3">
      <ol className="space-y-2" aria-live="polite" data-testid="chat-messages">
        {messages.map((m) => {
          const mine = m.sender_id === meId;
          return (
            <li key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 ${mine ? "rounded-br-sm bg-ink text-paper" : "rounded-bl-sm bg-paper-2"}`}>
                {m.shared_jam_id && (
                  <Link href={`/jams/${m.shared_jam_id}`} className="mb-1 block rounded-lg border border-current/20 px-2 py-1 font-serif text-sm underline">
                    <span aria-hidden="true">📜 </span><span lang={m.shared_lang}>{m.shared_title || "Shared a poem"}</span>
                  </Link>
                )}
                {m.body && <p dir="auto" className="whitespace-pre-wrap break-words">{m.body}</p>}
                <p className={`mt-0.5 text-[0.65rem] ${mine ? "text-paper/80" : "text-muted"}`}>
                  {new Date(m.created_at).toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" })}
                </p>
              </div>
            </li>
          );
        })}
        {messages.length === 0 && <li className="text-center text-sm text-muted">Say hello. Maybe start a jam together?</li>}
      </ol>
      <div ref={bottom} />
      {canSend ? (
        <form onSubmit={send} className="sticky bottom-20 flex gap-2 bg-paper py-2 sm:bottom-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={2000}
            dir="auto"
            className="field"
            placeholder="Message…"
            aria-label="Message"
          />
          <button className="btn btn-primary" disabled={sending || !text.trim()}>Send</button>
        </form>
      ) : (
        <p className="text-center text-sm text-muted">{disabledReason}</p>
      )}
      {error && <p className="text-sm text-danger" role="alert">{error}</p>}
    </div>
  );
}
