"use server";

import { updateTag } from "next/cache";
import { requireProfile } from "@/lib/session";
import { back, errorText, fail } from "@/lib/flash";
import { CHALLENGE_TAG } from "@/lib/public-feed";
import { containsProfanity } from "@/lib/profanity";

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

/** Admins set (or change) next week's challenge. */
export async function setNextChallenge(formData: FormData) {
  const { supabase, profile } = await requireProfile();
  if (!profile.is_admin) return fail("You can't do that");
  const title = str(formData.get("title"));
  const prompt = str(formData.get("prompt"));
  if (!title || !prompt) return fail("Add a title and a prompt");
  if (containsProfanity(title) || containsProfanity(prompt)) return fail("Please keep it kind. Try different words.");
  const now = new Date();
  const daysToMonday = 7 - ((now.getUTCDay() + 6) % 7);
  const week = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysToMonday)).toISOString().slice(0, 10);
  const { data: existing } = await supabase.from("challenges").select("id").eq("week_start", week).maybeSingle();
  const { error } = existing
    ? await supabase.from("challenges").update({ title, prompt }).eq("id", existing.id)
    : await supabase.from("challenges").insert({ week_start: week, title, prompt, created_by: profile.id });
  if (error) return fail(errorText(error));
  updateTag(CHALLENGE_TAG);
  return back(`Next week's challenge is set: ${title}`);
}
