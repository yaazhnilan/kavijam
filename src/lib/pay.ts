import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

/** Prices in US cents. Writing and reading are always free. */
export const PLUS = {
  month: { cents: 399, label: "$3.99 a month" },
  year: { cents: 2999, label: "$29.99 a year" },
} as const;
export type PlusPlan = keyof typeof PLUS;

export const PRINTS = {
  card_a6: { name: "Card", size: "A6, 105 × 148 mm", cents: 1500 },
  poster_a3: { name: "Poster", size: "A3, 297 × 420 mm", cents: 2500 },
  framed_a4: { name: "Framed print", size: "A4 in a black frame", cents: 4500 },
} as const;
export type PrintProduct = keyof typeof PRINTS;

export const BOOK = {
  book_pdf: { name: "Yearly book (PDF)", cents: 900 },
  book_print: { name: "Yearly book (printed)", cents: 2900 },
} as const;
export type BookKind = keyof typeof BOOK;

export const TIP_AMOUNTS = [200, 500, 1000] as const;
/** Kavijam's share of each tip, in percent. */
export const TIP_FEE_PERCENT = Number(process.env.TIP_FEE_PERCENT ?? 10);

export const money = (cents: number, currency = "usd") =>
  new Intl.NumberFormat("en", { style: "currency", currency: currency.toUpperCase() }).format(cents / 100);

/** Payments are switched on by setting STRIPE_SECRET_KEY. */
export const paymentsReady = () => Boolean(process.env.STRIPE_SECRET_KEY);

let client: Stripe | null = null;
export function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Payments aren't set up yet");
  client ??= new Stripe(key);
  return client;
}

/** Server-only database client that can record payments. */
export function serviceDb() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

/** Countries prints and books can be mailed to. */
export const SHIP_TO: Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry[] = [
  "AE", "AR", "AT", "AU", "BD", "BE", "BG", "BR", "CA", "CH", "CL", "CO", "CY", "CZ", "DE", "DK", "EE", "EG", "ES",
  "FI", "FR", "GB", "GH", "GR", "HK", "HR", "HU", "ID", "IE", "IL", "IN", "IS", "IT", "JP", "KE", "KR", "LK", "LT",
  "LU", "LV", "MA", "MT", "MX", "MY", "NG", "NL", "NO", "NP", "NZ", "PE", "PH", "PK", "PL", "PT", "RO", "SA", "SE",
  "SG", "SI", "SK", "TH", "TR", "TW", "UA", "US", "UY", "VN", "ZA",
];

export const isPlus = (p: { plus_until: string | null }) => Boolean(p.plus_until && Date.parse(p.plus_until) > Date.now());
