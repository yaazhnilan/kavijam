"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/** A time of day in the reader's own time zone. The server doesn't know that zone, so it leaves a blank. */
export function ClockTime({ iso }: { iso: string }) {
  const here = useSyncExternalStore(never, () => true, () => false);
  return <time dateTime={iso}>{here ? new Date(iso).toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" }) : "\u00a0"}</time>;
}
