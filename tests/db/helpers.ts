import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Filled in by tests/db/global-setup.ts from `supabase status` (local stack only).
export const URL = process.env.SUPABASE_TEST_URL ?? "http://127.0.0.1:54321";
export const ANON = process.env.SUPABASE_TEST_ANON_KEY ?? "";
export const SERVICE = process.env.SUPABASE_TEST_SERVICE_KEY ?? "";

export const admin = createClient(URL, SERVICE || "missing", { auth: { persistSession: false } });

export type Poet = { id: string; pen: string; db: SupabaseClient };

let n = 0;
const run = Date.now().toString(36).slice(-5);

/** A signed-in, onboarded poet. Google users are simulated with email accounts. */
export async function poet(opts: { guest?: boolean; private?: boolean; dm?: "everyone" | "following" | "nobody" } = {}): Promise<Poet> {
  n += 1;
  const pen = `t${run}_${n}`;
  const db = createClient(URL, ANON, { auth: { persistSession: false } });
  if (opts.guest) {
    const { error } = await db.auth.signInAnonymously();
    if (error) throw error;
  } else {
    const email = `${pen}@example.test`;
    const { error: e1 } = await admin.auth.admin.createUser({ email, password: "password123", email_confirm: true });
    if (e1) throw e1;
    const { error: e2 } = await db.auth.signInWithPassword({ email, password: "password123" });
    if (e2) throw e2;
  }
  const { data: u } = await db.auth.getUser();
  const id = u.user!.id;
  const { error } = await db
    .from("profiles")
    .update({ pen_name: pen, onboarded_at: new Date().toISOString(), is_private: !!opts.private, dm_policy: opts.dm ?? "everyone" })
    .eq("id", id);
  if (error) throw error;
  return { id, pen, db };
}

export async function isUp() {
  if (!ANON || !SERVICE) return false;
  try {
    const res = await fetch(`${URL}/rest/v1/`, { headers: { apikey: ANON } });
    return res.status < 500;
  } catch {
    return false;
  }
}
