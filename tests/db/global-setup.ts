import { execSync } from "node:child_process";

/** Reads the local Supabase URL and keys from `supabase status`, so no keys live in the repo. */
export default function setup() {
  if (process.env.SUPABASE_TEST_SERVICE_KEY) return;
  try {
    const out = execSync("npx supabase status -o json", { stdio: ["ignore", "pipe", "ignore"] }).toString();
    const s = JSON.parse(out.slice(out.indexOf("{")));
    process.env.SUPABASE_TEST_URL ??= s.API_URL;
    process.env.SUPABASE_TEST_ANON_KEY ??= s.PUBLISHABLE_KEY ?? s.ANON_KEY;
    process.env.SUPABASE_TEST_SERVICE_KEY ??= s.SECRET_KEY ?? s.SERVICE_ROLE_KEY;
  } catch {
    // Local Supabase isn't running: the database tests skip themselves.
  }
}
