import Link from "next/link";
import { requireProfile } from "@/lib/session";
import { fetchFeedPage, type FeedTab } from "@/lib/feed";
import { cachedFeedPage } from "@/lib/public-feed";
import { viewerMarks } from "@/lib/viewer";
import { FeedList } from "@/components/FeedList";
import { InstallBanner } from "@/components/InstallApp";
import { DailyPrompt } from "@/components/DailyPrompt";
import { todaysPrompt } from "@/lib/today";

export const metadata = { title: "Feed" };

export default async function Feed({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { supabase, profile } = await requireProfile();
  const tab: FeedTab = (await searchParams).tab === "following" ? "following" : "latest";
  const [{ jams, error }, prompt] = await Promise.all([tab === "latest" ? cachedFeedPage(null) : fetchFeedPage(supabase, tab), todaysPrompt()]);
  const [{ liked, saved }, { count: jamsToday }] = await Promise.all([
    viewerMarks(supabase, profile.id, jams.map((j) => j.id)),
    supabase.from("jams").select("id", { count: "exact", head: true }).eq("status", "open").eq("prompt", prompt),
  ]);

  return (
    <div className="space-y-4">
      <FeedTabs tab={tab} />
      <InstallBanner />
      <DailyPrompt prompt={prompt} jamsToday={jamsToday ?? 0} />
      {error && <p className="text-danger">Couldn&apos;t load poems: {typeof error === "string" ? error : error.message}</p>}
      <FeedList key={tab} tab={tab} meId={profile.id} initial={jams} initialLiked={[...liked]} initialSaved={[...saved]} />
    </div>
  );
}

function FeedTabs({ tab }: { tab: FeedTab }) {
  return (
    <div className="flex gap-5" role="tablist">
      {(["latest", "following"] as const).map((t) => (
        <Link key={t} href={`/feed?tab=${t}`} role="tab" aria-selected={tab === t} className={`flex flex-col items-center gap-1.5 text-[0.95rem] font-semibold ${tab === t ? "text-ink" : "text-muted"}`}>
          {t === "latest" ? "For you" : "Following"}
          <span className={`h-[3px] w-[22px] rounded-full ${tab === t ? "bg-marigold" : "bg-transparent"}`} aria-hidden="true" />
        </Link>
      ))}
    </div>
  );
}
