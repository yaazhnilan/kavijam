"use server";

import { isLaunchLanguage } from "@/lib/forms";
import { redirect } from "next/navigation";
import { revalidatePath, updateTag } from "next/cache";
import { CHALLENGE_TAG, FEED_TAG, PICKS_TAG } from "@/lib/public-feed";
import { requireProfile } from "@/lib/session";
import { back, errorText, fail } from "@/lib/flash";
import { containsProfanity } from "@/lib/profanity";

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export async function createJam(formData: FormData) {
  const { supabase } = await requireProfile();
  const firstLine = str(formData.get("first_line"));
  const title = str(formData.get("title"));
  const prompt = str(formData.get("prompt"));
  if ([firstLine, title, prompt].some(containsProfanity)) return fail("Please keep it kind. Try different words.");
  const language = str(formData.get("language")) || "en";
  if (!isLaunchLanguage(language)) return fail("Choose a language from the list");
  const circleId = str(formData.get("circle_id"));
  const { data, error } = await supabase.rpc(circleId ? "create_circle_jam" : "create_jam", {
    ...(circleId ? { p_circle: circleId } : {}),
    p_form: str(formData.get("form")) || "quick",
    p_language: language,
    p_title: title,
    p_prompt: prompt,
    p_line_count: Number(formData.get("line_count")) || 4,
    p_first_line: firstLine,
  });
  if (error) return fail(errorText(error));
  if (formData.get("challenge") === "1" && !circleId) {
    const { error: chError } = await supabase.rpc("enter_challenge", { p_jam: data });
    if (chError) redirect(`/jams/${data}?error=${encodeURIComponent(errorText(chError))}`);
    updateTag(CHALLENGE_TAG);
  }
  const photo = str(formData.get("photo_path"));
  if (photo) {
    const { error: photoError } = await supabase.rpc("set_jam_photo", { p_jam: data, p_path: photo });
    if (photoError) redirect(`/jams/${data}?error=${encodeURIComponent(errorText(photoError))}`);
  }
  redirect(`/jams/${data}`);
}

/** The jam's starter can add, change or remove its photo while it is open. */
export async function setJamPhoto(formData: FormData) {
  const { supabase } = await requireProfile();
  const jamId = str(formData.get("jam_id"));
  const { error } = await supabase.rpc("set_jam_photo", { p_jam: jamId, p_path: str(formData.get("photo_path")) || null });
  if (error) return fail(errorText(error));
  revalidatePath(`/jams/${jamId}`);
  return back();
}

/** Quick match: a seat in an open jam that needs a line, or a new jam if none is free. */
export async function quickMatch() {
  const { supabase } = await requireProfile();
  const { data, error } = await supabase.rpc("quick_match", {});
  if (error) return fail(errorText(error));
  if (!data) redirect("/jams/new?matched=none");
  redirect(`/jams/${data}`);
}

export async function joinJam(formData: FormData) {
  const { supabase } = await requireProfile();
  const jamId = str(formData.get("jam_id"));
  const { error } = await supabase.rpc("join_jam", { p_jam: jamId });
  if (error) return fail(errorText(error));
  revalidatePath(`/jams/${jamId}`);
  return back();
}

export async function joinByCode(formData: FormData) {
  const { supabase } = await requireProfile();
  const { data, error } = await supabase.rpc("join_jam_by_code", { p_code: str(formData.get("code")) });
  if (error) return fail(errorText(error));
  redirect(`/jams/${data}`);
}

export async function leaveJam(formData: FormData) {
  const { supabase, user } = await requireProfile();
  const jamId = str(formData.get("jam_id"));
  const { error, count } = await supabase
    .from("jam_members")
    .delete({ count: "exact" })
    .eq("jam_id", jamId)
    .eq("user_id", user.id);
  if (error) return fail(errorText(error));
  if (!count) return fail("You can't leave a jam after writing in it");
  redirect("/jams");
}

/** Rules the database refuses with. Anything else (no connection, a restart) is worth another try. */
const REFUSED = /^(P0001|42501|22|23)/;

/** Adds a line at its place in the poem. `refused` says why not. Throws when it's worth trying again. */
export async function sendLine(jamId: string, text: string, position: number): Promise<{ refused?: string }> {
  const { supabase } = await requireProfile();
  const body = str(text);
  if (!body) return { refused: "Write a line first" };
  if (body.length > 200) return { refused: "Lines can be up to 200 characters" };
  if (containsProfanity(body)) return { refused: "Please keep it kind. Try different words." };
  const { error } = await supabase.rpc("add_line_at", { p_jam: str(jamId), p_body: body, p_position: Number(position) || 0 });
  if (error && !REFUSED.test(error.code ?? "")) throw new Error("line not sent");
  revalidatePath(`/jams/${str(jamId)}`);
  if (error) {
    const why = errorText(error);
    return { refused: why[0].toUpperCase() + why.slice(1) };
  }
  // That line may have finished the poem: show it in the shared feed straight away.
  const { data: jam } = await supabase.from("jams").select("status").eq("id", str(jamId)).single();
  if (jam?.status === "finished") updateTag(FEED_TAG);
  return {};
}

/** The same, for a form sent before the page has loaded fully. */
export async function addLine(formData: FormData) {
  const { refused } = await sendLine(str(formData.get("jam_id")), str(formData.get("body")), Number(formData.get("position")));
  return refused ? fail(refused) : back();
}

export async function toggleLike(formData: FormData) {
  const { supabase, user } = await requireProfile();
  const jamId = str(formData.get("jam_id"));
  if (formData.get("liked") === "1") {
    await supabase.from("likes").delete().eq("jam_id", jamId).eq("user_id", user.id);
  } else {
    const { error } = await supabase.from("likes").insert({ jam_id: jamId, user_id: user.id });
    if (error && !error.message.includes("duplicate")) return fail(errorText(error));
  }
  revalidatePath("/", "layout");
  return back();
}

export async function toggleSave(formData: FormData) {
  const { supabase, user } = await requireProfile();
  const jamId = str(formData.get("jam_id"));
  if (formData.get("saved") === "1") {
    await supabase.from("saves").delete().eq("jam_id", jamId).eq("user_id", user.id);
  } else {
    const { error } = await supabase.from("saves").insert({ jam_id: jamId, user_id: user.id });
    if (error && !error.message.includes("duplicate")) return fail(errorText(error));
  }
  revalidatePath("/", "layout");
  return back();
}

export async function inviteToJam(formData: FormData) {
  const { supabase } = await requireProfile();
  const { error } = await supabase.rpc("invite_to_jam", {
    p_jam: str(formData.get("jam_id")),
    p_target: str(formData.get("user_id")),
  });
  if (error) return fail(errorText(error));
  return back("Invite sent");
}

/** Admins add a finished poem to, or take it off, the editors' picks. */
export async function togglePick(formData: FormData) {
  const { supabase, profile } = await requireProfile();
  if (!profile.is_admin) return fail("You can't do that");
  const jamId = str(formData.get("jam_id"));
  const { error } =
    formData.get("picked") === "1"
      ? await supabase.from("picks").delete().eq("jam_id", jamId)
      : await supabase.from("picks").insert({ jam_id: jamId, picked_by: profile.id });
  if (error) return fail(errorText(error));
  updateTag(PICKS_TAG);
  revalidatePath(`/jams/${jamId}`);
  return back(formData.get("picked") === "1" ? "Removed from editors' picks" : "Added to editors' picks");
}

export async function addComment(formData: FormData) {
  const { supabase, user } = await requireProfile();
  const jamId = str(formData.get("jam_id"));
  const body = str(formData.get("body")).slice(0, 500);
  if (!body) return fail("Write something first");
  if (containsProfanity(body)) return fail("Please keep it kind. Try different words.");
  const { error } = await supabase.from("comments").insert({ jam_id: jamId, author_id: user.id, body });
  if (error) return fail(errorText(error));
  revalidatePath(`/jams/${jamId}`);
  return back();
}

export async function deleteComment(formData: FormData) {
  const { supabase } = await requireProfile();
  const id = str(formData.get("comment_id"));
  const { error, count } = await supabase.from("comments").delete({ count: "exact" }).eq("id", id);
  if (error) return fail(errorText(error));
  if (!count) return fail("You can't delete that comment");
  return back("Comment deleted");
}
