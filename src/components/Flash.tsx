"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export function Flash() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const error = params.get("error");
  const ok = params.get("ok");
  const [shown, setShown] = useState<{ text: string; kind: "error" | "ok" } | null>(null);

  useEffect(() => {
    if (!error && !ok) return;
    setShown({ text: (error ?? ok)!, kind: error ? "error" : "ok" });
    const rest = new URLSearchParams(params.toString());
    rest.delete("error");
    rest.delete("ok");
    const q = rest.toString();
    router.replace(pathname + (q ? `?${q}` : ""), { scroll: false });
    const t = setTimeout(() => setShown(null), 5000);
    return () => clearTimeout(t);
  }, [error, ok, params, pathname, router]);

  if (!shown) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-4">
      <div
        role={shown.kind === "error" ? "alert" : "status"}
        className={`pointer-events-auto max-w-md rounded-2xl border px-4 py-3 text-sm shadow-lg bg-card ${
          shown.kind === "error" ? "border-danger text-danger" : "border-ok text-ok"
        }`}
        onClick={() => setShown(null)}
      >
        {shown.text}
      </div>
    </div>
  );
}
