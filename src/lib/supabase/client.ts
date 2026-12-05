import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

let shared: SupabaseClient | null = null;

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}

/** One browser client for the whole page, so realtime and auth share a connection. */
export function browserClient() {
  shared ??= createClient();
  return shared;
}

/** The signed-in user's id, read from the local session (no network call). */
export async function myId(): Promise<string | null> {
  const { data } = await browserClient().auth.getSession();
  return data.session?.user.id ?? null;
}
