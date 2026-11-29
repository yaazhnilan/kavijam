import type { SupabaseClient } from "@supabase/supabase-js";

/** Which of these jams the viewer has liked and saved. */
export async function viewerMarks(supabase: SupabaseClient, userId: string, jamIds: string[]) {
  if (jamIds.length === 0) return { liked: new Set<string>(), saved: new Set<string>() };
  const [{ data: likes }, { data: saves }] = await Promise.all([
    supabase.from("likes").select("jam_id").eq("user_id", userId).in("jam_id", jamIds),
    supabase.from("saves").select("jam_id").eq("user_id", userId).in("jam_id", jamIds),
  ]);
  return {
    liked: new Set((likes ?? []).map((l) => l.jam_id as string)),
    saved: new Set((saves ?? []).map((s) => s.jam_id as string)),
  };
}
