"use client";

import { sendLine } from "@/app/actions/jams";
import { dropLine, getLine, keepLine, type KeptLine } from "./kept-lines";

const sending = new Set<string>();

/**
 * Sends a kept line. Without a connection, or when the answer never comes, it
 * stays "waiting" for the next try: the database adds it at most once.
 */
export async function sendKept(userId: string, line: KeptLine) {
  const key = `${userId}:${line.jamId}`;
  if (sending.has(key)) return;
  if (!navigator.onLine) return keepLine(userId, { ...line, state: "waiting", why: undefined });
  sending.add(key);
  try {
    const { refused } = await sendLine(line.jamId, line.text, line.position);
    // The poet may have changed or thrown away the words meanwhile. Theirs win.
    const now = getLine(userId, line.jamId);
    if (now?.text !== line.text) return;
    if (refused) keepLine(userId, { ...line, state: "refused", why: refused });
    else dropLine(userId, line.jamId);
  } catch {
    const now = getLine(userId, line.jamId);
    if (now?.text === line.text) keepLine(userId, { ...line, state: "waiting", why: undefined });
  } finally {
    sending.delete(key);
  }
}
