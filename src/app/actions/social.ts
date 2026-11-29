"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/session";
import { back, errorText, fail } from "@/lib/flash";

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

export async function follow(formData: FormData) {
  const { supabase } = await requireProfile();
  const { data, error } = await supabase.rpc("follow_user", { p_target: str(formData.get("user_id")) });
  if (error) return fail(errorText(error));
  revalidatePath("/", "layout");
  return back(data === "pending" ? "Follow request sent" : undefined);
}

export async function unfollow(formData: FormData) {
  const { supabase, user } = await requireProfile();
  await supabase.from("follows").delete().eq("follower_id", user.id).eq("followee_id", str(formData.get("user_id")));
  revalidatePath("/", "layout");
  return back();
}

export async function acceptFollow(formData: FormData) {
  const { supabase, user } = await requireProfile();
  const { error } = await supabase
    .from("follows")
    .update({ status: "accepted" })
    .eq("followee_id", user.id)
    .eq("follower_id", str(formData.get("user_id")));
  if (error) return fail(errorText(error));
  revalidatePath("/", "layout");
  return back();
}

/** Declines a request, or removes an existing follower. */
export async function removeFollower(formData: FormData) {
  const { supabase, user } = await requireProfile();
  await supabase.from("follows").delete().eq("followee_id", user.id).eq("follower_id", str(formData.get("user_id")));
  await supabase
    .from("notifications")
    .delete()
    .eq("user_id", user.id)
    .eq("actor_id", str(formData.get("user_id")))
    .eq("type", "follow_request");
  revalidatePath("/", "layout");
  return back();
}

export async function block(formData: FormData) {
  const { supabase, user } = await requireProfile();
  const target = str(formData.get("user_id"));
  if (target === user.id) return fail("You can't block yourself");
  const { error } = await supabase.from("blocks").insert({ blocker_id: user.id, blocked_id: target });
  if (error && !error.message.includes("duplicate")) return fail(errorText(error));
  revalidatePath("/", "layout");
  return back("Blocked. They can't follow, message or join your jams.");
}

export async function unblock(formData: FormData) {
  const { supabase, user } = await requireProfile();
  await supabase.from("blocks").delete().eq("blocker_id", user.id).eq("blocked_id", str(formData.get("user_id")));
  revalidatePath("/", "layout");
  return back("Unblocked");
}

export async function report(formData: FormData) {
  const { supabase, user } = await requireProfile();
  const reason = str(formData.get("reason"));
  if (!reason) return fail("Tell us briefly what's wrong");
  const { error } = await supabase.from("reports").insert({
    reporter_id: user.id,
    target_type: str(formData.get("target_type")),
    target_id: str(formData.get("target_id")),
    reason: reason.slice(0, 500),
  });
  if (error) return fail(errorText(error));
  return back("Thanks. Our moderators will take a look.");
}

export async function markNotificationsRead() {
  const { supabase, user } = await requireProfile();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null);
  revalidatePath("/", "layout");
}
