import type { SupabaseClient } from "@supabase/supabase-js";
import { JAM_SELECT, withSortedLines } from "./queries";
import type { Jam } from "./types";

export const FEED_PAGE = 12;
export type FeedTab = "latest" | "following";

function base(supabase: SupabaseClient, tab: FeedTab) {
  return tab === "following"
    ? supabase.rpc("following_feed").select(JAM_SELECT)
    : supabase.from("jams").select(JAM_SELECT).eq("status", "finished");
}

/** One page of finished poems, newest first, optionally older than `before`. */
export async function fetchFeedPage(supabase: SupabaseClient, tab: FeedTab, before?: string | null) {
  let q = base(supabase, tab);
  if (before) q = q.lt("finished_at", before);
  const { data, error } = await q.order("finished_at", { ascending: false }).limit(FEED_PAGE);
  return { jams: ((data ?? []) as unknown as Jam[]).map(withSortedLines), error };
}

/** A single finished poem, if it belongs in this tab. */
export async function fetchFeedPoem(supabase: SupabaseClient, tab: FeedTab, id: string) {
  const { data } = await base(supabase, tab).eq("id", id).limit(1);
  const jam = (data as unknown as Jam[] | null)?.[0];
  return jam ? withSortedLines(jam) : null;
}
