"use client";

import { useEffect, useState } from "react";
import { watchJam, type Draft, type Here } from "@/lib/typing";

const STALE_MS = 8000;

/** Shows other poets' lines as they type them, and who has the jam open. */
export function LiveTyping({ jamId, meId, mePen }: { jamId: string; meId: string; mePen: string }) {
  const [drafts, setDrafts] = useState<Map<string, Draft & { at: number }>>(new Map());
  const [here, setHere] = useState<Here[]>([]);

  useEffect(
    () =>
      watchJam(
        jamId,
        { id: meId, pen: mePen },
        (d) =>
          setDrafts((prev) => {
            const next = new Map(prev);
            if (d.text.trim()) next.set(d.id, { ...d, at: Date.now() });
            else next.delete(d.id);
            return next;
          }),
        (h) => setHere(h.filter((p) => p.id !== meId)),
      ),
    [jamId, meId, mePen],
  );

  // Drop drafts from people who went quiet or left.
  useEffect(() => {
    const t = setInterval(() => {
      setDrafts((prev) => {
        const now = Date.now();
        const next = new Map([...prev].filter(([, d]) => now - d.at < STALE_MS));
        return next.size === prev.size ? prev : next;
      });
    }, 2000);
    return () => clearInterval(t);
  }, []);

  if (drafts.size === 0 && here.length === 0) return null;
  return (
    <div className="space-y-2" aria-live="polite">
      {[...drafts.values()].map((d) => (
        <div key={d.id} className="poem-enter rounded-2xl border border-dashed border-marigold/60 bg-marigold/5 px-4 py-3">
          <p className="text-xs font-semibold text-marigold-ink">{d.pen} is writing…</p>
          <p dir="auto" className="font-serif text-lg italic text-ink-soft">
            {d.text}
            <span className="caret" aria-hidden="true">▍</span>
          </p>
        </div>
      ))}
      {here.length > 0 && (
        <p className="flex items-center gap-2 text-xs text-muted">
          <span className="inline-block h-2 w-2 rounded-full bg-ok" aria-hidden="true" />
          Here now: {here.map((h) => h.pen).join(", ")}
        </p>
      )}
    </div>
  );
}
