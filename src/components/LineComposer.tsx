"use client";

import { useEffect, useId, useRef, useState } from "react";
import { draftSender } from "@/lib/typing";
import { countUnits, countWords, FORMS } from "@/lib/forms";
import type { FormId } from "@/lib/types";
import { SubmitButton } from "./SubmitButton";

export function LineCounter({ text, form, position }: { text: string; form: FormId; position: number }) {
  const def = FORMS[form];
  if (def.wordLimit) {
    const n = countWords(text);
    return (
      <span className={`text-sm ${n > def.wordLimit ? "font-semibold text-danger" : "text-muted"}`}>
        {n} / {def.wordLimit} words
      </span>
    );
  }
  if (!def.unit) return <span className="text-sm text-muted">{text.length}/200</span>;
  const target = def.pattern?.[position - 1];
  const n = countUnits(text, def.unit);
  const onTarget = target !== undefined && n === target;
  return (
    <span className={`text-sm ${onTarget ? "text-ok" : "text-muted"}`}>
      {n}
      {target !== undefined ? ` / ${target}` : ""} {def.unit} {def.unit === "syllables" ? "(approx.)" : ""}
    </span>
  );
}

export function LineComposer({
  name = "body",
  form,
  position,
  placeholder = "Write the next line…",
  required = true,
  children,
  live,
  lang,
  value,
  onChange,
}: {
  name?: string;
  form: FormId;
  position: number;
  placeholder?: string;
  required?: boolean;
  children?: React.ReactNode;
  /** Share the draft live with the other poets in this jam. */
  live?: { jamId: string; id: string; pen: string };
  /** The poem's language, for the keyboard, spelling and screen readers. */
  lang?: string;
  /** Set both to keep the words outside the box. */
  value?: string;
  onChange?: (text: string) => void;
}) {
  const [own, setOwn] = useState("");
  const text = value ?? own;
  const counterId = useId();
  const limit = FORMS[form].wordLimit;
  const sender = useRef<ReturnType<typeof draftSender> | null>(null);
  useEffect(() => {
    if (!live) return;
    const s = draftSender(live.jamId, { id: live.id, pen: live.pen });
    sender.current = s;
    return () => {
      s.close();
      sender.current = null;
    };
  }, [live?.jamId, live?.id, live?.pen]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="space-y-2">
      <textarea
        name={name}
        value={text}
        onChange={(e) => {
          const v = e.target.value.replace(/\n/g, " ");
          (onChange ?? setOwn)(v);
          sender.current?.send(v);
        }}
        rows={live ? 1 : 2}
        maxLength={200}
        dir="auto"
        required={required}
        placeholder={placeholder}
        className={live ? "field line-field font-serif" : "field font-serif text-lg"}
        aria-label={placeholder}
        aria-describedby={counterId}
        lang={lang}
      />
      <p role="status" className="sr-only">{limit && countWords(text) > limit ? `Too many words. The limit is ${limit}.` : ""}</p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span id={counterId}><LineCounter text={text} form={form} position={position} /></span>
        {children ?? <SubmitButton pendingText="Adding…">Add line</SubmitButton>}
      </div>
    </div>
  );
}
