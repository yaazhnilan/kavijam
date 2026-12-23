"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { browserClient } from "@/lib/supabase/client";

type Counts = { notifications: number; chats: number };
const Ctx = createContext<Counts>({ notifications: 0, chats: 0 });

export function useUnread() {
  return useContext(Ctx);
}

/** Keeps the header badges fresh: recounts on every navigation and when new notifications or messages arrive. */
export function UnreadProvider({ meId, initial, children }: { meId: string; initial: Counts; children: React.ReactNode }) {
  const [counts, setCounts] = useState(initial);
  const supabase = browserClient();
  const pathname = usePathname();

  const recount = useCallback(async () => {
    const [{ data: me }, { data }] = await Promise.all([
      supabase.from("profiles").select("unread_notifications").eq("id", meId).single(),
      supabase.from("conversation_members").select("last_read_at, conversations(last_message_at)").eq("user_id", meId),
    ]);
    const chats = (data ?? []).filter((m) => {
      const c = m.conversations as unknown as { last_message_at: string } | null;
      return c && new Date(c.last_message_at) > new Date(m.last_read_at);
    }).length;
    setCounts({ notifications: me?.unread_notifications ?? 0, chats });
  }, [meId, supabase]);

  useEffect(() => {
    // Give the page a moment to mark things as read before recounting.
    const t = setTimeout(recount, 400);
    return () => clearTimeout(t);
  }, [pathname, recount]);

  useEffect(() => {
    const channel = supabase
      .channel(`user:${meId}`)
      .on("broadcast", { event: "notify" }, recount)
      .on("broadcast", { event: "message" }, recount)
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [meId, recount, supabase]);

  return <Ctx.Provider value={counts}>{children}</Ctx.Provider>;
}

export function NotificationBadge() {
  const { notifications } = useUnread();
  const pathname = usePathname();
  if (!notifications || pathname === "/notifications") return null;
  return (
    <span className="absolute -right-0.5 -top-0.5 min-w-5 rounded-full bg-marigold px-1 text-center text-[0.7rem] font-bold text-on-marigold">
      {notifications > 99 ? "99+" : notifications}<span className="sr-only"> unread</span>
    </span>
  );
}
