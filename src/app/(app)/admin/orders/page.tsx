import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/session";
import { BOOK, PRINTS, money } from "@/lib/pay";
import { timeAgo } from "@/lib/queries";
import { updateOrder } from "@/app/actions/admin";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata = { title: "Orders" };

type Order = {
  id: string; kind: string; product: string; jam_id: string | null; book_year: number | null; amount_cents: number; currency: string;
  status: string; tracking: string | null; paid_at: string | null; shipping: { name?: string; address?: Record<string, string | null> } | null;
  buyer: { pen_name: string } | null;
};

/** Paid orders waiting to be printed and mailed. Print files come straight from the app. */
export default async function Orders({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { supabase, profile } = await requireProfile();
  if (!profile.is_admin) notFound();
  const status = (await searchParams).status === "done" ? "done" : "todo";
  let q = supabase.from("orders").select("id, kind, product, jam_id, book_year, amount_cents, currency, status, tracking, paid_at, shipping, buyer:profiles(pen_name)").order("paid_at", { ascending: true }).limit(100);
  q = status === "todo" ? q.in("status", ["paid", "in_production"]) : q.in("status", ["shipped", "refunded", "cancelled"]);
  const { data } = await q;
  const orders = (data ?? []) as unknown as Order[];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Orders</h1>
      <div className="flex gap-2">
        <Link href="/admin/orders" className={`btn ${status === "todo" ? "btn-ink" : "btn-ghost"} px-4 py-1.5`}>To do</Link>
        <Link href="/admin/orders?status=done" className={`btn ${status === "done" ? "btn-ink" : "btn-ghost"} px-4 py-1.5`}>Done</Link>
        <Link href="/admin" className="btn btn-ghost ml-auto px-4 py-1.5">Reports</Link>
      </div>
      {orders.length === 0 && <p className="text-muted">Nothing here.</p>}
      <ul className="space-y-3">
        {orders.map((o) => {
          const a = o.shipping?.address;
          return (
            <li key={o.id} className="sheet space-y-2 p-4 text-sm">
              <p className="font-semibold">
                {o.kind === "print" ? PRINTS[o.product as keyof typeof PRINTS]?.name : `${BOOK[o.kind as keyof typeof BOOK]?.name}, ${o.book_year}`} · {money(o.amount_cents, o.currency)}
                <span className="ml-2 chip">{o.status.replace("_", " ")}</span>
              </p>
              <p className="text-muted">@{o.buyer?.pen_name ?? "deleted"} · paid {o.paid_at ? timeAgo(o.paid_at) : "?"} ago</p>
              {a && <p>{o.shipping?.name}, {[a.line1, a.line2, a.city, a.state, a.postal_code, a.country].filter(Boolean).join(", ")}</p>}
              <p className="flex flex-wrap gap-3">
                {o.jam_id && <a className="underline" href={`/api/poems/${o.jam_id}/image?size=print`} download>Print file (300 dpi)</a>}
                {o.jam_id && <Link className="underline" href={`/jams/${o.jam_id}`}>Poem</Link>}
                {o.book_year && <span className="text-muted">Book: the buyer&apos;s book page, saved as PDF</span>}
              </p>
              {status === "todo" && (
                <form action={updateOrder} className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="order_id" value={o.id} />
                  <select name="status" className="field w-auto" defaultValue={o.status === "paid" ? "in_production" : "shipped"} aria-label="New status">
                    <option value="in_production">Being printed</option>
                    <option value="shipped">Shipped</option>
                    <option value="refunded">Refunded (refund in Stripe first)</option>
                  </select>
                  <input name="tracking" className="field w-40" placeholder="Tracking number" aria-label="Tracking number" />
                  <SubmitButton className="btn btn-ink" pendingText="…">Update</SubmitButton>
                </form>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
