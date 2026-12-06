import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { SubmitButton } from "@/components/SubmitButton";
import { signUp } from "@/app/actions/auth";
import { SocialSignIn } from "@/components/SocialSignIn";

export const metadata = { title: "Create an account" };

export default function SignUp() {
  return (
    <AuthShell title="Create your account" intro="We'll email you a link to confirm your address.">
      <form action={signUp} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required className="field" />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className="field" />
          <p className="mt-1 text-xs text-muted">At least 8 characters.</p>
        </div>
        <div>
          <label className="label" htmlFor="confirm">Confirm password</label>
          <input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required className="field" />
        </div>
        <SubmitButton className="btn btn-primary w-full py-3" pendingText="Creating…">Create account</SubmitButton>
      </form>
      <div className="flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-rule" /> or <span className="h-px flex-1 bg-rule" />
      </div>
      <SocialSignIn />
      <p className="text-center text-sm">
        Already have an account? <Link href="/" className="font-semibold underline">Sign in</Link>
      </p>
    </AuthShell>
  );
}
