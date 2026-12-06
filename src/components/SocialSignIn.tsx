import { signInWithApple, signInWithGoogle } from "@/app/actions/auth";
import { SubmitButton } from "./SubmitButton";

/** Google and Apple buttons. Each shows a friendly note if that provider isn't set up yet. */
export function SocialSignIn({ next = "" }: { next?: string }) {
  return (
    <div className="space-y-2">
      <form action={signInWithGoogle}>
        <input type="hidden" name="next" value={next} />
        <SubmitButton className="btn btn-ghost w-full gap-2 py-3" pendingText="Opening Google…">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z" />
            <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
            <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z" />
            <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.8 3.6-4.9 6.7-4.9z" />
          </svg>
          Continue with Google
        </SubmitButton>
      </form>
      <form action={signInWithApple}>
        <input type="hidden" name="next" value={next} />
        <SubmitButton className="btn btn-ghost w-full gap-2 py-3" pendingText="Opening Apple…">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M16.4 12.6c0-2.5 2-3.7 2.1-3.8a4.6 4.6 0 0 0-3.6-2c-1.5-.2-3 .9-3.8.9-.8 0-2-.9-3.3-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5.7-1 1.2-2.1 1.5-3.2a4.4 4.4 0 0 1-2.9-3.9zM13.9 5.2c.7-.9 1.2-2 1-3.2-1 .1-2.2.7-2.9 1.5-.6.7-1.2 1.9-1 3.1 1.1.1 2.2-.6 2.9-1.4z" />
          </svg>
          Continue with Apple
        </SubmitButton>
      </form>
    </div>
  );
}
