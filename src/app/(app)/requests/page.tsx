import { requireProfile } from "@/lib/session";
import { PeopleList } from "@/components/PeopleList";
import { SubmitButton } from "@/components/SubmitButton";
import { acceptFollow, removeFollower } from "@/app/actions/social";
import type { MiniProfile } from "@/lib/types";

export const metadata = { title: "Follow requests" };

export default async function Requests() {
  const { supabase, profile } = await requireProfile();
  const { data } = await supabase
    .from("follows")
    .select("follower:profiles!follows_follower_id_fkey(id, pen_name, display_name, avatar_url)")
    .eq("followee_id", profile.id)
    .eq("status", "pending")
    .order("created_at", { ascending: false });
  const people = (data ?? []).map((r) => r.follower as unknown as MiniProfile);

  return (
    <div className="space-y-4">
      <h1 className="font-serif text-2xl font-semibold">Follow requests</h1>
      {!profile.is_private && people.length === 0 && (
        <p className="text-sm text-muted">Your account is public, so people can follow you without a request.</p>
      )}
      <PeopleList
        people={people}
        empty="No pending requests."
        action={(p) => (
          <div className="flex gap-2">
            <form action={acceptFollow}>
              <input type="hidden" name="user_id" value={p.id} />
              <SubmitButton className="btn btn-primary px-3 py-1 text-sm">Accept</SubmitButton>
            </form>
            <form action={removeFollower}>
              <input type="hidden" name="user_id" value={p.id} />
              <SubmitButton className="btn btn-ghost px-3 py-1 text-sm">Decline</SubmitButton>
            </form>
          </div>
        )}
      />
    </div>
  );
}
