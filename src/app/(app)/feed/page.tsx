import Link from "next/link";
import { requireProfile } from "@/lib/session";
import { fetchFeedPage, type FeedTab } from "@/lib/feed";
import { cachedChallenges, cachedFeedPage, cachedPicks } from "@/lib/public-feed";
import { ChallengeCard } from "@/components/ChallengeCard";
import { SwipeFeed } from "@/components/SwipeFeed";
import { EditorsPicks } from "@/components/EditorsPicks";
import { viewerMarks } from "@/lib/viewer";
import { FeedList } from "@/components/FeedList";
import { InstallBanner } from "@/components/InstallApp";
import { DailyPrompt } from "@/components/DailyPrompt";
import { todaysPrompt } from "@/lib/today";

export const metadata = { title: "Feed" };

export default async function Feed({ searchParams }: { searchParams: Promise<{ tab?: string; view?: string }> }) {
  const { supabase, profile } = await requireProfile();
  const params = await searchParams;
  const tab: FeedTab = params.tab === "following" ? "following" : "latest";
  const swipe = params.view === "swipe";
  const [{ jams, error }, prompt, picks, challenges] = await Promise.all([
    tab === "latest" ? cachedFeedPage(null) : fetchFeedPage(supabase, tab),
    todaysPrompt(),
    tab === "latest" && !swipe ? cachedPicks() : Promise.resolve([]),
    swipe ? Promise.resolve(null) : cachedChallenges(),
  ]);
  const [{ liked, saved }, { count: jamsToday }] = await Promise.all([
    viewerMarks(supabase, profile.id, jams.map((j) => j.id)),
    supabase.from("jams").select("id", { count: "exact", head: true }).eq("status", "open").eq("prompt", prompt),
  ]);

  if (swipe) {
    return (
      <div className="space-y-3">
        <FeedTabs tab={tab} swipe />
        {error && <p className="text-danger">Couldn&apos;t load poems: {typeof error === "string" ? error : error.message}</p>}
        <SwipeFeed key={tab} tab={tab} meId={profile.id} initial={jams} initialLiked={[...liked]} initialSaved={[...saved]} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <FeedTabs tab={tab} swipe={false} />
      <InstallBanner />
      <DailyPrompt prompt={prompt} jamsToday={jamsToday ?? 0} />
      {challenges && <ChallengeCard challenge={challenges.current} entries={challenges.entries.length + challenges.inProgress} />}
      {error && <p className="text-danger">Couldn&apos;t load poems: {typeof error === "string" ? error : error.message}</p>}
      <FeedList key={tab} tab={tab} meId={profile.id} initial={jams} initialLiked={[...liked]} initialSaved={[...saved]} between={<EditorsPicks jams={picks} />} />
    </div>
  );
}

function FeedTabs({ tab, swipe }: { tab: FeedTab; swipe: boolean }) {
  const view = swipe ? "&view=swipe" : "";
  return (
    <div className="flex flex-wrap items-start gap-x-5 gap-y-2">
      <nav className="flex flex-wrap gap-x-5" aria-label="Poems from">
        {(["latest", "following"] as const).map((t) => (
          <Link key={t} href={`/feed?tab=${t}${view}`} aria-current={tab === t ? "page" : undefined} className={`flex flex-col items-center gap-1.5 text-[1.1rem] font-bold ${tab === t ? "text-ink" : "text-muted"}`}>
            {t === "latest" ? "For you" : "Following"}
            <span className={`h-[3px] w-[22px] rounded-full ${tab === t ? "bg-marigold" : "bg-transparent"}`} aria-hidden="true" />
          </Link>
        ))}
      </nav>
      <Link href={`/feed?tab=${tab}${swipe ? "" : "&view=swipe"}`} className="ml-auto py-0.5 text-[1rem] text-muted underline-offset-4 hover:underline">
        {swipe ? "List view" : "Swipe view"}
      </Link>
    </div>
  );
}
