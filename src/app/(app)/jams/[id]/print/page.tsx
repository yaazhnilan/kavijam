import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/session";
import { poemLang } from "@/lib/forms";
import { PRINTS, money, paymentsReady, type PrintProduct } from "@/lib/pay";
import { startPrint } from "@/app/actions/pay";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata = { title: "Order a print" };

export default async function PrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase } = await requireProfile();
  const [{ data: jam }, { data: ok }] = await Promise.all([
    supabase.from("jams").select("id, title, status, language").eq("id", id).maybeSingle(),
    supabase.rpc("can_print", { p_jam: id }),
  ]);
  if (!jam || jam.status !== "finished") notFound();

  return (
    <div className="space-y-6">
      <Link href={`/jams/${id}`} className="text-sm underline">← Back to the poem</Link>
      <h1 className="text-2xl font-semibold">Order a print of {jam.title ? <span lang={poemLang(jam.language)}>“{jam.title}”</span> : "this poem"}</h1>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/api/poems/${id}/image`} alt="How the print will look" className="mx-auto w-full max-w-sm rounded-2xl shadow-[var(--shadow)]" />
      {!ok ? (
        <p className="sheet p-4 text-sm">This poem can&apos;t be printed, because one of its poets has turned prints off.</p>
      ) : (
        <form action={startPrint} className="space-y-4">
          <input type="hidden" name="jam_id" value={id} />
          <fieldset className="space-y-2">
            <legend className="label">Choose a print</legend>
            {(Object.keys(PRINTS) as PrintProduct[]).map((p, i) => (
              <label key={p} className="sheet flex cursor-pointer items-center gap-3 p-4 has-[:checked]:outline-2 has-[:checked]:outline-marigold">
                <input type="radio" name="product" value={p} defaultChecked={i === 1} className="size-4 accent-[var(--marigold)]" />
                <span className="flex-1">
                  <span className="block font-semibold">{PRINTS[p].name}</span>
                  <span className="block text-sm text-muted">{PRINTS[p].size}</span>
                </span>
                <span className="font-semibold tabular-nums">{money(PRINTS[p].cents)}</span>
              </label>
            ))}
          </fieldset>
          <p className="text-xs text-muted">Every poet who wrote a line is credited on the print. Shipping is included. Prices in US dollars.</p>
          <SubmitButton className="btn btn-primary w-full py-3" pendingText="Opening checkout…" disabled={!paymentsReady()}>Continue to payment</SubmitButton>
          {!paymentsReady() && <p className="text-sm text-muted">Payments aren&apos;t switched on yet. Check back soon.</p>}
        </form>
      )}
    </div>
  );
}
