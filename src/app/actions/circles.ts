"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/session";
import { back, errorText, fail } from "@/lib/flash";
import { containsProfanity } from "@/lib/profanity";

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

export async function createCircle(formData: FormData) {
  const { supabase } = await requireProfile();
  const name = str(formData.get("name"));
  const about = str(formData.get("about"));
  if (name.length < 2) return fail("Give your circle a name");
  if (containsProfanity(name) || containsProfanity(about)) return fail("Please keep it kind. Try different words.");
  const { data, error } = await supabase.rpc("create_circle", { p_name: name, p_about: about });
  if (error) return fail(errorText(error));
  redirect(`/circles/${data}`);
}

export async function joinCircle(formData: FormData) {
  const { supabase } = await requireProfile();
  const { data, error } = await supabase.rpc("join_circle", { p_code: str(formData.get("code")) });
  if (error) return fail(errorText(error));
  redirect(`/circles/${data}`);
}

export async function leaveCircle(formData: FormData) {
  const { supabase, profile } = await requireProfile();
  const id = str(formData.get("circle_id"));
  const { error, count } = await supabase.from("circle_members").delete({ count: "exact" }).eq("circle_id", id).eq("user_id", profile.id);
  if (error) return fail(errorText(error));
  if (!count) return fail("The circle's starter can't leave it. Delete the circle instead.");
  redirect("/circles");
}

export async function removeFromCircle(formData: FormData) {
  const { supabase } = await requireProfile();
  const id = str(formData.get("circle_id"));
  const { error, count } = await supabase.from("circle_members").delete({ count: "exact" }).eq("circle_id", id).eq("user_id", str(formData.get("user_id")));
  if (error) return fail(errorText(error));
  if (!count) return fail("You can't remove that poet");
  revalidatePath(`/circles/${id}`);
  return back("Removed from the circle");
}

export async function deleteCircle(formData: FormData) {
  const { supabase } = await requireProfile();
  const id = str(formData.get("circle_id"));
  if (formData.get("confirm") !== "on") return fail("Tick the box to confirm");
  const { error, count } = await supabase.from("circles").delete({ count: "exact" }).eq("id", id);
  if (error) return fail(errorText(error));
  if (!count) return fail("Only the circle's starter can delete it");
  redirect("/circles");
}
