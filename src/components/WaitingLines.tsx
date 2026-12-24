"use client";

import Link from "next/link";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { allLines, dropLine, watchLines, type KeptLine } from "@/lib/kept-lines";
import { sendKept } from "@/lib/send-line";

const RETRY_MS = 15_000;

/** Jams whose own box is on screen. It shows its line itself. */
const boxes = new Set<string>();
const boxWatchers = new Set<() => void>();

export function boxOpened(jamId: string) {
  boxes.add(jamId);
  boxWatchers.forEach((f) => f());
  return () => {
    boxes.delete(jamId);
    boxWatchers.forEach((f) => f());
  };
}

function watch(f: () => void) {
  const stop = watchLines(f);
  boxWatchers.add(f);
  return () => {
    stop();
    boxWatchers.delete(f);
  };
}

/** Sends waiting lines when Kavijam opens or the connection returns, and shows the ones that couldn't be added. */
export function WaitingLines({ meId }: { meId: string }) {
  useEffect(() => {
    const send = () => {
      if (!navigator.onLine || document.visibilityState !== "visible") return;
      for (const line of allLines(meId)) if (line.state === "waiting") sendKept(meId, line);
    };
    send();
    const timer = setInterval(send, RETRY_MS);
    window.addEventListener("online", send);
    document.addEventListener("visibilitychange", send);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", send);
      document.removeEventListener("visibilitychange", send);
    };
  }, [meId]);

  const shown = useSyncExternalStore(
    watch,
    () => JSON.stringify(allLines(meId).filter((l) => l.state === "refused" && !boxes.has(l.jamId))),
    () => "[]",
  );
  const lines = useMemo(() => JSON.parse(shown) as KeptLine[], [shown]);

  return (
    <div role="alert">
      {lines.map((l) => (
        <section key={l.jamId} className="sheet mb-4 space-y-2 p-4" aria-label="A line that wasn't added">
          <p className="text-sm">Your line wasn&apos;t added: {l.why}</p>
          <p dir="auto" lang="" className="break-words font-serif text-lg">{l.text}</p>
          <div className="flex flex-wrap gap-2">
            <Link href={`/jams/${l.jamId}`} className="btn btn-ghost">See the poem</Link>
            <button type="button" className="btn btn-ghost" onClick={() => dropLine(meId, l.jamId)}>Discard</button>
          </div>
        </section>
      ))}
    </div>
  );
}
