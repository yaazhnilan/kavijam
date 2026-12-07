import Link from "next/link";
import { requireProfile } from "@/lib/session";
import { BOOK, PRINTS, money } from "@/lib/pay";
import { timeAgo } from "@/lib/queries";

export const metadata = { title: "Purchases" };

type Order = { id: string; kind: string; product: string; jam_id: string | null; book_year: number | null; amount_cents: number; currency: string; status: string; tracking: string | null; created_at: string };
type Tip = { id: string; from_user: string | null; to_user: string | null; amount_cents: number; currency: string; note: string | null; created_at: string; from: { pen_name: string } | null; to: { pen_name: string } | null };

const STATUS: Record<string, string> = { pending: "Waiting for payment", paid: "Paid, being prepared", in_production: "Being printed", shipped: "Shipped", cancelled: "Cancelled", refunded: "Refunded" };

export default async function Purchases({ searchParams }: { searchParams: Promise<{ paid?: string; tip?: string }> }) {
  const { supabase, profile } = await requireProfile();
  const params = await searchParams;
  const [{ data: orderRows }, { data: tipRows }] = await Promise.all([
    supabase.from("orders").select("id, kind, product, jam_id, book_year, amount_cents, currency, status, tracking, created_at").eq("user_id", profile.id).neq("status", "pending").order("created_at", { ascending: false }).limit(50),
    supabase.from("tips").select("id, from_user, to_user, amount_cents, currency, note, created_at, from:profiles!tips_from_user_fkey(pen_name), to:profiles!tips_to_user_fkey(pen_name)").order("created_at", { ascending: false }).limit(50),
  ]);
  const orders = (orderRows ?? []) as Order[];
  const tips = (tipRows ?? []) as unknown as Tip[];
  const received = tips.filter((t) => t.to_user === profile.id);
  const sent = tips.filter((t) => t.from_user === profile.id);

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Purchases and tips</h1>
      {(params.paid || params.tip) && <p role="status" className="sheet p-4 text-sm">Thank you! It can take a minute to show up here.</p>}

      <section className="space-y-2" aria-labelledby="orders-h">
        <h2 id="orders-h" className="font-semibold text-ink-soft">Orders</h2>
        {orders.length === 0 ? (
          <p className="text-muted">No orders yet. Any finished poem can be ordered as a print.</p>
        ) : (
          <ul className="divide-y divide-rule">
            {orders.map((o) => (
              <li key={o.id} className="flex items-center gap-3 py-3 text-sm">
                <span className="flex-1">
                  <span className="block font-medium">
                    {o.kind === "print" ? PRINTS[o.product as keyof typeof PRINTS]?.name ?? "Print" : `${BOOK[o.kind as keyof typeof BOOK]?.name}, ${o.book_year}`}
                  </span>
                  <span className="block text-muted">{STATUS[o.status] ?? o.status}{o.tracking ? ` · tracking ${o.tracking}` : ""} · {timeAgo(o.created_at)}</span>
                </span>
                {o.jam_id && <Link href={`/jams/${o.jam_id}`} className="underline">Poem</Link>}
                {o.book_year && <Link href={`/book/${o.book_year}`} className="underline">Book</Link>}
                <span className="tabular-nums">{money(o.amount_cents, o.currency)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-2" aria-labelledby="got-h">
        <h2 id="got-h" className="font-semibold text-ink-soft">Tips you received</h2>
        {received.length === 0 ? (
          <p className="text-muted">None yet. <Link href="/settings#money" className="underline">Set up tips</Link> so readers can thank you.</p>
        ) : (
          <ul className="divide-y divide-rule">
            {received.map((t) => (
              <li key={t.id} className="flex gap-3 py-3 text-sm">
                <span className="flex-1">From @{t.from?.pen_name ?? "a reader"}{t.note ? `: “${t.note}”` : ""}</span>
                <span className="tabular-nums">{money(t.amount_cents, t.currency)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {sent.length > 0 && (
        <section className="space-y-2" aria-labelledby="sent-h">
          <h2 id="sent-h" className="font-semibold text-ink-soft">Tips you sent</h2>
          <ul className="divide-y divide-rule">
            {sent.map((t) => (
              <li key={t.id} className="flex gap-3 py-3 text-sm">
                <span className="flex-1">To @{t.to?.pen_name ?? "a poet"}</span>
                <span className="tabular-nums">{money(t.amount_cents, t.currency)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
