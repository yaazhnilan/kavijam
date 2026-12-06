"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { LANGUAGES } from "@/lib/forms";
import { PLEDGE } from "@/lib/pledge";
import { completeOnboarding } from "@/app/actions/profile";
import { SubmitButton } from "./SubmitButton";

const STEPS = ["Pen name", "Languages", "Pledge"] as const;

/** Three short steps: a pen name, the languages you write in, and the community pledge. */
export function Onboarding({ next, penName, displayName }: { next: string; penName: string; displayName: string }) {
  const [step, setStep] = useState(0);
  const stepRefs = useRef<(HTMLFieldSetElement | null)[]>([]);

  function goNext() {
    const fields = stepRefs.current[step]?.querySelectorAll("input") ?? [];
    for (const f of fields) if (!f.reportValidity()) return;
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  }

  return (
    <form action={completeOnboarding} className="space-y-6">
      <input type="hidden" name="next" value={next} />
      <ol className="flex gap-2" aria-label="Steps">
        {STEPS.map((name, i) => (
          <li key={name} aria-current={i === step ? "step" : undefined} className="flex flex-1 flex-col gap-1.5">
            <span className={`h-1 rounded-full ${i <= step ? "bg-marigold" : "bg-rule"}`} aria-hidden="true" />
            <span className={`text-xs ${i === step ? "font-semibold text-ink" : "text-muted"}`}>{name}</span>
          </li>
        ))}
      </ol>

      <fieldset ref={(el) => { stepRefs.current[0] = el; }} hidden={step !== 0} className="space-y-5">
        <legend className="mb-4 space-y-2">
          <span className="block text-3xl font-semibold">Choose your pen name</span>
          <span className="block text-ink-soft">This is how other poets will see you. You can change it later.</span>
        </legend>
        <div>
          <label className="label" htmlFor="pen_name">Pen name</label>
          <input id="pen_name" name="pen_name" className="field" defaultValue={penName} required pattern="[a-z0-9_]{3,20}" maxLength={20} autoCapitalize="none" autoCorrect="off" />
          <p className="mt-1 text-xs text-muted">3 to 20 lowercase letters, numbers or underscores.</p>
        </div>
        <div>
          <label className="label" htmlFor="display_name">Display name (optional)</label>
          <input id="display_name" name="display_name" className="field" defaultValue={displayName} maxLength={50} />
        </div>
      </fieldset>

      <fieldset ref={(el) => { stepRefs.current[1] = el; }} hidden={step !== 1} className="space-y-4">
        <legend className="mb-4 space-y-2">
          <span className="block text-3xl font-semibold">What do you write in?</span>
          <span className="block text-ink-soft">Jam now puts you in poems in these languages first. Pick any you like.</span>
        </legend>
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(LANGUAGES).map(([id, name]) => (
            <label key={id} className="card flex cursor-pointer items-center gap-2 p-3 text-sm has-[:checked]:outline-2 has-[:checked]:outline-marigold">
              <input type="checkbox" name="languages" value={id} defaultChecked={id === "en"} className="size-4 accent-[var(--marigold)]" />
              {name}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset ref={(el) => { stepRefs.current[2] = el; }} hidden={step !== 2} className="space-y-5">
        <legend className="mb-4 space-y-2">
          <span className="block text-3xl font-semibold">The Kavijam pledge</span>
          <span className="block text-ink-soft">Poems here are written together, so we look after each other.</span>
        </legend>
        <ol className="space-y-3">
          {PLEDGE.map((p, i) => (
            <li key={p.title} className="sheet flex gap-3 p-4">
              <span className="poet-dot" style={{ "--t": `var(--tint-${i + 1})` } as React.CSSProperties} aria-hidden="true">{i + 1}</span>
              <span>
                <span className="block font-semibold">{p.title}</span>
                <span className="block text-sm text-ink-soft">{p.body}</span>
              </span>
            </li>
          ))}
        </ol>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="pledge" required className="mt-1 size-4 accent-[var(--marigold)]" />
          <span>I take the Kavijam pledge.</span>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="age" required className="mt-1 size-4 accent-[var(--marigold)]" />
          <span>I am 13 years or older.</span>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="terms" required className="mt-1 size-4 accent-[var(--marigold)]" />
          <span>
            I agree to the <Link href="/terms" className="underline" target="_blank">terms</Link> and <Link href="/privacy" className="underline" target="_blank">privacy policy</Link>.
          </span>
        </label>
      </fieldset>

      <div className="flex gap-2">
        {step > 0 && (
          <button type="button" onClick={() => setStep((s) => s - 1)} className="btn btn-ghost py-3">Back</button>
        )}
        {step < STEPS.length - 1 ? (
          <button type="button" onClick={goNext} className="btn btn-primary flex-1 py-3">Next</button>
        ) : (
          <SubmitButton className="btn btn-primary flex-1 py-3" pendingText="Saving…">Start writing</SubmitButton>
        )}
      </div>
    </form>
  );
}
