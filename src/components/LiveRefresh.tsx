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
      .channel(`lines:${jamId}`)
      .on("broadcast", { event: "line" }, () => router.refresh())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [jamId, router]);
  return null;
}
