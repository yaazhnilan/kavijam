"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/** Refreshes the page when a new line lands in this jam. */
export function LiveRefresh({ jamId }: { jamId: string }) {
  const router = useRouter();
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`jam:${jamId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "lines", filter: `jam_id=eq.${jamId}` }, () => router.refresh())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [jamId, router]);
  return null;
}
