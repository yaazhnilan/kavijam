"use server";

import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/session";
import { fail } from "@/lib/flash";
import { BOOK, PLUS, PRINTS, SHIP_TO, paymentsReady, serviceDb, siteUrl, stripe, type BookKind, type PlusPlan, type PrintProduct } from "@/lib/pay";

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");
const NOT_READY = "Payments aren't switched on yet. Please try again later.";

/** Kavijam Plus, monthly or yearly, through Stripe Checkout. */
export async function startPlus(formData: FormData) {
  const { supabase, user, profile } = await requireProfile();
  if (!paymentsReady()) return fail(NOT_READY);
  const plan = (str(formData.get("plan")) === "year" ? "year" : "month") as PlusPlan;
  const { data: sub } = await supabase.from("subscriptions").select("stripe_customer_id").eq("user_id", profile.id).maybeSingle();
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    ...(sub ? { customer: sub.stripe_customer_id } : { customer_email: user.email }),
    client_reference_id: profile.id,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: PLUS[plan].cents,
          recurring: { interval: plan },
          product_data: { name: "Kavijam Plus" },
        },
      },
    ],
    subscription_data: { metadata: { user_id: profile.id } },
    metadata: { kind: "plus", user_id: profile.id },
    allow_promotion_codes: true,
    success_url: `${siteUrl()}/plus?welcome=1`,
    cancel_url: `${siteUrl()}/plus`,
  });
  redirect(session.url!);
}

/** Stripe's own page for changing card, plan or cancelling. */
export async function openBilling() {
  const { supabase, profile } = await requireProfile();
  if (!paymentsReady()) return fail(NOT_READY);
  const { data: sub } = await supabase.from("subscriptions").select("stripe_customer_id").eq("user_id", profile.id).maybeSingle();
  if (!sub) return fail("You don't have a subscription yet");
  const portal = await stripe().billingPortal.sessions.create({ customer: sub.stripe_customer_id, return_url: `${siteUrl()}/plus` });
  redirect(portal.url);
}

async function orderCheckout(order: { id: string; name: string; description: string; cents: number; ship: boolean; email?: string }, back: string) {
  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    customer_email: order.email,
    line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: order.cents, product_data: { name: order.name, description: order.description } } }],
    ...(order.ship ? { shipping_address_collection: { allowed_countries: SHIP_TO } } : {}),
    metadata: { kind: "order", order_id: order.id },
    success_url: `${siteUrl()}/purchases?paid=${order.id}`,
    cancel_url: `${siteUrl()}${back}`,
  });
  await serviceDb().from("orders").update({ stripe_session_id: session.id }).eq("id", order.id);
  redirect(session.url!);
}

/** A finished poem as a card, poster or framed print. */
export async function startPrint(formData: FormData) {
  const { supabase, user, profile } = await requireProfile();
  if (!paymentsReady()) return fail(NOT_READY);
  const jamId = str(formData.get("jam_id"));
  const product = str(formData.get("product")) as PrintProduct;
  if (!(product in PRINTS)) return fail("Choose a print");
  const { data: ok } = await supabase.rpc("can_print", { p_jam: jamId });
  if (!ok) return fail("This poem can't be printed. Every poet in it has to allow prints.");
  const { data: jam } = await supabase.from("jams").select("title").eq("id", jamId).single();
  const { data: order, error } = await serviceDb()
    .from("orders")
    .insert({ user_id: profile.id, kind: "print", product, jam_id: jamId, amount_cents: PRINTS[product].cents })
    .select("id")
    .single();
  if (error || !order) return fail("Couldn't start the order. Please try again.");
  return orderCheckout(
    { id: order.id, name: `${PRINTS[product].name}: ${jam?.title || "A Kavijam poem"}`, description: PRINTS[product].size, cents: PRINTS[product].cents, ship: true, email: user.email },
    `/jams/${jamId}/print`,
  );
}

/** A poet's own yearly book, as a PDF or printed. */
export async function startBook(formData: FormData) {
  const { user, profile } = await requireProfile();
  if (!paymentsReady()) return fail(NOT_READY);
  const year = Number(formData.get("year"));
  const kind = str(formData.get("kind")) as BookKind;
  if (!(kind in BOOK) || !Number.isInteger(year) || year < 2020 || year > new Date().getUTCFullYear()) return fail("Choose a book");
  const { data: order, error } = await serviceDb()
    .from("orders")
    .insert({ user_id: profile.id, kind, product: kind, book_year: year, amount_cents: BOOK[kind].cents })
    .select("id")
    .single();
  if (error || !order) return fail("Couldn't start the order. Please try again.");
  return orderCheckout(
    { id: order.id, name: `${BOOK[kind].name}, ${year}`, description: `Poems by @${profile.pen_name}`, cents: BOOK[kind].cents, ship: kind === "book_print", email: user.email },
    `/book/${year}`,
  );
}
