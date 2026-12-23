"use client";

import { useState } from "react";

const MAX_BYTES = 2 * 1024 * 1024;

/** A picture field that turns away files over 2 MB before they are sent, since the server won't take in very large ones. */
export function ImageInput({ name }: { name: string }) {
  const [error, setError] = useState("");
  return (
    <>
      <input
        id={name}
        name={name}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        aria-describedby={error ? `${name}-error` : undefined}
        onChange={(e) => {
          const tooBig = (e.target.files?.[0]?.size ?? 0) > MAX_BYTES;
          if (tooBig) e.target.value = "";
          setError(tooBig ? "Images must be under 2 MB" : "");
        }}
        className="block w-full min-w-0 text-sm file:mr-3 file:rounded-full file:border-0 file:bg-paper-2 file:px-3 file:py-1.5 file:font-semibold file:text-ink"
      />
      {error && <p id={`${name}-error`} role="alert" className="text-sm text-danger">{error}</p>}
    </>
  );
}
