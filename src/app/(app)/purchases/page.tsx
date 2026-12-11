import Link from "next/link";
import { requireProfile } from "@/lib/session";
import { BOOK, PRINTS, money } from "@/lib/pay";
import { timeAgo } from "@/lib/queries";

export const metadata = { title: "Purchases" };

type Order = { id: string; kind: string; product: string; jam_id: string | null; book_year: number | null; amount_cents: number; currency: string; status: string; tracking: string | null; created_at: string };

const STATUS: Record<string, string> = { pending: "Waiting for payment", paid: "Paid, being prepared", in_production: "Being printed", shipped: "Shipped", cancelled: "Cancelled", refunded: "Refunded" };

export default async function Purchases({ searchParams }: { searchParams: Promise<{ paid?: string }> }) {
  const { supabase, profile } = await requireProfile();
  const params = await searchParams;
  const { data: orderRows } = await supabase.from("orders").select("id, kind, product, jam_id, book_year, amount_cents, currency, status, tracking, created_at").eq("user_id", profile.id).neq("status", "pending").order("created_at", { ascending: false }).limit(50);
  const orders = (orderRows ?? []) as Order[];

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Purchases</h1>
      {params.paid && <p role="status" className="sheet p-4 text-sm">Thank you! It can take a minute to show up here.</p>}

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
    </div>
  );
}
