import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { Wordmark } from "@/components/Logo";
import { SubmitButton } from "@/components/SubmitButton";
import { signInAsGuest, signInWithGoogle } from "@/app/actions/auth";
import Link from "next/link";

export default async function Landing({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { user, profile } = await getSession();
  const { next } = await searchParams;
  if (user && profile) redirect(profile.onboarded_at ? next || "/feed" : "/welcome");

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-10 px-6 py-12">
      <Wordmark />
      <section className="space-y-4">
        <h1 className="font-serif text-4xl font-semibold leading-tight">Write poems together, one line at a time.</h1>
        <p className="text-ink-soft">
          Start a haiku, a tanka or a Tamil kural. Friends and strangers add the next line. When the last line lands, the poem is published with every poet credited.
        </p>
      </section>

      <ol className="leaf px-5 py-3 font-serif text-lg" aria-label="Example poem">
        <li className="flex justify-between py-1"><span style={{ borderLeft: "3px solid var(--tint-1)", paddingLeft: ".6rem" }}>monsoon on the roof</span><span className="font-sans text-xs" style={{ color: "var(--tint-1)" }}>meera</span></li>
        <li className="flex justify-between py-1"><span style={{ borderLeft: "3px solid var(--tint-2)", paddingLeft: ".6rem" }}>my grandmother hums along</span><span className="font-sans text-xs" style={{ color: "var(--tint-2)" }}>arun_k</span></li>
        <li className="flex justify-between py-1"><span style={{ borderLeft: "3px solid var(--tint-3)", paddingLeft: ".6rem" }}>மழை பாடும் வீடு</span><span className="font-sans text-xs" style={{ color: "var(--tint-3)" }}>kavi_tamil</span></li>
      </ol>

      <div className="space-y-3">
        <form action={signInWithGoogle}>
          <input type="hidden" name="next" value={next ?? ""} />
          <SubmitButton className="btn btn-ink w-full py-3" pendingText="Opening Google…">Continue with Google</SubmitButton>
        </form>
        <form action={signInAsGuest}>
          <input type="hidden" name="next" value={next ?? ""} />
          <SubmitButton className="btn btn-ghost w-full py-3" pendingText="Starting…">Play as a guest</SubmitButton>
        </form>
        <p className="text-center text-xs text-muted">
          By continuing you agree to our <Link href="/terms" className="underline">terms</Link> and <Link href="/privacy" className="underline">privacy policy</Link>.
        </p>
      </div>
    </main>
  );
}
