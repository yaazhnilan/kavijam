"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export function Flash() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const error = params.get("error");
  const ok = params.get("ok");
  const incoming = error ? `error:${error}` : ok ? `ok:${ok}` : null;
  const [shown, setShown] = useState<{ text: string; kind: "error" | "ok" } | null>(null);
  const [seen, setSeen] = useState<string | null>(null);

  // A new message in the URL: show it (done during render, not in an effect).
  if (incoming !== seen) {
    setSeen(incoming);
    if (incoming) setShown({ text: (error ?? ok)!, kind: error ? "error" : "ok" });
  }

  // Then take it out of the URL so a refresh or the back button doesn't repeat it.
  useEffect(() => {
    if (!incoming) return;
    const rest = new URLSearchParams(params.toString());
    rest.delete("error");
    rest.delete("ok");
    const q = rest.toString();
    router.replace(pathname + (q ? `?${q}` : ""), { scroll: false });
  }, [incoming, params, pathname, router]);

  useEffect(() => {
    if (!shown) return;
    const t = setTimeout(() => setShown(null), 5000);
    return () => clearTimeout(t);
  }, [shown]);

  // Both regions are always on the page, so screen readers notice when text lands in them.
  const note = shown && (
    <div
      className={`pointer-events-auto max-w-md rounded-2xl border px-4 py-3 text-sm shadow-lg bg-card ${
        shown.kind === "error" ? "border-danger text-danger" : "border-ok text-ok"
      }`}
      onClick={() => setShown(null)}
    >
      {shown.text}
    </div>
  );
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-4">
      <div role="alert">{shown?.kind === "error" && note}</div>
      <div role="status">{shown?.kind === "ok" && note}</div>
    </div>
  );
}
