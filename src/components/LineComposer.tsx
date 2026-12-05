"use client";

import { useState } from "react";
import { countUnits, FORMS } from "@/lib/forms";
import type { FormId } from "@/lib/types";
import { SubmitButton } from "./SubmitButton";

export function LineCounter({ text, form, position }: { text: string; form: FormId; position: number }) {
  const def = FORMS[form];
  if (!def.unit) return <span className="text-xs text-muted">{text.length}/200</span>;
  const target = def.pattern?.[position - 1];
  const n = countUnits(text, def.unit);
  const onTarget = target !== undefined && n === target;
  return (
    <span className={`text-xs ${onTarget ? "text-ok" : "text-muted"}`} aria-live="polite">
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
}: {
  name?: string;
  form: FormId;
  position: number;
  placeholder?: string;
  required?: boolean;
  children?: React.ReactNode;
}) {
  const [text, setText] = useState("");
  return (
    <div className="space-y-2">
      <textarea
        name={name}
        value={text}
        onChange={(e) => setText(e.target.value.replace(/\n/g, " "))}
        rows={2}
        maxLength={200}
        dir="auto"
        required={required}
        placeholder={placeholder}
        className="field font-serif text-lg"
        aria-label={placeholder}
      />
      <div className="flex items-center justify-between">
        <LineCounter text={text} form={form} position={position} />
        {children ?? <SubmitButton pendingText="Adding…">Add line</SubmitButton>}
      </div>
    </div>
  );
}
