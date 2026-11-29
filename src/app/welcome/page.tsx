import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { Wordmark } from "@/components/Logo";
import { SubmitButton } from "@/components/SubmitButton";
import { completeOnboarding } from "@/app/actions/profile";

export const metadata = { title: "Welcome" };

export default async function Welcome({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { user, profile } = await getSession();
  if (!user || !profile) redirect("/");
  if (profile.onboarded_at) redirect("/feed");
  const { next } = await searchParams;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-8 px-6 py-12">
      <Wordmark />
      <div className="space-y-2">
        <h1 className="font-serif text-3xl font-semibold">Choose your pen name</h1>
        <p className="text-ink-soft">This is how other poets will see you. You can change it later.</p>
      </div>
      <form action={completeOnboarding} className="space-y-5">
        <input type="hidden" name="next" value={next ?? ""} />
        <div>
          <label className="label" htmlFor="pen_name">Pen name</label>
          <input id="pen_name" name="pen_name" className="field" defaultValue={profile.pen_name} required pattern="[a-z0-9_]{3,20}" maxLength={20} autoCapitalize="none" autoCorrect="off" />
          <p className="mt-1 text-xs text-muted">3 to 20 lowercase letters, numbers or underscores.</p>
        </div>
        <div>
          <label className="label" htmlFor="display_name">Display name (optional)</label>
          <input id="display_name" name="display_name" className="field" defaultValue={profile.display_name ?? ""} maxLength={50} />
        </div>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="age" required className="mt-1 size-4 accent-[var(--marigold)]" />
          <span>I am 13 years or older.</span>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="terms" required className="mt-1 size-4 accent-[var(--marigold)]" />
          <span>
            I agree to the <Link href="/terms" className="underline" target="_blank">terms</Link> and <Link href="/privacy" className="underline" target="_blank">privacy policy</Link>, and I&apos;ll keep my lines kind.
          </span>
        </label>
        <SubmitButton className="btn btn-primary w-full py-3" pendingText="Saving…">Start writing</SubmitButton>
      </form>
    </main>
  );
}
