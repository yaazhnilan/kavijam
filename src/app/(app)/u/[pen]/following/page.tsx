import Link from "next/link";
import { requireProfile } from "@/lib/session";
import { loadProfileContext } from "@/lib/profile";
import { PeopleList } from "@/components/PeopleList";
import type { MiniProfile } from "@/lib/types";

export const metadata = { title: "Following" };

export default async function Page({ params }: { params: Promise<{ pen: string }> }) {
  const { pen } = await params;
  const { supabase, profile: me } = await requireProfile();
  const ctx = await loadProfileContext(supabase, pen, me.id);
  let people: MiniProfile[] = [];
  if (ctx.canView) {
    const { data } = await supabase
      .from("follows")
      .select("followee:profiles!follows_followee_id_fkey(id, pen_name, display_name, avatar_url)")
      .eq("follower_id", ctx.target.id)
      .eq("status", "accepted")
      .order("created_at", { ascending: false })
      .limit(200);
    people = (data ?? []).map((r) => r.followee as unknown as MiniProfile);
  }
  return (
    <div className="space-y-4">
      <Link href={`/u/${ctx.target.pen_name}`} className="text-sm text-muted">← @{ctx.target.pen_name}</Link>
      <h1 className="font-serif text-2xl font-semibold">Following</h1>
      {!ctx.canView ? (
        <p className="text-muted">This account is private.</p>
      ) : (
        <PeopleList
          people={people}
          empty="No one yet."
        />
      )}
    </div>
  );
}
