import Link from "next/link";
import { requireProfile } from "@/lib/session";
import { JAM_SELECT, withSortedLines } from "@/lib/queries";
import { viewerMarks } from "@/lib/viewer";
import { PoemCard } from "@/components/PoemCard";
import type { Jam } from "@/lib/types";

export const metadata = { title: "Feed" };

export default async function Feed({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { supabase, profile } = await requireProfile();
  const tab = (await searchParams).tab === "following" ? "following" : "latest";

  const query =
    tab === "following"
      ? supabase.rpc("following_feed").select(JAM_SELECT).limit(30)
      : supabase.from("jams").select(JAM_SELECT).eq("status", "finished").order("finished_at", { ascending: false }).limit(30);
  const { data, error } = await query;
  const jams = ((data ?? []) as unknown as Jam[]).map(withSortedLines);
  const { liked, saved } = await viewerMarks(supabase, profile.id, jams.map((j) => j.id));

  return (
    <div className="space-y-6">
      <div className="flex gap-2" role="tablist">
        {(["latest", "following"] as const).map((t) => (
          <Link key={t} href={`/feed?tab=${t}`} role="tab" aria-selected={tab === t} className={`btn ${tab === t ? "btn-ink" : "btn-ghost"} px-4 py-1.5`}>
            {t === "latest" ? "Latest" : "Following"}
          </Link>
        ))}
      </div>

      {error && <p className="text-danger">Couldn&apos;t load poems: {error.message}</p>}

      {jams.length === 0 && !error && (
        <div className="card space-y-3 p-6 text-center">
          <p className="font-serif text-lg">
            {tab === "following" ? "No poems from people you follow yet." : "No finished poems yet. Be the first."}
          </p>
          <div className="flex justify-center gap-2">
            <Link href="/jams/new" className="btn btn-primary">Start a jam</Link>
            <Link href="/jams" className="btn btn-ghost">Join one</Link>
          </div>
        </div>
      )}

      <div className="space-y-8">
        {jams.map((j) => (
          <PoemCard key={j.id} jam={j} liked={liked.has(j.id)} saved={saved.has(j.id)} />
        ))}
      </div>
    </div>
  );
}
