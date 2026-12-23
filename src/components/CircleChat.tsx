"use client";

import { useEffect, useRef, useState } from "react";
import { browserClient } from "@/lib/supabase/client";
import { containsProfanity } from "@/lib/profanity";

export type CircleMessage = {
  id: string;
  sender_id: string | null;
  body: string;
  created_at: string;
  sender: { pen_name: string } | null;
};

const SELECT = "id, sender_id, body, created_at, sender:profiles(pen_name)";

/** A circle's group chat. New messages arrive on the circle's own broadcast topic. */
export function CircleChat({ circleId, meId, initial }: { circleId: string; meId: string; initial: CircleMessage[] }) {
  const [messages, setMessages] = useState(initial);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const bottom = useRef<HTMLLIElement>(null);
  const supabase = browserClient();

  useEffect(() => {
    const markRead = () =>
      supabase.from("circle_members").update({ last_read_at: new Date().toISOString() }).eq("circle_id", circleId).eq("user_id", meId).then(() => undefined);
    markRead();
    const channel = supabase
      .channel(`circle:${circleId}`)
      .on("broadcast", { event: "message" }, async ({ payload }) => {
        const { data } = await supabase.from("circle_messages").select(SELECT).eq("id", (payload as { id: string }).id).maybeSingle();
        if (!data) return;
        const m = data as unknown as CircleMessage;
        setMessages((prev) => (prev.some((p) => p.id === m.id) ? prev : [...prev, m]));
        if (m.sender_id !== meId) markRead();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [circleId, meId, supabase]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    if (containsProfanity(body)) return setError("Please keep it kind. Try different words.");
    setSending(true);
    setError(null);
    const { data, error } = await supabase.from("circle_messages").insert({ circle_id: circleId, sender_id: meId, body }).select(SELECT).single();
    setSending(false);
    if (error) return setError(error.message.includes("row-level security") ? "You can't send messages in this circle." : error.message);
    setText("");
    const m = data as unknown as CircleMessage;
    setMessages((prev) => (prev.some((p) => p.id === m.id) ? prev : [...prev, m]));
  }

  return (
    <section className="space-y-3" aria-labelledby="circle-chat-h">
      <h2 id="circle-chat-h" className="font-semibold">Circle chat</h2>
      <ol className="max-h-[50vh] space-y-2 overflow-y-auto" aria-live="polite" aria-label="Messages" tabIndex={0} data-testid="circle-messages">
        {messages.map((m) => {
          const mine = m.sender_id === meId;
          return (
            <li key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 ${mine ? "rounded-br-sm bg-ink text-paper" : "rounded-bl-sm bg-paper-2"}`}>
                {!mine && <p className="text-xs font-semibold text-ink-soft">{m.sender?.pen_name ?? "former poet"}</p>}
                <p dir="auto" className="whitespace-pre-wrap break-words">{m.body}</p>
                <p className={`mt-0.5 text-[0.65rem] ${mine ? "text-paper/80" : "text-muted"}`} suppressHydrationWarning>
                  {new Date(m.created_at).toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" })}
                </p>
              </div>
            </li>
          );
        })}
        {messages.length === 0 && <li className="text-center text-sm text-muted">No messages yet. Say hello to your circle.</li>}
        <li ref={bottom} aria-hidden="true" />
      </ol>
      <form onSubmit={send} className="flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} dir="auto" className="field" placeholder="Message the circle…" aria-label="Message the circle" />
        <button className="btn btn-primary" disabled={sending || !text.trim()}>Send</button>
      </form>
      {error && <p className="text-sm text-danger" role="alert">{error}</p>}
    </section>
  );
}
