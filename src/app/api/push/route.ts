import { NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import webpush from "web-push";
import { describe, type Notice } from "@/lib/notice";

type Admin = SupabaseClient;

/** Sends one notification to every device its person turned push on for. Returns how many devices got it. */
async function sendOne(admin: Admin, notificationId: string): Promise<number> {
  const { data: n } = await admin
    .from("notifications")
    .select("id, user_id, type, detail, jam_id, conversation_id, actor:profiles!notifications_actor_id_fkey(pen_name), jam:jams(title, form)")
    .eq("id", notificationId)
    .maybeSingle();
  if (!n) return 0;

  const notice = n as unknown as Notice & { id: string; user_id: string };
  const { text, href } = describe(notice);
  let body = text;
  if (notice.type === "message" && notice.conversation_id) {
    const { data: m } = await admin
      .from("messages")
      .select("body, shared_jam_id")
      .eq("conversation_id", notice.conversation_id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (m) body = m.body ? m.body.slice(0, 140) : "Shared a poem with you";
  }
  const payload = JSON.stringify({
    title: notice.type === "message" ? (notice.actor?.pen_name ?? "New message") : "Kavijam",
    body,
    url: href,
    // Collapse repeats: one notification per chat or per jam.
    tag: notice.conversation_id ? `chat:${notice.conversation_id}` : notice.jam_id ? `${notice.type}:${notice.jam_id}` : notice.id,
  });

  const { data: subs } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", notice.user_id);
  let sent = 0;
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60 * 60 * 24 });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        // The device unsubscribed or the browser dropped it.
        if (code === 404 || code === 410) await admin.from("push_subscriptions").delete().eq("id", s.id);
      }
    }),
  );
  return sent;
}

const BATCH = 500;
const PARALLEL = 50;
const MAX_MS = 15_000;

/**
 * Called by the database. Notifications wait in a queue and the database
 * wakes this route every few seconds while anything is waiting ({ batch: true }).
 * It claims up to 500 at a time and sends them, 50 in parallel, until the
 * queue is empty or 15 seconds have passed. A single { notification_id } still works.
 */
export async function POST(req: Request) {
  const secret = process.env.PUSH_WEBHOOK_SECRET;
  const { NEXT_PUBLIC_VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv, SUPABASE_SERVICE_ROLE_KEY: service } = process.env;
  if (!secret || !pub || !priv || !service) return NextResponse.json({ error: "push not configured" }, { status: 503 });
  if (req.headers.get("x-push-secret") !== secret) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const body = (await req.json().catch(() => ({}))) as { notification_id?: string; batch?: boolean };
  if (!body.batch && !body.notification_id) return NextResponse.json({ error: "missing notification_id" }, { status: 400 });

  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, service, { auth: { persistSession: false } });
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@example.com", pub, priv);

  if (!body.batch) return NextResponse.json({ sent: await sendOne(admin, body.notification_id!) });

  const started = Date.now();
  let sent = 0;
  let handled = 0;
  while (Date.now() - started < MAX_MS) {
    const { data: ids, error } = await admin.rpc("claim_push_batch", { p_limit: BATCH });
    if (error || !ids?.length) break;
    const queue = [...(ids as string[])];
    await Promise.all(
      Array.from({ length: Math.min(PARALLEL, queue.length) }, async () => {
        for (let id = queue.shift(); id; id = queue.shift()) {
          sent += await sendOne(admin, id).catch(() => 0);
          handled++;
        }
      }),
    );
    if (ids.length < BATCH) break;
  }
  return NextResponse.json({ handled, sent });
}
