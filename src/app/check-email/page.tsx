import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { SubmitButton } from "@/components/SubmitButton";
import { resendVerification } from "@/app/actions/auth";

export const metadata = { title: "Check your email" };

export default async function CheckEmail({ searchParams }: { searchParams: Promise<{ email?: string; kind?: string; unconfirmed?: string }> }) {
  const { email = "", kind, unconfirmed } = await searchParams;
  const reset = kind === "reset";
  return (
    <AuthShell
      title="Check your email"
      intro={
        reset ? (
          <>If an account exists for <strong>{email}</strong>, we&apos;ve sent a link to reset your password.</>
        ) : unconfirmed ? (
          <>Please confirm <strong>{email}</strong> before signing in. Open the link in the email we sent you.</>
        ) : (
          <>We sent a confirmation link to <strong>{email}</strong>. Open it to finish creating your account.</>
        )
      }
    >
      <p className="text-sm text-muted">The link works once. Check your spam folder if you don&apos;t see it within a minute.</p>
      {!reset && email && (
        <form action={resendVerification}>
          <input type="hidden" name="email" value={email} />
          <SubmitButton className="btn btn-ghost w-full" pendingText="Sending…">Send the email again</SubmitButton>
        </form>
      )}
      <p className="text-center text-sm">
        <Link href="/" className="underline">Back to sign in</Link>
      </p>
    </AuthShell>
  );
}
