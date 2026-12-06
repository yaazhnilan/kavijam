import { NextResponse } from "next/server";
import { cachedLatestFinishedAt, PUBLIC_CACHE_HEADERS } from "@/lib/public-feed";

/** When the newest poem was finished. Feeds ask this every few seconds instead of keeping a live connection. */
export async function GET() {
  return NextResponse.json({ latest: await cachedLatestFinishedAt() }, { headers: PUBLIC_CACHE_HEADERS });
}
