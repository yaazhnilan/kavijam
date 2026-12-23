"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { browserClient } from "./supabase/client";

export type Draft = { id: string; pen: string; text: string };
export type Here = { id: string; pen: string };

type Entry = {
  /** Set once the channel is open. */
  ch?: RealtimeChannel;
  refs: number;
  onDraft: Set<(d: Draft) => void>;
  onHere: Set<(h: Here[]) => void>;
  me?: Here;
  subscribed: boolean;
};

const channels = new Map<string, Entry>();
/** Channels still closing. The client would hand the old one back if we asked for the same name too soon. */
const closing = new Map<string, Promise<unknown>>();

/**
 * One realtime channel per jam, shared by the composer (which sends drafts)
 * and the live view (which shows other poets' drafts and who's here).
 * Drafts are broadcast only; nothing is stored until the line is added.
 * The channel is private: rules on `realtime.messages` decide who may listen and send,
 * once, when joining.
 */
function join(jamId: string): Entry {
  let e = channels.get(jamId);
  if (!e) {
    e = { refs: 0, onDraft: new Set(), onHere: new Set(), subscribed: false };
    channels.set(jamId, e);
    open(jamId, e);
  }
  e.refs++;
  return e;
}

async function open(jamId: string, entry: Entry) {
  await closing.get(jamId);
  const db = browserClient();
  await db.realtime.setAuth();
  if (channels.get(jamId) !== entry) return; // left before it opened
  const ch = db.channel(`typing:${jamId}`, { config: { private: true, broadcast: { self: false }, presence: { key: "" } } });
  entry.ch = ch;
  ch.on("broadcast", { event: "draft" }, ({ payload }) => entry.onDraft.forEach((f) => f(payload as Draft)));
  ch.on("presence", { event: "sync" }, () => {
    const seen = new Map<string, Here>();
    for (const metas of Object.values(ch.presenceState<Here>())) for (const m of metas) seen.set(m.id, { id: m.id, pen: m.pen });
    entry.onHere.forEach((f) => f([...seen.values()]));
  });
  ch.subscribe((status) => {
    if (status === "SUBSCRIBED") {
      entry.subscribed = true;
      if (entry.me) ch.track(entry.me);
    }
  });
}

function leave(jamId: string) {
  const e = channels.get(jamId);
  if (!e) return;
  if (--e.refs <= 0) {
    channels.delete(jamId);
    if (!e.ch) return;
    const done = browserClient().removeChannel(e.ch).catch(() => undefined).then(() => {
      if (closing.get(jamId) === done) closing.delete(jamId);
    });
    closing.set(jamId, done);
  }
}

/** Listen for other poets' drafts and presence in a jam. Returns a cleanup function. */
export function watchJam(jamId: string, me: Here, onDraft: (d: Draft) => void, onHere: (h: Here[]) => void) {
  const e = join(jamId);
  e.me = me;
  if (e.subscribed) e.ch?.track(me);
  e.onDraft.add(onDraft);
  e.onHere.add(onHere);
  return () => {
    e.onDraft.delete(onDraft);
    e.onHere.delete(onHere);
    leave(jamId);
  };
}

/** A sender for this poet's draft, throttled so typing doesn't flood the channel. */
export function draftSender(jamId: string, me: Here) {
  const e = join(jamId);
  let last = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending = "";
  const flush = () => {
    timer = null;
    last = Date.now();
    e.ch?.send({ type: "broadcast", event: "draft", payload: { ...me, text: pending } satisfies Draft });
  };
  return {
    send(text: string) {
      pending = text.slice(0, 200);
      if (timer) return;
      const wait = Math.max(0, 120 - (Date.now() - last));
      timer = setTimeout(flush, wait);
    },
    close() {
      if (timer) clearTimeout(timer);
      pending = "";
      flush();
      leave(jamId);
    },
  };
}
