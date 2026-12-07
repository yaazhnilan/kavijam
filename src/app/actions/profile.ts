"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isLanguage, isLaunchLanguage } from "@/lib/forms";
import { requireProfile, getSession } from "@/lib/session";
import { back, errorText, fail } from "@/lib/flash";

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");
const orNull = (v: string) => (v === "" ? null : v);

export async function completeOnboarding(formData: FormData) {
  const { supabase, user, profile } = await getSession();
  if (!user || !profile) redirect("/");
  const penName = str(formData.get("pen_name")).toLowerCase();
  if (!/^[a-z0-9_]{3,20}$/.test(penName)) {
    return fail("Pen names are 3 to 20 letters, numbers or underscores");
  }
  if (formData.get("pledge") !== "on" || formData.get("age") !== "on" || formData.get("terms") !== "on") {
    return fail("Please take the pledge, confirm your age and accept the terms to continue");
  }
  const languages = formData.getAll("languages").map(String).filter(isLaunchLanguage);
  const now = new Date().toISOString();
  const { error } = await supabase
    .from("profiles")
    .update({
      pen_name: penName,
      display_name: orNull(str(formData.get("display_name"))),
      languages,
      onboarded_at: now,
      pledged_at: now,
    })
    .eq("id", user.id);
  if (error) return fail(errorText(error));
  const next = str(formData.get("next"));
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/feed");
}

async function uploadImage(file: File, userId: string, kind: "avatar" | "cover", supabase: Awaited<ReturnType<typeof requireProfile>>["supabase"]) {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) throw new Error("Use a PNG, JPEG or WebP image");
  if (file.size > 2 * 1024 * 1024) throw new Error("Images must be under 2 MB");
  const ext = file.type.split("/")[1];
  const path = `${userId}/${kind}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from("profile-media").upload(path, file, { upsert: true, contentType: file.type });
  if (error) throw error;
  return supabase.storage.from("profile-media").getPublicUrl(path).data.publicUrl;
}

export async function updateProfile(formData: FormData) {
  const { supabase, user } = await requireProfile();
  const penName = str(formData.get("pen_name")).toLowerCase();
  if (!/^[a-z0-9_]{3,20}$/.test(penName)) return fail("Pen names are 3 to 20 letters, numbers or underscores");
  let link = str(formData.get("link_url"));
  if (link && !/^https?:\/\//i.test(link)) link = `https://${link}`;

  const update: Record<string, unknown> = {
    pen_name: penName,
    display_name: orNull(str(formData.get("display_name"))),
    bio: orNull(str(formData.get("bio")).slice(0, 160)),
    city: orNull(str(formData.get("city"))),
    link_url: orNull(link),
    languages: formData.getAll("languages").map(String).filter((l) => isLanguage(l) && l !== "mixed").slice(0, 10),
    favourite_forms: formData.getAll("favourite_forms").map(String),
  };

  try {
    for (const kind of ["avatar", "cover"] as const) {
      const file = formData.get(kind);
      if (file instanceof File && file.size > 0) update[`${kind}_url`] = await uploadImage(file, user.id, kind, supabase);
      if (formData.get(`remove_${kind}`) === "on") update[`${kind}_url`] = null;
    }
  } catch (e) {
    return fail(errorText(e as Error));
  }

  const { error } = await supabase.from("profiles").update(update).eq("id", user.id);
  if (error) return fail(errorText(error));
  revalidatePath("/", "layout");
  redirect(`/u/${penName}`);
}

export async function updatePrivacy(formData: FormData) {
  const { supabase, user } = await requireProfile();
  const dm = str(formData.get("dm_policy"));
  const { error } = await supabase
    .from("profiles")
    .update({
      is_private: formData.get("is_private") === "on",
      dm_policy: ["everyone", "following", "nobody"].includes(dm) ? dm : "everyone",
    })
    .eq("id", user.id);
  if (error) return fail(errorText(error));
  revalidatePath("/", "layout");
  return back("Privacy settings saved");
}

/** Theme, poem font (Plus extras) and whether others may order prints of poems you wrote in. */
export async function updateExtras(formData: FormData) {
  const { supabase, profile } = await requireProfile();
  const plus = Boolean(profile.plus_until && Date.parse(profile.plus_until) > Date.now());
  const theme = str(formData.get("theme"));
  const font = str(formData.get("poem_font"));
  const update: Record<string, unknown> = { allow_prints: formData.get("allow_prints") === "on" };
  if (plus && ["classic", "dusk", "forest", "rose"].includes(theme)) update.theme = theme;
  if (plus && ["classic", "book", "plain"].includes(font)) update.poem_font = font;
  const { error } = await supabase.from("profiles").update(update).eq("id", profile.id);
  if (error) return fail(errorText(error));
  revalidatePath("/", "layout");
  return back("Saved");
}

export async function togglePin(formData: FormData) {
  const { supabase, profile } = await requireProfile();
  const jamId = str(formData.get("jam_id"));
  const pinned = profile.pinned_jam_ids ?? [];
  let next: string[];
  if (pinned.includes(jamId)) next = pinned.filter((id) => id !== jamId);
  else {
    if (pinned.length >= 3) return fail("You can pin up to 3 poems. Unpin one first.");
    next = [...pinned, jamId];
  }
  const { error } = await supabase.from("profiles").update({ pinned_jam_ids: next }).eq("id", profile.id);
  if (error) return fail(errorText(error));
  revalidatePath("/", "layout");
  return back();
}

export async function deleteAccount(formData: FormData) {
  const { supabase, profile } = await requireProfile();
  if (str(formData.get("confirm")) !== profile.pen_name) {
    return fail("Type your pen name exactly to confirm");
  }
  const { error } = await supabase.rpc("delete_my_account");
  if (error) return fail(errorText(error));
  await supabase.auth.signOut();
  redirect("/?ok=Your account was deleted");
}
