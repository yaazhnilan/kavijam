import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { Wordmark } from "@/components/Logo";
import { SubmitButton } from "@/components/SubmitButton";
import { signIn } from "@/app/actions/auth";
import { safeNext } from "@/lib/safe-next";
import { SocialSignIn } from "@/components/SocialSignIn";

export default async function Landing({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { user, profile } = await getSession();
  const { next } = await searchParams;
  if (user && profile) redirect(profile.onboarded_at ? safeNext(next) : "/welcome");

  return (
    <main id="content" tabIndex={-1} className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-8 px-6 py-12">
      <Wordmark />
      <section className="space-y-4">
        <h1 className="text-4xl font-semibold leading-tight">Write poems together, one line at a time.</h1>
        <p className="text-ink-soft">
          Tap Jam and write one line. Two writers from anywhere in the world add the next ones. When the last line lands, the poem is published with every poet credited.
        </p>
      </section>

      <ol className="card space-y-3 p-5" aria-label="Example poem">
        {[
          ["M", 1, "a train leaves at dawn"],
          ["A", 2, "tea steam on the window"],
          ["S", 3, "my father waves once"],
        ].map(([initial, tint, line]) => (
          <li key={line} className="flex items-center gap-3">
            <span className="poet-dot" style={{ "--t": `var(--tint-${tint})` } as React.CSSProperties}>{initial}</span>
            <span className="font-serif text-[1.35rem] leading-snug">{line}</span>
          </li>
        ))}
      </ol>

      <section className="space-y-4">
        <form action={signIn} className="space-y-3">
          <input type="hidden" name="next" value={next ?? ""} />
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" name="email" type="email" autoComplete="email" required className="field" />
          </div>
          <div>
            <div className="flex items-baseline justify-between">
              <label className="label" htmlFor="password">Password</label>
              <Link href="/forgot-password" className="text-xs text-ink-soft underline">Forgot password?</Link>
            </div>
            <input id="password" name="password" type="password" autoComplete="current-password" required className="field" />
          </div>
          <SubmitButton className="btn btn-ink w-full py-3" pendingText="Signing in…">Sign in</SubmitButton>
        </form>
        <p className="text-center text-sm">
          New to Kavijam? <Link href="/signup" className="font-semibold underline">Create an account</Link>
        </p>
        <div className="flex items-center gap-3 text-xs text-muted">
          <span className="h-px flex-1 bg-rule" /> or <span className="h-px flex-1 bg-rule" />
        </div>
        <SocialSignIn next={next ?? ""} />
        <p className="text-center text-xs text-muted">
          By continuing you agree to our <Link href="/terms" className="underline">terms</Link> and <Link href="/privacy" className="underline">privacy policy</Link>.
        </p>
      </section>
    </main>
  );
}
