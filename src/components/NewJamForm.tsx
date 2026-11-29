"use client";

import { useState } from "react";
import { FORMS, LANGUAGES } from "@/lib/forms";
import type { FormId } from "@/lib/types";
import { createJam } from "@/app/actions/jams";
import { LineComposer } from "./LineComposer";
import { SubmitButton } from "./SubmitButton";

export function NewJamForm() {
  const [form, setForm] = useState<FormId>("haiku");
  const [language, setLanguage] = useState("en");
  return (
    <form action={createJam} className="space-y-6">
      <fieldset>
        <legend className="label">Form</legend>
        <div className="grid grid-cols-2 gap-2">
          {Object.values(FORMS).map((f) => (
            <label key={f.id} className={`card cursor-pointer p-3 ${form === f.id ? "outline-2 outline-marigold" : ""}`}>
              <input type="radio" name="form" value={f.id} checked={form === f.id} onChange={() => setForm(f.id)} className="sr-only" />
              <span className="block font-serif font-semibold">
                {f.name} {f.tamilName && <span className="font-normal text-ink-soft">{f.tamilName}</span>}
              </span>
              <span className="block text-xs text-muted">{f.description}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {form === "free" && (
        <div>
          <label className="label" htmlFor="line_count">Number of lines</label>
          <input id="line_count" name="line_count" type="number" min={2} max={12} defaultValue={4} className="field w-28" />
        </div>
      )}

      <fieldset>
        <legend className="label">Language</legend>
        <div className="flex flex-wrap gap-2">
          {Object.entries(LANGUAGES).map(([id, name]) => (
            <label key={id} className={`btn cursor-pointer ${language === id ? "btn-ink" : "btn-ghost"}`}>
              <input type="radio" name="language" value={id} checked={language === id} onChange={() => setLanguage(id)} className="sr-only" />
              {name}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label className="label" htmlFor="title">Title (optional)</label>
        <input id="title" name="title" maxLength={80} className="field" placeholder="First rain" />
      </div>
      <div>
        <label className="label" htmlFor="prompt">Prompt for others (optional)</label>
        <input id="prompt" name="prompt" maxLength={140} className="field" placeholder="Write about a sound from your childhood" />
      </div>
      <div>
        <span className="label">Your first line (optional)</span>
        <LineComposer name="first_line" form={form} position={1} placeholder="Open the poem…" required={false}>
          <SubmitButton pendingText="Creating…">Start the jam</SubmitButton>
        </LineComposer>
      </div>
    </form>
  );
}
