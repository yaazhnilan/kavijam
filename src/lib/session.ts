import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export const getSession = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null as Profile | null };
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  return { supabase, user, profile: profile as Profile | null };
});

/** For pages that need a signed-in, onboarded poet. */
export async function requireProfile() {
  const session = await getSession();
  if (!session.user || !session.profile) redirect("/");
  if (!session.profile.onboarded_at) redirect("/welcome");
  return session as typeof session & { profile: Profile };
}
