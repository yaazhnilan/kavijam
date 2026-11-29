import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Download everything Kavijam holds about the signed-in person, as JSON. */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const [profile, lines, jams, follows, blocks, likes, saves, messages, reports] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase.from("lines").select("jam_id, position, body, created_at").eq("author_id", user.id),
    supabase.from("jam_members").select("jam_id, joined_at").eq("user_id", user.id),
    supabase.from("follows").select("*").or(`follower_id.eq.${user.id},followee_id.eq.${user.id}`),
    supabase.from("blocks").select("*").eq("blocker_id", user.id),
    supabase.from("likes").select("jam_id, created_at").eq("user_id", user.id),
    supabase.from("saves").select("jam_id, created_at").eq("user_id", user.id),
    supabase.from("messages").select("conversation_id, body, shared_jam_id, created_at").eq("sender_id", user.id),
    supabase.from("reports").select("target_type, target_id, reason, status, created_at").eq("reporter_id", user.id),
  ]);

  const body = {
    exported_at: new Date().toISOString(),
    account: { id: user.id, email: user.email ?? null, created_at: user.created_at },
    profile: profile.data,
    lines_written: lines.data,
    jams_joined: jams.data,
    follows: follows.data,
    blocks: blocks.data,
    likes: likes.data,
    saves: saves.data,
    messages_sent: messages.data,
    reports_filed: reports.data,
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "content-type": "application/json",
      "content-disposition": `attachment; filename="kavijam-data.json"`,
    },
  });
}
