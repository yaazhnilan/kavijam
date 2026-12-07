import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/session";
import { TIP_AMOUNTS, TIP_FEE_PERCENT, money, paymentsReady } from "@/lib/pay";
import { startTip } from "@/app/actions/pay";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata = { title: "Send a tip" };

export default async function Tip({ params, searchParams }: { params: Promise<{ pen: string }>; searchParams: Promise<{ jam?: string }> }) {
  const { pen } = await params;
  const { supabase, profile } = await requireProfile();
  const { data: poet } = await supabase.from("profiles").select("id, pen_name, display_name").eq("pen_name", decodeURIComponent(pen).toLowerCase()).maybeSingle();
  if (!poet || poet.id === profile.id) notFound();
  const { data: accepts } = await supabase.rpc("accepts_tips", { p_user: poet.id });
  const jam = (await searchParams).jam;

  return (
    <div className="space-y-6">
      <Link href={`/u/${poet.pen_name}`} className="text-sm underline">← @{poet.pen_name}</Link>
      <h1 className="text-2xl font-semibold">Send {poet.display_name || `@${poet.pen_name}`} a tip</h1>
      {!accepts ? (
        <p className="sheet p-4 text-sm">This poet hasn&apos;t set up tips yet.</p>
      ) : (
        <form action={startTip} className="space-y-4">
          <input type="hidden" name="to_user" value={poet.id} />
          {jam && /^[0-9a-f-]{36}$/.test(jam) && <input type="hidden" name="jam_id" value={jam} />}
          <fieldset className="grid grid-cols-3 gap-2">
            <legend className="label">Amount</legend>
            {TIP_AMOUNTS.map((c, i) => (
              <label key={c} className="sheet cursor-pointer p-4 text-center text-lg font-semibold has-[:checked]:outline-2 has-[:checked]:outline-marigold">
                <input type="radio" name="amount" value={c} defaultChecked={i === 1} className="sr-only" />
                {money(c)}
              </label>
            ))}
          </fieldset>
          <div>
            <label className="label" htmlFor="tip-note">A note (optional)</label>
            <input id="tip-note" name="note" maxLength={140} className="field" placeholder="Your line about the rain stayed with me" />
          </div>
          <p className="text-xs text-muted">The poet gets {100 - TIP_FEE_PERCENT}% of your tip. Kavijam keeps {TIP_FEE_PERCENT}%, which also covers card fees. Tips can&apos;t be refunded.</p>
          <SubmitButton className="btn btn-primary w-full py-3" pendingText="Opening checkout…" disabled={!paymentsReady()}>Continue to payment</SubmitButton>
        </form>
      )}
    </div>
  );
}
