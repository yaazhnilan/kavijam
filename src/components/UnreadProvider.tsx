"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Counts = { notifications: number; chats: number };
const Ctx = createContext<Counts>({ notifications: 0, chats: 0 });

export function useUnread() {
  return useContext(Ctx);
}

/** Keeps the header badges fresh: recounts on every navigation and when new notifications or messages arrive. */
export function UnreadProvider({ meId, initial, children }: { meId: string; initial: Counts; children: React.ReactNode }) {
  const [counts, setCounts] = useState(initial);
  const supabase = useRef(createClient()).current;
  const pathname = usePathname();

  const recount = useCallback(async () => {
    const [{ count }, { data }] = await Promise.all([
      supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", meId).is("read_at", null).neq("type", "message"),
      supabase.from("conversation_members").select("last_read_at, conversations(last_message_at)").eq("user_id", meId),
    ]);
    const chats = (data ?? []).filter((m) => {
      const c = m.conversations as unknown as { last_message_at: string } | null;
      return c && new Date(c.last_message_at) > new Date(m.last_read_at);
    }).length;
    setCounts({ notifications: count ?? 0, chats });
  }, [meId, supabase]);

  useEffect(() => {
    // Give the page a moment to mark things as read before recounting.
    const t = setTimeout(recount, 400);
    return () => clearTimeout(t);
  }, [pathname, recount]);

  useEffect(() => {
    const channel = supabase
      .channel(`unread:${meId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${meId}` }, recount)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, recount)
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
    <span className="absolute -right-0.5 -top-0.5 min-w-5 rounded-full bg-marigold px-1 text-center text-[0.7rem] font-bold text-[#241503]">
      {notifications > 99 ? "99+" : notifications}
    </span>
  );
}
