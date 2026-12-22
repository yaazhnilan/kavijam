"use client";

import { useState } from "react";
import { FORMS, LANGUAGES, MAIN_FORMS, MORE_FORMS, poemLang, type FormDef } from "@/lib/forms";
import type { FormId } from "@/lib/types";
import { createJam } from "@/app/actions/jams";
import { LineComposer } from "./LineComposer";
import { SubmitButton } from "./SubmitButton";
import { PhotoPicker } from "./PhotoPicker";

export function NewJamForm({ prompt = "", challenge = false, circleId = null }: { prompt?: string; challenge?: boolean; circleId?: string | null }) {
  const [form, setForm] = useState<FormId>("quick");
  const [showMore, setShowMore] = useState(false);
  const [language, setLanguage] = useState("en");
  return (
    <form action={createJam} className="space-y-6">
      {challenge && <input type="hidden" name="challenge" value="1" />}
      {circleId && <input type="hidden" name="circle_id" value={circleId} />}
      <fieldset>
        <legend className="label">Form</legend>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2">
          {MAIN_FORMS.map((f) => <FormChoice key={f.id} f={f} form={form} setForm={setForm} />)}
        </div>
        {showMore || FORMS[form].more ? (
          <>
            <p className="label mt-4">More forms</p>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2">
              {MORE_FORMS.map((f) => <FormChoice key={f.id} f={f} form={form} setForm={setForm} />)}
            </div>
          </>
        ) : (
          <button type="button" onClick={() => setShowMore(true)} className="mt-2 text-sm font-medium text-ink-soft underline">
            More forms
          </button>
        )}
      </fieldset>

      {form === "ghazal" && (
        <div>
          <label className="label" htmlFor="line_count">Number of couplets</label>
          <select id="line_count" name="line_count" defaultValue={10} className="field w-40">
            {FORMS.ghazal.lineChoices!.map((n) => (
              <option key={n} value={n}>{n / 2} couplets ({n} lines)</option>
            ))}
          </select>
        </div>
      )}

      {form === "free" && (
        <div>
          <label className="label" htmlFor="line_count">Number of lines</label>
          <input id="line_count" name="line_count" type="number" min={2} max={12} defaultValue={4} className="field w-28" />
        </div>
      )}

      <div>
        <label className="label" htmlFor="language">Language</label>
        <select id="language" name="language" value={language} onChange={(e) => setLanguage(e.target.value)} className="field">
          {Object.entries(LANGUAGES).map(([id, name]) => (
            <option key={id} value={id}>{name}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="label" htmlFor="title">Title (optional)</label>
        <input id="title" name="title" lang={poemLang(language)} maxLength={80} className="field" placeholder="First rain" />
      </div>
      <div>
        <label className="label" htmlFor="prompt">Prompt for others (optional)</label>
        <input id="prompt" name="prompt" maxLength={140} defaultValue={prompt} readOnly={challenge} className="field" placeholder="Write about a sound from your childhood" />
      </div>
      <div>
        <span className="label">Photo (optional)</span>
        <p className="mb-2 text-xs text-muted">Shown behind the poem. Choose a picture you took or are allowed to use.</p>
        <PhotoPicker />
      </div>
      <div>
        <span className="label">Your first line (optional)</span>
        <LineComposer lang={poemLang(language)} name="first_line" form={form} position={1} placeholder="Open the poem…" required={false}>
          <SubmitButton pendingText="Creating…">Start the jam</SubmitButton>
        </LineComposer>
      </div>
    </form>
  );
}

function FormChoice({ f, form, setForm }: { f: FormDef; form: FormId; setForm: (id: FormId) => void }) {
  return (
    <label className={`card cursor-pointer p-3 ${form === f.id ? "outline-2 outline-marigold" : ""}`}>
      <input type="radio" name="form" value={f.id} checked={form === f.id} onChange={() => setForm(f.id)} className="sr-only" />
      <span className="block font-semibold">{f.name}</span>
      <span className="block text-xs text-muted">{f.description}</span>
    </label>
  );
}
