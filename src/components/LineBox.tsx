"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { addLine } from "@/app/actions/jams";
import { dropLine, keepLine, parseLine, rawLine, watchLines, type KeptLine } from "@/lib/kept-lines";
import { sendKept } from "@/lib/send-line";
import type { FormId } from "@/lib/types";
import { LineComposer } from "./LineComposer";
import { boxOpened } from "./WaitingLines";

/** Where a poet writes the next line. The words are kept on the device until they're sent. */
export function LineBox({ jamId, me, form, position, lang }: { jamId: string; me: { id: string; pen: string }; form: FormId; position: number; lang: string }) {
  const raw = useSyncExternalStore(watchLines, () => rawLine(me.id, jamId), () => null);
  const kept = useMemo(() => parseLine(raw), [raw]);
  const [busy, setBusy] = useState(false);
  useEffect(() => boxOpened(jamId), [jamId]);

  const keep = (text: string, state: KeptLine["state"] = "draft") => keepLine(me.id, { jamId, text, position, state });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = kept?.text.trim();
    if (!text || busy) return;
    // Kept as waiting first: closing the page now must not lose track of it.
    keep(text, "waiting");
    setBusy(true);
    await sendKept(me.id, { jamId, text, position, at: 0, state: "waiting" });
    setBusy(false);
  }

  if (kept?.state === "waiting" && !busy) {
    return (
      <div className="space-y-2">
        <p role="status" className="text-sm font-semibold">Waiting to send</p>
        <p dir="auto" lang={lang} className="break-words font-serif text-lg">{kept.text}</p>
        <p className="text-xs text-muted">It goes by itself when you&apos;re back online with Kavijam open.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => keep(kept.text)}>Edit</button>
          <button type="button" className="btn btn-ghost" onClick={() => dropLine(me.id, jamId)}>Discard</button>
        </div>
      </div>
    );
  }

  return (
    <form action={addLine} onSubmit={submit} className="space-y-2">
      <input type="hidden" name="jam_id" value={jamId} />
      <input type="hidden" name="position" value={position} />
      <div role="alert">{kept?.state === "refused" && <p className="text-sm text-danger">{kept.why}</p>}</div>
      <LineComposer
        lang={lang}
        live={{ jamId, id: me.id, pen: me.pen }}
        form={form}
        position={position}
        placeholder={position > 1 ? "Write the next line…" : "Write the first line…"}
        value={kept?.text ?? ""}
        onChange={(text) => keep(text)}
      >
        <button className="btn btn-primary" disabled={busy}>{busy ? "Adding…" : "Add line"}</button>
      </LineComposer>
    </form>
  );
}
