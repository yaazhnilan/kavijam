/**
 * Load test: simulated readers using the app the way an open phone does.
 *
 *   npm run load-test -- --users 10000 --seconds 120 --url https://staging.example.com
 *
 * Each simulated reader:
 *   - asks "anything new?" (/api/feed/latest) every 10 seconds, like an open feed
 *   - loads a feed page (/api/feed) now and then, like scrolling
 *   - opens a finished poem straight from the database API now and then
 *   - reads the editors' picks now and then
 *
 * Run it against a test copy, never against the live app. It prints how many
 * requests were made, how many failed, and how long the slowest ones took.
 */
import { execSync } from "node:child_process";

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const USERS = Number(arg("users", "1000"));
const SECONDS = Number(arg("seconds", "60"));
const APP = arg("url", "http://localhost:3000");
const POLL_MS = 10_000;

function supabase() {
  let url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  let anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    const s = JSON.parse(execSync("npx supabase status -o json", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
    url = s.API_URL;
    anon = s.ANON_KEY;
  }
  return { url: url!, anon: anon! };
}

type Stat = { ms: number[]; errors: number };
const stats: Record<string, Stat> = {};
async function hit(name: string, url: string, headers?: Record<string, string>) {
  const s = (stats[name] ??= { ms: [], errors: 0 });
  const t = performance.now();
  try {
    const res = await fetch(url, { headers });
    await res.arrayBuffer();
    if (!res.ok) s.errors++;
  } catch {
    s.errors++;
  }
  s.ms.push(performance.now() - t);
}

const pct = (xs: number[], p: number) => {
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted.length ? Math.round(sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]) : 0;
};

async function main() {
  const db = supabase();
  const ids: string[] = await fetch(`${db.url}/rest/v1/jams?select=id&status=eq.finished&limit=200`, { headers: { apikey: db.anon } })
    .then((r) => r.json())
    .then((rows: { id: string }[]) => rows.map((r) => r.id));
  const picks = `${db.url}/rest/v1/picks?select=picked_at,jam:jams(*,lines(id,position,body))&order=picked_at.desc&limit=10`;
  const poem = `${db.url}/rest/v1/jams?select=*,lines(id,position,body,author:profiles(id,pen_name))&id=eq.`;

  console.log(`${USERS} simulated readers for ${SECONDS}s against ${APP}`);
  const end = Date.now() + SECONDS * 1000;
  const reader = async () => {
    // Spread readers out so they don't all ask at the same instant.
    await new Promise((r) => setTimeout(r, Math.random() * POLL_MS));
    while (Date.now() < end) {
      const work = [hit("feed check", `${APP}/api/feed/latest`)];
      if (Math.random() < 0.2) work.push(hit("feed page", `${APP}/api/feed`));
      if (Math.random() < 0.05) work.push(hit("picks", picks, { apikey: db.anon }));
      if (ids.length && Math.random() < 0.2) work.push(hit("open a poem", poem + ids[Math.floor(Math.random() * ids.length)], { apikey: db.anon }));
      await Promise.all(work);
      await new Promise((r) => setTimeout(r, POLL_MS));
    }
  };
  await Promise.all(Array.from({ length: USERS }, reader));

  console.log("\nrequest       count  errors  p50 ms  p95 ms  p99 ms");
  for (const [name, s] of Object.entries(stats)) {
    console.log(`${name.padEnd(13)} ${String(s.ms.length).padStart(5)}  ${String(s.errors).padStart(6)}  ${String(pct(s.ms, 50)).padStart(6)}  ${String(pct(s.ms, 95)).padStart(6)}  ${String(pct(s.ms, 99)).padStart(6)}`);
  }
}

main();
