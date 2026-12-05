/**
 * Sets up push notifications.
 *
 *   npm run push:setup
 *
 * Locally: generates VAPID keys and a webhook secret (once), writes them and
 * the service role key to .env.local, and tells the local database to call
 * http://host.docker.internal:3000/api/push. Restart `npm run dev` after.
 *
 * Hosted: set NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, PUSH_WEBHOOK_SECRET,
 * SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and PUSH_URL (https://<your-domain>/api/push)
 * in the environment, then run it once. Use the same values on your host (e.g. Vercel).
 */
import { execSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";

const ENV_FILE = ".env.local";

function readEnvFile(): Record<string, string> {
  if (!existsSync(ENV_FILE)) return {};
  return Object.fromEntries(
    readFileSync(ENV_FILE, "utf8")
      .split("\n")
      .filter((l) => /^[A-Z0-9_]+=/.test(l))
      .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
  );
}

function localSupabase(): { url: string; service: string } | null {
  try {
    const out = execSync("npx supabase status -o json", { stdio: ["ignore", "pipe", "ignore"] }).toString();
    const s = JSON.parse(out.slice(out.indexOf("{")));
    return { url: s.API_URL, service: s.SECRET_KEY ?? s.SERVICE_ROLE_KEY };
  } catch {
    return null;
  }
}

const file = readEnvFile();
const env = (k: string) => process.env[k] ?? file[k];
const hosted = !!process.env.PUSH_URL;

let pub = env("NEXT_PUBLIC_VAPID_PUBLIC_KEY");
let priv = env("VAPID_PRIVATE_KEY");
let secret = env("PUSH_WEBHOOK_SECRET");
const additions: Record<string, string> = {};
if (!pub || !priv) {
  const keys = webpush.generateVAPIDKeys();
  pub = additions.NEXT_PUBLIC_VAPID_PUBLIC_KEY = keys.publicKey;
  priv = additions.VAPID_PRIVATE_KEY = keys.privateKey;
}
if (!secret) secret = additions.PUSH_WEBHOOK_SECRET = randomBytes(24).toString("hex");
if (!env("VAPID_SUBJECT")) additions.VAPID_SUBJECT = "mailto:admin@example.com";

let url = process.env.SUPABASE_URL ?? env("NEXT_PUBLIC_SUPABASE_URL");
let service = env("SUPABASE_SERVICE_ROLE_KEY");
if (!hosted) {
  const local = localSupabase();
  if (!local) {
    console.error("Start Supabase first (npx supabase start), or set PUSH_URL and the other variables for a hosted project.");
    process.exit(1);
  }
  url = local.url;
  service = local.service;
  if (file.SUPABASE_SERVICE_ROLE_KEY !== service) additions.SUPABASE_SERVICE_ROLE_KEY = service;
}
if (!url || !service) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}

if (!hosted && Object.keys(additions).length) {
  const kept = existsSync(ENV_FILE)
    ? readFileSync(ENV_FILE, "utf8").split("\n").filter((l) => !Object.keys(additions).some((k) => l.startsWith(`${k}=`)))
    : [];
  const lines = [...kept.filter((l, i, a) => !(i === a.length - 1 && l === "")), "", "# Push notifications (npm run push:setup)", ...Object.entries(additions).map(([k, v]) => `${k}=${v}`), ""];
  writeFileSync(ENV_FILE, lines.join("\n"));
  console.log(`Added ${Object.keys(additions).join(", ")} to ${ENV_FILE}.`);
}

async function save() {
  const pushUrl = process.env.PUSH_URL ?? "http://host.docker.internal:3000/api/push";
  const admin = createClient(url, service, { auth: { persistSession: false } });
  const { error } = await admin.rpc("set_push_config", { p_url: pushUrl, p_secret: secret });
  if (error) {
    console.error("Couldn't save the push settings in the database:", error.message);
    process.exit(1);
  }
  console.log(`Database will send push requests to ${pushUrl}.`);
  if (hosted) console.log("Make sure your host has the same NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, PUSH_WEBHOOK_SECRET and SUPABASE_SERVICE_ROLE_KEY.");
  else console.log("Restart `npm run dev` (or rebuild) so the app picks up the new keys.");
}

save();
