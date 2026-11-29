"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fail } from "@/lib/flash";

async function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

function safeNext(next: FormDataEntryValue | null) {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/") && !n.startsWith("//") ? n : "/feed";
}

export async function signInWithGoogle(formData: FormData) {
  const supabase = await createClient();
  const next = safeNext(formData.get("next"));
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${await siteUrl()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) return fail("Google sign-in isn't set up yet. Try guest play.", "/");
  redirect(data.url);
}

export async function signInAsGuest(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInAnonymously();
  if (error) return fail(error.message, "/");
  redirect(`/welcome?next=${encodeURIComponent(safeNext(formData.get("next")))}`);
}

/** Lets a guest keep everything by linking a Google account. */
export async function linkGoogle() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.linkIdentity({
    provider: "google",
    options: { redirectTo: `${await siteUrl()}/auth/callback?next=/settings` },
  });
  if (error || !data.url) return fail(error?.message ?? "Google sign-in isn't set up yet");
  redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
