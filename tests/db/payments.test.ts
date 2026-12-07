import { describe, expect, it } from "vitest";
import Stripe from "stripe";
import { admin, isUp, poet, SERVICE, URL } from "./helpers";

const up = await isUp();
const d = up ? describe : describe.skip;

// The webhook route runs here directly, against the local database.
process.env.STRIPE_SECRET_KEY = "sk_test_kavijam_tests";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_kavijam_tests";
process.env.NEXT_PUBLIC_SUPABASE_URL = URL;
process.env.SUPABASE_SERVICE_ROLE_KEY = SERVICE;
const { POST } = await import("@/app/api/stripe/webhook/route");
const signer = new Stripe("sk_test_kavijam_tests");

async function send(type: string, object: Record<string, unknown>, secret = "whsec_kavijam_tests") {
  const payload = JSON.stringify({ id: `evt_${Math.random().toString(36).slice(2)}`, object: "event", type, data: { object } });
  const header = signer.webhooks.generateTestHeaderString({ payload, secret });
  return POST(new Request("http://localhost/api/stripe/webhook", { method: "POST", body: payload, headers: { "stripe-signature": header } }));
}

const subscription = (userId: string, id: string, status = "active", interval = "year") => ({
  id,
  object: "subscription",
  customer: `cus_${userId.slice(0, 8)}`,
  status,
  cancel_at_period_end: false,
  metadata: { user_id: userId },
  items: { data: [{ current_period_end: Math.floor(Date.now() / 1000) + 30 * 86400, price: { recurring: { interval } } }] },
});

async function finishedJam(a: Awaited<ReturnType<typeof poet>>, b: Awaited<ReturnType<typeof poet>>) {
  const { data: jamId } = await a.db.rpc("create_jam", { p_form: "free", p_language: "en", p_title: "Print me", p_prompt: "", p_line_count: 2, p_first_line: "ink on the window" });
  await b.db.rpc("join_jam", { p_jam: jamId });
  await b.db.rpc("add_line", { p_jam: jamId, p_body: "the morning reads it" });
  return jamId as string;
}

d("payments", () => {
  it("refuses webhooks with a bad signature", async () => {
    const res = await send("customer.subscription.created", subscription("00000000-0000-0000-0000-000000000000", "sub_bad"), "whsec_wrong");
    expect(res.status).toBe(400);
  });

  it("turns Plus on and off from Stripe's subscription events, and only then unlocks themes", async () => {
    const g = await poet();
    await g.db.from("profiles").update({ theme: "dusk", plus_until: "2999-01-01" }).eq("id", g.id);
    let { data: p } = await admin.from("profiles").select("theme, plus_until").eq("id", g.id).single();
    expect(p).toEqual({ theme: "classic", plus_until: null });

    expect((await send("customer.subscription.created", subscription(g.id, `sub_${g.id}`))).status).toBe(200);
    expect((await g.db.rpc("is_plus", { p_user: g.id })).data).toBe(true);
    await g.db.from("profiles").update({ theme: "dusk", poem_font: "book" }).eq("id", g.id);
    ({ data: p } = await admin.from("profiles").select("theme, plus_until").eq("id", g.id).single());
    expect(p!.theme).toBe("dusk");
    const { data: sub } = await g.db.from("subscriptions").select("plan, status").single();
    expect(sub).toEqual({ plan: "year", status: "active" });

    // A late "deleted" event for some other subscription changes nothing.
    await send("customer.subscription.deleted", subscription(g.id, "sub_old_one", "canceled"));
    expect((await g.db.rpc("is_plus", { p_user: g.id })).data).toBe(true);
    await send("customer.subscription.deleted", subscription(g.id, `sub_${g.id}`, "canceled"));
    expect((await g.db.rpc("is_plus", { p_user: g.id })).data).toBe(false);
  });

  it("lets free poets start two circles, and Plus poets more", async () => {
    const g = await poet();
    expect((await g.db.rpc("create_circle", { p_name: "One", p_about: "" })).error).toBeNull();
    expect((await g.db.rpc("create_circle", { p_name: "Two", p_about: "" })).error).toBeNull();
    expect((await g.db.rpc("create_circle", { p_name: "Three", p_about: "" })).error?.message).toMatch(/2 circles for free/);
    await send("customer.subscription.created", subscription(g.id, `sub_${g.id}`, "active", "month"));
    expect((await g.db.rpc("create_circle", { p_name: "Three", p_about: "" })).error).toBeNull();
  });

  it("prints only when every poet allows it, and marks orders paid from Stripe", async () => {
    const [a, b, buyer] = await Promise.all([poet(), poet(), poet()]);
    const jamId = await finishedJam(a, b);
    expect((await buyer.db.rpc("can_print", { p_jam: jamId })).data).toBe(true);
    await b.db.from("profiles").update({ allow_prints: false }).eq("id", b.id);
    expect((await buyer.db.rpc("can_print", { p_jam: jamId })).data).toBe(false);
    await b.db.from("profiles").update({ allow_prints: true }).eq("id", b.id);

    // Only the server can create or change orders.
    expect((await buyer.db.from("orders").insert({ user_id: buyer.id, kind: "print", product: "poster_a3", jam_id: jamId, amount_cents: 1 })).error).toBeTruthy();
    const { data: order } = await admin.from("orders").insert({ user_id: buyer.id, kind: "print", product: "poster_a3", jam_id: jamId, amount_cents: 2500 }).select("id").single();
    await buyer.db.from("orders").update({ status: "shipped" }).eq("id", order!.id);
    expect((await admin.from("orders").select("status").eq("id", order!.id).single()).data!.status).toBe("pending");

    const session = { id: `cs_${order!.id}`, object: "checkout.session", payment_status: "paid", amount_total: 2500, currency: "usd", metadata: { kind: "order", order_id: order!.id }, collected_information: { shipping_details: { name: "A Reader", address: { line1: "1 Poem St", city: "Lisbon", country: "PT" } } } };
    await send("checkout.session.completed", session);
    await send("checkout.session.completed", session);
    const { data: paid } = await buyer.db.from("orders").select("status, shipping").eq("id", order!.id).single();
    expect(paid!.status).toBe("paid");
    expect((paid!.shipping as { address: { city: string } }).address.city).toBe("Lisbon");
    const { data: notes } = await admin.from("notifications").select("detail").eq("user_id", buyer.id).eq("type", "order");
    expect(notes).toEqual([{ detail: "paid" }]);
    expect((await a.db.from("orders").select("id").eq("id", order!.id)).data).toEqual([]);
  });

  it("opens the yearly book with Plus or a paid book order", async () => {
    const g = await poet();
    const year = new Date().getUTCFullYear();
    expect((await g.db.rpc("can_read_book", { p_year: year })).data).toBe(false);
    await admin.from("orders").insert({ user_id: g.id, kind: "book_pdf", product: "book_pdf", book_year: year, amount_cents: 900, status: "paid" });
    expect((await g.db.rpc("can_read_book", { p_year: year })).data).toBe(true);
    expect((await g.db.rpc("can_read_book", { p_year: year - 1 })).data).toBe(false);
  });

  it("records each tip once, tells the poet, and keeps payout accounts private", async () => {
    const [poetA, reader, other] = await Promise.all([poet(), poet(), poet()]);
    expect((await reader.db.rpc("accepts_tips", { p_user: poetA.id })).data).toBe(false);
    await admin.from("payout_accounts").insert({ user_id: poetA.id, stripe_account_id: `acct_${poetA.id.slice(0, 8)}` });
    await send("account.updated", { id: `acct_${poetA.id.slice(0, 8)}`, object: "account", charges_enabled: true });
    expect((await reader.db.rpc("accepts_tips", { p_user: poetA.id })).data).toBe(true);
    expect((await reader.db.from("payout_accounts").select("stripe_account_id")).data).toEqual([]);

    const tip = { id: `cs_tip_${reader.id}`, object: "checkout.session", payment_status: "paid", amount_total: 500, currency: "usd", metadata: { kind: "tip", from_user: reader.id, to_user: poetA.id, jam_id: "", note: "thank you" } };
    await send("checkout.session.completed", tip);
    await send("checkout.session.completed", tip);
    expect((await poetA.db.from("tips").select("amount_cents, note")).data).toEqual([{ amount_cents: 500, note: "thank you" }]);
    expect((await other.db.from("tips").select("id").eq("to_user", poetA.id)).data).toEqual([]);
    const { data: notes } = await admin.from("notifications").select("detail, actor_id").eq("user_id", poetA.id).eq("type", "tip");
    expect(notes).toEqual([{ detail: "5.00 USD", actor_id: reader.id }]);
  });
});
