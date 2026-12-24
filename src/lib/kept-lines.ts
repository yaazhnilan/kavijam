"use client";

/**
 * Words a poet has typed in a jam but not sent yet, kept on this device.
 * Each is stored under the poet's own id, so nobody else on the device sees it.
 */
export type KeptLine = {
  jamId: string;
  text: string;
  /** The line of the poem it was written for. */
  position: number;
  /** When it was last changed. */
  at: number;
  /** draft: being written. waiting: goes when there's a connection. refused: `why` says what happened. */
  state: "draft" | "waiting" | "refused";
  why?: string;
};

const PREFIX = "kavijam-line:";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/** Used when the browser refuses storage: words then last until the page closes. */
const memory = new Map<string, string>();
const watchers = new Set<() => void>();
const changed = () => watchers.forEach((f) => f());
const keyOf = (userId: string, jamId: string) => `${PREFIX}${userId}:${jamId}`;

function read(key: string): string | null {
  if (memory.has(key)) return memory.get(key)!;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, raw: string | null) {
  memory.delete(key);
  try {
    if (raw === null) localStorage.removeItem(key);
    else localStorage.setItem(key, raw);
  } catch {
    if (raw !== null) memory.set(key, raw);
  }
}

function keys(prefix: string): string[] {
  const all = new Set(memory.keys());
  try {
    for (let i = 0; i < localStorage.length; i++) all.add(localStorage.key(i)!);
  } catch {
    /* no storage */
  }
  return [...all].filter((k) => k.startsWith(prefix)).sort();
}

export function parseLine(raw: string | null): KeptLine | null {
  if (!raw) return null;
  try {
    const line = JSON.parse(raw) as KeptLine;
    return typeof line.text === "string" && Date.now() - line.at < MAX_AGE_MS ? line : null;
  } catch {
    return null;
  }
}

/** The stored text itself: it stays equal while nothing changes, which React needs. */
export const rawLine = (userId: string, jamId: string) => read(keyOf(userId, jamId));
export const getLine = (userId: string, jamId: string) => parseLine(rawLine(userId, jamId));

/** Keeps a line. Empty drafts are dropped. */
export function keepLine(userId: string, line: Omit<KeptLine, "at">) {
  write(keyOf(userId, line.jamId), line.text ? JSON.stringify({ ...line, at: Date.now() }) : null);
  changed();
}

export function dropLine(userId: string, jamId: string) {
  write(keyOf(userId, jamId), null);
  changed();
}

/** Every line this poet has kept here. Old ones are thrown away on the way. */
export function allLines(userId: string): KeptLine[] {
  return keys(`${PREFIX}${userId}:`).flatMap((key) => {
    const line = parseLine(read(key));
    if (!line) write(key, null);
    return line ? [line] : [];
  });
}

/** On signing out: nothing stays on the device. */
export function dropAllLines() {
  for (const key of keys(PREFIX)) write(key, null);
  changed();
}

export function watchLines(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key.startsWith(PREFIX)) onChange();
  };
  watchers.add(onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    watchers.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}
