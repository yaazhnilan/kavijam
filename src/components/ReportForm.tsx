import { report } from "@/app/actions/social";
import { SubmitButton } from "./SubmitButton";

export function ReportForm({ targetType, targetId, label = "Report" }: { targetType: "user" | "jam" | "line" | "message" | "comment"; targetId: string; label?: string }) {
  return (
    <details className="relative text-sm">
      <summary className="cursor-pointer list-none text-muted hover:text-danger">{label}</summary>
      <form action={report} className="card absolute right-0 z-20 mt-2 w-64 space-y-2 p-3 shadow-lg">
        <input type="hidden" name="target_type" value={targetType} />
        <input type="hidden" name="target_id" value={targetId} />
        <label className="label" htmlFor={`reason-${targetId}`}>What&apos;s wrong?</label>
        <textarea id={`reason-${targetId}`} name="reason" required maxLength={500} rows={3} className="field text-sm" placeholder="Spam, harassment, hateful words…" />
        <SubmitButton className="btn btn-danger w-full" pendingText="Sending…">Send report</SubmitButton>
      </form>
    </details>
  );
}
