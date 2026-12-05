import Link from "next/link";
import { requireProfile } from "@/lib/session";
import { fetchFeedPage, type FeedTab } from "@/lib/feed";
import { viewerMarks } from "@/lib/viewer";
import { FeedList } from "@/components/FeedList";
import { InstallBanner } from "@/components/InstallApp";
import { DailyPrompt } from "@/components/DailyPrompt";
import { promptForDay } from "@/lib/prompts";

export const metadata = { title: "Feed" };

export default async function Feed({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { supabase, profile } = await requireProfile();
  const tab: FeedTab = (await searchParams).tab === "following" ? "following" : "latest";
  const { jams, error } = await fetchFeedPage(supabase, tab);
  const [{ liked, saved }, { count: jamsToday }] = await Promise.all([
    viewerMarks(supabase, profile.id, jams.map((j) => j.id)),
    supabase.from("jams").select("id", { count: "exact", head: true }).eq("status", "open").eq("prompt", promptForDay()),
  ]);

  return (
    <div className="space-y-2">
      <InstallBanner />
      <DailyPrompt jamsToday={jamsToday ?? 0} />
      <FeedTabs tab={tab} />
      {error && <p className="text-danger">Couldn&apos;t load poems: {error.message}</p>}
      <FeedList key={tab} tab={tab} meId={profile.id} initial={jams} initialLiked={[...liked]} initialSaved={[...saved]} />
    </div>
  );
}

function FeedTabs({ tab }: { tab: FeedTab }) {
  return (
    <div className="flex gap-2" role="tablist">
      {(["latest", "following"] as const).map((t) => (
        <Link key={t} href={`/feed?tab=${t}`} role="tab" aria-selected={tab === t} className={`btn ${tab === t ? "btn-ink" : "btn-ghost"} px-4 py-1.5`}>
          {t === "latest" ? "Latest" : "Following"}
        </Link>
      ))}
    </div>
  );
}
