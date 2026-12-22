import { quickMatch } from "@/app/actions/jams";
import { SubmitButton } from "./SubmitButton";

/** One tap to a seat in an open jam that is waiting for its next line. */
export function QuickMatch({ compact = false }: { compact?: boolean }) {
  return (
    <form action={quickMatch} className={compact ? "" : "sheet flex flex-wrap items-center gap-4 p-4"}>
      {!compact && (
        <div className="min-w-0 flex-[1_1_11rem]">
          <p className="font-semibold">Jam with someone now</p>
          <p className="text-sm text-ink-soft">We&apos;ll put you in an open poem that&apos;s waiting for its next line.</p>
        </div>
      )}
      <SubmitButton className="btn btn-primary shrink-0" pendingText="Finding a jam…">Jam now</SubmitButton>
    </form>
  );
}
