import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

/** For uptime monitors: checks that the app can reach the database, and how fast. */
export async function GET() {
  const started = Date.now();
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const { error } = await db.rpc("latest_finished_at");
  const ms = Date.now() - started;
  return NextResponse.json({ ok: !error, db_ms: ms }, { status: error ? 503 : 200, headers: { "Cache-Control": "no-store" } });
}
