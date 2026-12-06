import { NextResponse } from "next/server";
import { cachedFeedPage, PUBLIC_CACHE_HEADERS } from "@/lib/public-feed";

/** One page of the "For you" feed. Public and cached, so it costs the database almost nothing per reader. */
export async function GET(req: Request) {
  const before = new URL(req.url).searchParams.get("before");
  if (before && Number.isNaN(Date.parse(before))) return NextResponse.json({ error: "bad cursor" }, { status: 400 });
  const page = await cachedFeedPage(before);
  return NextResponse.json(page, { status: page.error ? 503 : 200, headers: page.error ? undefined : PUBLIC_CACHE_HEADERS });
}
