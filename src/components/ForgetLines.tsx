"use client";

import { dropAllLines } from "@/lib/kept-lines";

/** Wraps a form that ends the sign-in: words kept on this device go with it. */
export function ForgetLines({ confirm, children }: { /** What the form's `confirm` field must say first. */ confirm?: string; children: React.ReactNode }) {
  return (
    <div
      className="contents"
      onSubmit={(e) => {
        const typed = new FormData(e.target as HTMLFormElement).get("confirm");
        if (navigator.onLine && (!confirm || String(typed).trim() === confirm)) dropAllLines();
      }}
    >
      {children}
    </div>
  );
}
