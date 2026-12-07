"use server";

import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/session";
import { fail } from "@/lib/flash";
import { BOOK, PLUS, PRINTS, SHIP_TO, TIP_AMOUNTS, TIP_FEE_PERCENT, paymentsReady, serviceDb, siteUrl, stripe, type BookKind, type PlusPlan, type PrintProduct } from "@/lib/pay";
import { containsProfanity } from "@/lib/profanity";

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

/** A tip for a poet. The money goes to the poet's own Stripe account; Kavijam keeps its share. */
export async function startTip(formData: FormData) {
  const { profile } = await requireProfile();
  if (!paymentsReady()) return fail(NOT_READY);
  const toId = str(formData.get("to_user"));
  const cents = Number(formData.get("amount"));
  const note = str(formData.get("note")).slice(0, 140);
  if (toId === profile.id) return fail("You can't tip yourself");
  if (!TIP_AMOUNTS.includes(cents as (typeof TIP_AMOUNTS)[number])) return fail("Choose an amount");
  if (note && containsProfanity(note)) return fail("Please keep it kind. Try different words.");
  const db = serviceDb();
  const [{ data: acct }, { data: poet }] = await Promise.all([
    db.from("payout_accounts").select("stripe_account_id, charges_enabled").eq("user_id", toId).maybeSingle(),
    db.from("profiles").select("pen_name, is_bot").eq("id", toId).single(),
  ]);
  if (!acct?.charges_enabled || !poet || poet.is_bot) return fail("This poet can't take tips yet");
  const jamId = str(formData.get("jam_id"));
  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: cents, product_data: { name: `A tip for @${poet.pen_name}` } } }],
    payment_intent_data: {
      application_fee_amount: Math.round((cents * TIP_FEE_PERCENT) / 100),
      transfer_data: { destination: acct.stripe_account_id },
    },
    metadata: { kind: "tip", from_user: profile.id, to_user: toId, jam_id: jamId, note },
    success_url: `${siteUrl()}/purchases?tip=1`,
    cancel_url: `${siteUrl()}/u/${poet.pen_name}`,
  });
  redirect(session.url!);
}

/** Sets up (or finishes setting up) the poet's Stripe account for receiving tips. */
export async function startPayouts() {
  const { user, profile } = await requireProfile();
  if (!paymentsReady()) return fail(NOT_READY);
  const db = serviceDb();
  const { data: existing } = await db.from("payout_accounts").select("stripe_account_id").eq("user_id", profile.id).maybeSingle();
  let accountId = existing?.stripe_account_id as string | undefined;
  if (!accountId) {
    const acct = await stripe().accounts.create({
      type: "express",
      email: user.email,
      capabilities: { card_payments: { requested: true }, transfers: { requested: true } },
      business_profile: { product_description: "Tips for poems written on Kavijam" },
      metadata: { user_id: profile.id },
    });
    accountId = acct.id;
    await db.from("payout_accounts").insert({ user_id: profile.id, stripe_account_id: accountId });
  }
  const link = await stripe().accountLinks.create({
    account: accountId,
    type: "account_onboarding",
    refresh_url: `${siteUrl()}/settings#money`,
    return_url: `${siteUrl()}/settings#money`,
  });
  redirect(link.url);
}

/** A link to the poet's Stripe dashboard, to see payouts. */
export async function openPayouts() {
  const { profile } = await requireProfile();
  if (!paymentsReady()) return fail(NOT_READY);
  const { data } = await serviceDb().from("payout_accounts").select("stripe_account_id").eq("user_id", profile.id).maybeSingle();
  if (!data) return fail("Set up tips first");
  const link = await stripe().accounts.createLoginLink(data.stripe_account_id);
  redirect(link.url);
}
