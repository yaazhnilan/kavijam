import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { SubmitButton } from "@/components/SubmitButton";
import { requestPasswordReset } from "@/app/actions/auth";

export const metadata = { title: "Reset password" };

export default function ForgotPassword() {
  return (
    <AuthShell title="Reset your password" intro="Enter your email and we'll send you a link to choose a new password.">
      <form action={requestPasswordReset} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required className="field" />
        </div>
        <SubmitButton className="btn btn-primary w-full py-3" pendingText="Sending…">Send reset link</SubmitButton>
      </form>
      <p className="text-center text-sm">
        <Link href="/" className="underline">Back to sign in</Link>
      </p>
    </AuthShell>
  );
}
