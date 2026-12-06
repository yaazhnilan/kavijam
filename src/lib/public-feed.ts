import { createClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import { fetchFeedPage } from "./feed";
import { JAM_SELECT, withSortedLines } from "./queries";
import type { Jam } from "./types";

/**
 * The "For you" feed is the same for everyone, so its pages are cached on the
 * server for a few seconds and shared by every reader. Only personal marks
 * (liked, saved) are read per person.
 */
const CACHE_SECONDS = 10;
/** Expired when someone in the app finishes a poem, so its writers see it at once. */
export const FEED_TAG = "feed";

function anon() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export const cachedFeedPage = unstable_cache(
  async (before: string | null) => {
    const { jams, error } = await fetchFeedPage(anon(), "latest", before);
    return { jams, error: error?.message ?? null };
  },
  ["feed-latest-page"],
  { revalidate: CACHE_SECONDS, tags: [FEED_TAG] },
);

export const cachedLatestFinishedAt = unstable_cache(
  async () => {
    const { data } = await anon().rpc("latest_finished_at");
    return (data as string | null) ?? null;
  },
  ["feed-latest-finished-at"],
  { revalidate: CACHE_SECONDS, tags: [FEED_TAG] },
);

/** Expired when an admin adds or removes a pick. */
export const PICKS_TAG = "picks";

/** The newest editors' picks. The same for everyone, so cached for a minute. */
export const cachedPicks = unstable_cache(
  async () => {
    const { data } = await anon()
      .from("picks")
      .select(`picked_at, jam:jams(${JAM_SELECT})`)
      .order("picked_at", { ascending: false })
      .limit(10);
    return ((data ?? []) as unknown as { jam: Jam | null }[]).flatMap((p) => (p.jam ? [withSortedLines(p.jam)] : []));
  },
  ["editors-picks"],
  { revalidate: 60, tags: [PICKS_TAG] },
);

/** Lets a CDN serve the same answer to everyone for a few seconds. */
export const PUBLIC_CACHE_HEADERS = {
  "Cache-Control": `public, max-age=0, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=30`,
};
