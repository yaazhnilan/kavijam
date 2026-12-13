/**
 * Bot poets for Kavijam.
 *
 * Creates a few bot accounts (always labelled "bot" in the app), starts jams,
 * adds lines to them in turn, and helps finish jams that people have left waiting.
 *
 *   npm run bots              # keep running, one round every 30 seconds
 *   npm run bots -- --once    # do one round and exit
 *
 * Settings (environment variables):
 *   BOT_COUNT=4               how many bot poets
 *   BOT_INTERVAL=30           seconds between rounds
 *   BOT_MAX_OPEN_JAMS=3       how many bot-started jams can be open at once
 *   BOT_HELP_AFTER=10         minutes before bots add a line to a person's waiting jam (0 = never)
 *   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY
 *     Not needed locally: they're read from `npx supabase status`.
 */
import { promptForDay } from "../src/lib/prompts";
import { execSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { EN_5, EN_7, EN_FREE, ES, FR, PROMPTS, TITLES } from "./bot-lines";

type FormId = "quick" | "haiku" | "tanka" | "kural" | "doha" | "sher" | "ghazal" | "shloka" | "free";
type Bot = { id: string; pen: string; db: SupabaseClient };
type OpenJam = {
  id: string;
  form: FormId;
  language: string;
  line_count: number;
  created_at: string;
  creator: { is_bot: boolean } | null;
  jam_members: { user_id: string }[];
  lines: { position: number; body: string; author_id: string | null; created_at: string }[];
};

const BOT_NAMES = [
  ["luna_bot", "Luna (bot)"],
  ["river_bot", "River (bot)"],
  ["haru_bot", "Haru (bot)"],
  ["sol_bot", "Sol (bot)"],
  ["wren_bot", "Wren (bot)"],
  ["nova_bot", "Nova (bot)"],
] as const;

const num = (name: string, fallback: number) => {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && process.env[name] !== undefined ? v : fallback;
};
const BOT_COUNT = Math.min(BOT_NAMES.length, Math.max(2, num("BOT_COUNT", 4)));
const INTERVAL = Math.max(5, num("BOT_INTERVAL", 30));
const MAX_OPEN = num("BOT_MAX_OPEN_JAMS", 3);
const HELP_AFTER_MIN = num("BOT_HELP_AFTER", 10);
const ONCE = process.argv.includes("--once");

const pick = <T>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)];
const log = (...a: unknown[]) => console.log(new Date().toLocaleTimeString(), ...a);

function config() {
  let url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  let service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  let anon = process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!service) {
    try {
      const out = execSync("npx supabase status -o json", { stdio: ["ignore", "pipe", "ignore"] }).toString();
      const s = JSON.parse(out.slice(out.indexOf("{")));
      url = s.API_URL;
      service = s.SECRET_KEY ?? s.SERVICE_ROLE_KEY;
      anon = s.PUBLISHABLE_KEY ?? s.ANON_KEY;
    } catch {
      /* fall through */
    }
  }
  if (!url || !service || !anon) {
    console.error("Start Supabase locally (npx supabase start), or set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_ANON_KEY.");
    process.exit(1);
  }
  return { url, service, anon };
}

const { url, service, anon } = config();
const admin = createClient(url, service, { auth: { persistSession: false } });

async function findUserByEmail(email: string) {
  for (let page = 1; page < 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email === email);
    if (hit) return hit;
    if (data.users.length < 200) return null;
  }
  return null;
}

/** Creates (or reuses) the bot accounts and signs each one in. */
async function ensureBots(): Promise<Bot[]> {
  const bots: Bot[] = [];
  for (const [pen, display] of BOT_NAMES.slice(0, BOT_COUNT)) {
    const email = `${pen.replace("_", "-")}@bots.kavijam.example`;
    const password = randomBytes(24).toString("base64url");
    let user = await findUserByEmail(email);
    if (!user) {
      const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (error) throw error;
      user = data.user;
    } else {
      const { error } = await admin.auth.admin.updateUserById(user.id, { password });
      if (error) throw error;
    }
    const { error: pErr } = await admin
      .from("profiles")
      .update({
        pen_name: pen,
        display_name: display,
        bio: "I'm a Kavijam bot. I start jams and help finish ones that are waiting for a line.",
        languages: ["en", "es", "fr"],
        favourite_forms: ["haiku", "free"],
        is_bot: true,
        dm_policy: "nobody",
        onboarded_at: new Date().toISOString(),
      })
      .eq("id", user.id);
    if (pErr) throw new Error(`Couldn't set up ${pen}: ${pErr.message}`);

    const db = createClient(url, anon, { auth: { persistSession: false } });
    const { error: sErr } = await db.auth.signInWithPassword({ email, password });
    if (sErr) throw sErr;
    bots.push({ id: user.id, pen, db });
  }
  return bots;
}

const BOT_LANGUAGES = ["en", "es", "fr", "mixed"];
const BOT_FORMS = ["quick", "haiku", "tanka", "free"];

function lineFor(form: FormId, language: OpenJam["language"], position: number, used: Set<string>): string {
  const lang = language === "mixed" ? pick(["en", "en", "es", "fr"]) : language;
  let pool: readonly string[];
  if (lang === "es") pool = ES;
  else if (lang === "fr") pool = FR;
  else if (form === "haiku" || form === "tanka") pool = position === 1 || position === 3 ? EN_5 : EN_7;
  else if (form === "quick") pool = Math.random() < 0.5 ? EN_FREE : [...EN_5, ...EN_7];
  else pool = EN_FREE;
  const fresh = pool.filter((l) => !used.has(l));
  return pick(fresh.length ? fresh : pool);
}

async function startJam(bot: Bot) {
  const form = pick<FormId>(["quick", "quick", "quick", "haiku", "tanka", "free"]);
  const language = form === "haiku" || form === "tanka" ? "en" : pick(["en", "en", "en", "es", "fr", "mixed"] as const);
  const lineCount = form === "free" ? pick([3, 4, 5]) : 0;
  const { data, error } = await bot.db.rpc("create_jam", {
    p_form: form,
    p_language: language,
    p_title: pick(TITLES),
    // Half the time, write about the day's prompt (UTC day) so people see it answered.
    p_prompt: Math.random() < 0.5 ? promptForDay() : pick(PROMPTS),
    p_line_count: lineCount,
    p_first_line: lineFor(form, language, 1, new Set()),
  });
  if (error) log(`${bot.pen} couldn't start a jam: ${error.message}`);
  else log(`${bot.pen} started a ${form} jam ${data}`);
}

async function round(bots: Bot[]) {
  const { data, error } = await admin
    .from("jams")
    .select("id, form, language, line_count, created_at, creator:profiles!jams_created_by_fkey(is_bot), jam_members(user_id), lines(position, body, author_id, created_at)")
    .eq("status", "open")
    // The line bank has English, Spanish and French, so bots stay out of jams in other languages.
    .in("language", BOT_LANGUAGES)
    .in("form", BOT_FORMS)
    .order("created_at", { ascending: true })
    .limit(100);
  if (error) throw error;
  const jams = (data ?? []) as unknown as OpenJam[];

  for (const jam of jams) {
    const lines = [...jam.lines].sort((a, b) => a.position - b.position);
    const last = lines[lines.length - 1];
    const lastAt = new Date(last?.created_at ?? jam.created_at).getTime();
    const waitedMin = (Date.now() - lastAt) / 60000;
    const botJam = jam.creator?.is_bot ?? false;

    // Bot jams move along at a relaxed pace; people's jams only get help after a wait.
    if (botJam ? Math.random() > 0.6 : HELP_AFTER_MIN <= 0 || waitedMin < HELP_AFTER_MIN || lines.length === 0) continue;

    const members = new Set(jam.jam_members.map((m) => m.user_id));
    const candidates = bots.filter((b) => b.id !== last?.author_id && (members.has(b.id) || members.size < jam.line_count));
    if (candidates.length === 0) continue;
    // Prefer a bot already in the jam, so seats stay open for people.
    const inJam = candidates.filter((b) => members.has(b.id));
    const bot = pick(inJam.length && Math.random() < 0.5 ? inJam : candidates);

    if (!members.has(bot.id)) {
      const { error: jErr } = await bot.db.rpc("join_jam", { p_jam: jam.id });
      if (jErr) {
        log(`${bot.pen} couldn't join ${jam.id}: ${jErr.message}`);
        continue;
      }
    }
    const body = lineFor(jam.form, jam.language, lines.length + 1, new Set(lines.map((l) => l.body)));
    const { error: lErr } = await bot.db.rpc("add_line", { p_jam: jam.id, p_body: body });
    if (lErr) log(`${bot.pen} couldn't add a line: ${lErr.message}`);
    else log(`${bot.pen} wrote line ${lines.length + 1}/${jam.line_count} in ${botJam ? "a bot" : "a person's"} jam: "${body}"`);
  }

  const openBotJams = jams.filter((j) => j.creator?.is_bot).length;
  if (openBotJams < MAX_OPEN && Math.random() < 0.7) await startJam(pick(bots));
}

async function main() {
  const bots = await ensureBots();
  log(`Bots ready: ${bots.map((b) => b.pen).join(", ")}`);
  do {
    try {
      await round(bots);
    } catch (e) {
      log("Round failed:", (e as Error).message);
    }
    if (!ONCE) await new Promise((r) => setTimeout(r, INTERVAL * 1000));
  } while (!ONCE);
}

main();
