import Link from "next/link";
import { requireProfile } from "@/lib/session";
import { loadProfileContext } from "@/lib/profile";
import { JAM_SELECT, withSortedLines } from "@/lib/queries";
import { viewerMarks } from "@/lib/viewer";
import { ProfileHeader } from "@/components/ProfileHeader";
import { PoemCard } from "@/components/PoemCard";
import type { Jam } from "@/lib/types";

type Tab = "poems" | "jams" | "saved" | "liked";

export async function generateMetadata({ params }: { params: Promise<{ pen: string }> }) {
  return { title: `@${decodeURIComponent((await params).pen)}` };
}

export default async function ProfilePage({ params, searchParams }: { params: Promise<{ pen: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { pen } = await params;
  const { supabase, profile: me } = await requireProfile();
  const ctx = await loadProfileContext(supabase, pen, me.id);
  const requested = (await searchParams).tab as Tab | undefined;
  const tabs: Tab[] = ctx.isMe ? ["poems", "jams", "saved", "liked"] : ["poems", "jams"];
  const tab: Tab = requested && tabs.includes(requested) ? requested : "poems";

  let jams: Jam[] = [];
  let pinned: Jam[] = [];
  if (ctx.canView) {
    let ids: string[] = [];
    if (tab === "saved" || tab === "liked") {
      const { data } = await supabase.from(tab === "saved" ? "saves" : "likes").select("jam_id").eq("user_id", ctx.target.id).order("created_at", { ascending: false }).limit(50);
      ids = (data ?? []).map((r) => r.jam_id as string);
    } else {
      const { data } = await supabase.from("jam_members").select("jam_id").eq("user_id", ctx.target.id).order("joined_at", { ascending: false }).limit(100);
      ids = (data ?? []).map((r) => r.jam_id as string);
    }
    if (ids.length) {
      let q = supabase.from("jams").select(JAM_SELECT).in("id", ids);
      if (tab === "poems") q = q.eq("status", "finished");
      if (tab === "jams") q = q.eq("status", "open");
      if (tab === "saved" || tab === "liked") q = q.eq("status", "finished");
      const { data } = await q.order("created_at", { ascending: false }).limit(50);
      jams = ((data ?? []) as unknown as Jam[]).map(withSortedLines);
    }
    if (tab === "poems" && ctx.target.pinned_jam_ids.length) {
      const { data } = await supabase.from("jams").select(JAM_SELECT).in("id", ctx.target.pinned_jam_ids);
      pinned = ((data ?? []) as unknown as Jam[]).map(withSortedLines);
      jams = jams.filter((j) => !ctx.target.pinned_jam_ids.includes(j.id));
    }
  }
  const { liked, saved } = await viewerMarks(supabase, me.id, [...pinned, ...jams].map((j) => j.id));
  const pinFlag = (id: string) => (ctx.isMe ? ctx.target.pinned_jam_ids.includes(id) : undefined);

  return (
    <div className="space-y-8">
      <ProfileHeader ctx={ctx} viewerIsGuest={me.is_guest} />

      {!ctx.canView ? (
        <div className="card p-6 text-center">
          <p className="font-serif text-lg">This account is private.</p>
          <p className="text-sm text-muted">Follow @{ctx.target.pen_name} to see their poems.</p>
        </div>
      ) : (
        <>
          <nav className="flex gap-2 overflow-x-auto" role="tablist">
            {tabs.map((t) => (
              <Link key={t} role="tab" aria-selected={tab === t} href={`/u/${ctx.target.pen_name}?tab=${t}`} className={`btn ${tab === t ? "btn-ink" : "btn-ghost"} px-4 py-1.5 capitalize`}>
                {t === "jams" ? "In progress" : t}
              </Link>
            ))}
          </nav>

          {pinned.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-sm font-semibold text-ink-soft">Pinned</h2>
              {pinned.map((j) => (
                <PoemCard key={j.id} jam={j} liked={liked.has(j.id)} saved={saved.has(j.id)} pinned={pinFlag(j.id)} />
              ))}
            </section>
          )}

          <section className="space-y-8">
            {jams.length === 0 && pinned.length === 0 && <p className="text-muted">Nothing here yet.</p>}
            {jams.map((j) => (
              <PoemCard key={j.id} jam={j} liked={liked.has(j.id)} saved={saved.has(j.id)} pinned={tab === "poems" ? pinFlag(j.id) : undefined} />
            ))}
          </section>
        </>
      )}
    </div>
  );
}
