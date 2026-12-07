import { notFound } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Profile } from "./types";

export async function loadProfileContext(supabase: SupabaseClient, pen: string, viewerId: string) {
  const { data } = await supabase.from("profiles").select("*").eq("pen_name", decodeURIComponent(pen).toLowerCase()).maybeSingle();
  if (!data) notFound();
  const target = data as Profile;
  const isMe = target.id === viewerId;
  const [{ data: canView }, { data: stats }, { data: myFollow }, { data: theyFollow }, { data: blocked }, { data: badgeRows }, { data: moods }, { data: acceptsTips }] = await Promise.all([
    supabase.rpc("can_view_profile", { target: target.id }),
    supabase.rpc("profile_stats", { p_user: target.id }),
    supabase.from("follows").select("status").eq("follower_id", viewerId).eq("followee_id", target.id).maybeSingle(),
    supabase.from("follows").select("status").eq("follower_id", target.id).eq("followee_id", viewerId).maybeSingle(),
    supabase.from("blocks").select("blocked_id").eq("blocker_id", viewerId).eq("blocked_id", target.id).maybeSingle(),
    supabase.from("badges").select("badge, earned_at").eq("user_id", target.id).order("earned_at"),
    supabase.rpc("poet_moods", { p_user: target.id }),
    isMe ? Promise.resolve({ data: false }) : supabase.rpc("accepts_tips", { p_user: target.id }),
  ]);
  return {
    target,
    isMe,
    canView: Boolean(canView),
    stats: (stats ?? { poems: 0, jams: 0, followers: 0, following: 0 }) as { poems: number; jams: number; followers: number; following: number },
    followStatus: (myFollow?.status ?? null) as "pending" | "accepted" | null,
    followsMe: theyFollow?.status === "accepted",
    iBlocked: Boolean(blocked),
    badges: (badgeRows ?? []).map((b) => b.badge as string),
    moods: (moods ?? {}) as Record<string, number>,
    acceptsTips: Boolean(acceptsTips),
  };
}
