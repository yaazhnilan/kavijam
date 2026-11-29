import { SubmitButton } from "@/components/SubmitButton";
import { updatePassword } from "@/app/actions/auth";

export const metadata = { title: "Choose a new password" };

export default function ResetPassword() {
  return (
    <div className="mx-auto max-w-md space-y-6">
      <h1 className="font-serif text-2xl font-semibold">Choose a new password</h1>
      <form action={updatePassword} className="space-y-4">
        <div>
          <label className="label" htmlFor="password">New password</label>
          <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className="field" />
        </div>
        <div>
          <label className="label" htmlFor="confirm">Confirm new password</label>
          <input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required className="field" />
        </div>
        <SubmitButton className="btn btn-primary w-full py-3" pendingText="Saving…">Save password</SubmitButton>
      </form>
    </div>
  );
}
