import Link from "next/link";
import { requireProfile } from "@/lib/session";
import { PLUS, isPlus, paymentsReady } from "@/lib/pay";
import { openBilling, startPlus } from "@/app/actions/pay";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata = { title: "Kavijam Plus" };

const PERKS = [
  ["Themes and poem fonts", "Dusk, Forest and Rose themes, and Book or Plain type for poems."],
  ["Unlimited circles", "Start as many circles as you like (free poets can start 2)."],
  ["Mood history", "See how readers felt about your poems, month by month."],
  ["Your yearly book", "Every poem you wrote in a year, as a book you can save as a PDF."],
  ["No ads, ever", "If Kavijam ever shows ads, Plus poets won't see them."],
] as const;

export default async function Plus({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const { supabase, profile } = await requireProfile();
  const plus = isPlus(profile);
  const { data: sub } = await supabase.from("subscriptions").select("plan, status, current_period_end, cancel_at_period_end").eq("user_id", profile.id).maybeSingle();
  const welcome = (await searchParams).welcome === "1";
  const year = new Date().getFullYear();

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Kavijam Plus</p>
        <h1 className="text-3xl font-semibold">Extras for poets who jam every day</h1>
        <p className="text-ink-soft">Writing and reading on Kavijam are free for everyone, always. Plus adds a few extras and keeps Kavijam running.</p>
      </header>

      {welcome && !plus && <p role="status" className="sheet p-4 text-sm">Thanks! Your payment is going through. Plus switches on within a minute.</p>}

      <ul className="space-y-2">
        {PERKS.map(([title, about]) => (
          <li key={title} className="sheet flex gap-3 p-4">
            <span className="text-marigold-ink" aria-hidden="true">★</span>
            <span>
              <span className="block font-semibold">{title}</span>
              <span className="block text-sm text-ink-soft">{about}</span>
            </span>
          </li>
        ))}
      </ul>

      {plus ? (
        <section className="sheet space-y-3 p-4">
          <p className="font-semibold">You have Plus. Thank you!</p>
          {sub && (
            <p className="text-sm text-ink-soft">
              {sub.plan === "year" ? "Yearly" : "Monthly"} plan ·{" "}
              {sub.cancel_at_period_end ? "ends" : "renews"} {new Date(sub.current_period_end).toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" })}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Link href="/settings#extras" className="btn btn-primary">Choose a theme</Link>
            <Link href={`/book/${year}`} className="btn btn-ghost">Your {year} book</Link>
            {sub && (
              <form action={openBilling}>
                <SubmitButton className="btn btn-ghost" pendingText="Opening…">Manage subscription</SubmitButton>
              </form>
            )}
          </div>
        </section>
      ) : (
        <section className="grid gap-3 sm:grid-cols-2">
          {(["year", "month"] as const).map((plan) => (
            <form key={plan} action={startPlus} className={`sheet space-y-3 p-4 ${plan === "year" ? "outline-2 outline-marigold" : ""}`}>
              <input type="hidden" name="plan" value={plan} />
              <p className="font-semibold">{plan === "year" ? "Yearly" : "Monthly"}</p>
              <p className="text-2xl font-semibold">{PLUS[plan].label}</p>
              <p className="text-xs text-muted">{plan === "year" ? "About $2.50 a month. Save 37%." : "Cancel any time."}</p>
              <SubmitButton className={`btn w-full ${plan === "year" ? "btn-primary" : "btn-ghost"}`} pendingText="Opening checkout…" disabled={!paymentsReady()}>
                Get Plus {plan === "year" ? "yearly" : "monthly"}
              </SubmitButton>
            </form>
          ))}
          {!paymentsReady() && <p className="text-sm text-muted sm:col-span-2">Payments aren&apos;t switched on yet. Check back soon.</p>}
          <p className="text-xs text-muted sm:col-span-2">Prices in US dollars. Payment is handled by Stripe; Kavijam never sees your card.</p>
        </section>
      )}
    </div>
  );
}
