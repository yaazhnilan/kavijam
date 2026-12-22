"use client";

import { useEffect, useRef, useState } from "react";
import { watchJam, type Draft, type Here } from "@/lib/typing";

const STALE_MS = 8000;

/** Shows other poets' lines as they type them, and who has the jam open. */
export function LiveTyping({ jamId, meId, mePen, lang, lines }: { jamId: string; meId: string; mePen: string; lang: string; lines: number }) {
  const [drafts, setDrafts] = useState<Map<string, Draft & { at: number }>>(new Map());
  const [here, setHere] = useState<Here[]>([]);

  // Screen readers hear once per line that someone is writing, and never the draft itself.
  const [said, setSaid] = useState("");
  const heard = useRef(new Set<string>());
  const [seenLines, setSeenLines] = useState(lines);
  if (seenLines !== lines) {
    setSeenLines(lines);
    setSaid("");
  }
  useEffect(() => heard.current.clear(), [lines]);

  useEffect(
    () =>
      watchJam(
        jamId,
        { id: meId, pen: mePen },
        (d) => {
          if (d.text.trim() && !heard.current.has(d.id)) {
            heard.current.add(d.id);
            setSaid(`${d.pen} is writing`);
          }
          setDrafts((prev) => {
            const next = new Map(prev);
            if (d.text.trim()) next.set(d.id, { ...d, at: Date.now() });
            else next.delete(d.id);
            return next;
          });
        },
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

  return (
    <div className="space-y-2">
      <p role="status" className="sr-only">{said}</p>
      {[...drafts.values()].map((d) => (
        <div key={d.id} aria-hidden="true" className="poem-enter rounded-2xl border border-dashed border-marigold/60 bg-marigold/5 px-4 py-3">
          <p className="text-xs font-semibold text-marigold-ink">{d.pen} is writing…</p>
          <p dir="auto" lang={lang} className="break-words font-serif text-lg italic text-ink-soft">
            {d.text}
            <span className="caret">▍</span>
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
