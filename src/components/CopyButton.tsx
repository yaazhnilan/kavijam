"use client";

import { useState } from "react";

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-ghost"
      onClick={async () => {
        const url = text.startsWith("/") ? window.location.origin + text : text;
        if (navigator.share && text.startsWith("/")) {
          try {
            await navigator.share({ url, title: "Join my Kavijam jam" });
            return;
          } catch {
            /* fall back to copying */
          }
        }
        await navigator.clipboard.writeText(url);
        setDone(true);
        setTimeout(() => setDone(false), 2000);
      }}
    >
      {done ? "Copied" : label}
    </button>
  );
}
