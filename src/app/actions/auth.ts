"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fail } from "@/lib/flash";
import { safeNext } from "@/lib/safe-next";

async function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function signUp(formData: FormData) {
  const email = str(formData.get("email")).toLowerCase();
  const password = typeof formData.get("password") === "string" ? (formData.get("password") as string) : "";
  if (!EMAIL.test(email)) return fail("Enter a valid email address");
  if (password.length < 8) return fail("Use a password of at least 8 characters");
  if (password !== formData.get("confirm")) return fail("The two passwords don't match");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${await siteUrl()}/auth/callback?next=/welcome` },
  });
  if (error) return fail(error.message);
  // When email confirmation is off (not recommended), the session starts right away.
  if (data.session) redirect("/welcome");
  redirect(`/check-email?email=${encodeURIComponent(email)}&kind=signup`);
}

export async function signIn(formData: FormData) {
  const email = str(formData.get("email")).toLowerCase();
  const password = typeof formData.get("password") === "string" ? (formData.get("password") as string) : "";
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (/not confirmed/i.test(error.message)) {
      redirect(`/check-email?email=${encodeURIComponent(email)}&kind=signup&unconfirmed=1`);
    }
    return fail(/invalid login/i.test(error.message) ? "Wrong email or password" : error.message, "/");
  }
  redirect(safeNext(formData.get("next")));
}

export async function resendVerification(formData: FormData) {
  const email = str(formData.get("email")).toLowerCase();
  if (!EMAIL.test(email)) return fail("Enter a valid email address");
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: `${await siteUrl()}/auth/callback?next=/welcome` },
  });
  if (error) return fail(error.message);
  redirect(`/check-email?email=${encodeURIComponent(email)}&kind=signup&ok=${encodeURIComponent("We sent another email")}`);
}

export async function requestPasswordReset(formData: FormData) {
  const email = str(formData.get("email")).toLowerCase();
  if (!EMAIL.test(email)) return fail("Enter a valid email address");
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await siteUrl()}/auth/callback?next=/reset-password`,
  });
  if (error) return fail(error.message);
  // Same answer whether or not the account exists, so emails can't be probed.
  redirect(`/check-email?email=${encodeURIComponent(email)}&kind=reset`);
}

export async function updatePassword(formData: FormData) {
  const password = typeof formData.get("password") === "string" ? (formData.get("password") as string) : "";
  if (password.length < 8) return fail("Use a password of at least 8 characters");
  if (password !== formData.get("confirm")) return fail("The two passwords don't match");
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return fail(error.message);
  redirect("/feed?ok=Password updated");
}

/** Supabase hands out a sign-in address even for a provider that is off, and opening it shows an error page. So ask first. */
async function isSwitchedOn(provider: "google" | "apple") {
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
      cache: "no-store",
    });
    const settings = (await res.json()) as { external?: Record<string, boolean> };
    return settings.external?.[provider] !== false;
  } catch {
    return true; // couldn't tell, so let them try
  }
}

async function signInWith(provider: "google" | "apple", label: string, formData: FormData) {
  if (!(await isSwitchedOn(provider))) return fail(`${label} sign-in isn't set up yet. Use email instead.`, "/");
  const supabase = await createClient();
  const next = safeNext(formData.get("next"));
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: `${await siteUrl()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) return fail(`${label} sign-in isn't set up yet. Use email instead.`, "/");
  redirect(data.url);
}

export async function signInWithGoogle(formData: FormData) {
  return signInWith("google", "Google", formData);
}

export async function signInWithApple(formData: FormData) {
  return signInWith("apple", "Apple", formData);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
