import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { serviceDb, stripe } from "@/lib/pay";

/**
 * Stripe tells the app about payments here. Every event is checked against
 * STRIPE_WEBHOOK_SECRET, and handling is safe to repeat (Stripe retries).
 */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !process.env.STRIPE_SECRET_KEY) return NextResponse.json({ error: "not configured" }, { status: 503 });
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(body, req.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return NextResponse.json({ error: "bad signature" }, { status: 400 });
  }

  const db = serviceDb();
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const s = event.data.object;
      if (s.payment_status !== "paid") break;
      const meta = s.metadata ?? {};
      if (meta.kind === "order" && meta.order_id) {
        const shipping = s.collected_information?.shipping_details ?? null;
        await db
          .from("orders")
          .update({ status: "paid", paid_at: new Date().toISOString(), shipping })
          .eq("id", meta.order_id)
          .eq("status", "pending");
      } else if (meta.kind === "tip" && meta.to_user) {
        await db.from("tips").upsert(
          {
            from_user: meta.from_user || null,
            to_user: meta.to_user,
            jam_id: meta.jam_id || null,
            amount_cents: s.amount_total ?? 0,
            currency: s.currency ?? "usd",
            note: meta.note || null,
            stripe_session_id: s.id,
          },
          { onConflict: "stripe_session_id", ignoreDuplicates: true },
        );
      }
      break;
    }
    case "checkout.session.expired": {
      const meta = event.data.object.metadata ?? {};
      if (meta.kind === "order" && meta.order_id) {
        await db.from("orders").update({ status: "cancelled" }).eq("id", meta.order_id).eq("status", "pending");
      }
      break;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const sub = event.data.object;
      const userId = sub.metadata?.user_id;
      const item = sub.items.data[0];
      if (!userId || !item) break;
      if (event.type === "customer.subscription.deleted") {
        // Only end the subscription it is about (a newer one may have replaced it).
        await db.from("subscriptions").update({ status: "canceled", updated_at: new Date().toISOString() }).eq("stripe_subscription_id", sub.id);
        break;
      }
      const end = (item as { current_period_end?: number }).current_period_end ?? (sub as unknown as { current_period_end?: number }).current_period_end ?? 0;
      await db.from("subscriptions").upsert(
        {
          user_id: userId,
          stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
          stripe_subscription_id: sub.id,
          status: sub.status,
          plan: item.price.recurring?.interval === "year" ? "year" : "month",
          current_period_end: new Date(end * 1000).toISOString(),
          cancel_at_period_end: sub.cancel_at_period_end,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );
      break;
    }
    case "account.updated": {
      const acct = event.data.object;
      await db.from("payout_accounts").update({ charges_enabled: acct.charges_enabled, updated_at: new Date().toISOString() }).eq("stripe_account_id", acct.id);
      break;
    }
  }
  return NextResponse.json({ received: true });
}
