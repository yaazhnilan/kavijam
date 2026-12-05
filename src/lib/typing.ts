"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { browserClient } from "./supabase/client";

export type Draft = { id: string; pen: string; text: string };
export type Here = { id: string; pen: string };

type Entry = {
  ch: RealtimeChannel;
  refs: number;
  onDraft: Set<(d: Draft) => void>;
  onHere: Set<(h: Here[]) => void>;
  me?: Here;
  subscribed: boolean;
};

const channels = new Map<string, Entry>();

/**
 * One realtime channel per jam, shared by the composer (which sends drafts)
 * and the live view (which shows other poets' drafts and who's here).
 * Drafts are broadcast only; nothing is stored until the line is added.
 */
function join(jamId: string): Entry {
  let e = channels.get(jamId);
  if (!e) {
    const ch = browserClient().channel(`typing:${jamId}`, { config: { broadcast: { self: false }, presence: { key: "" } } });
    const entry: Entry = { ch, refs: 0, onDraft: new Set(), onHere: new Set(), subscribed: false };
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
    channels.set(jamId, (e = entry));
  }
  e.refs++;
  return e;
}

function leave(jamId: string) {
  const e = channels.get(jamId);
  if (!e) return;
  if (--e.refs <= 0) {
    browserClient().removeChannel(e.ch);
    channels.delete(jamId);
  }
}

/** Listen for other poets' drafts and presence in a jam. Returns a cleanup function. */
export function watchJam(jamId: string, me: Here, onDraft: (d: Draft) => void, onHere: (h: Here[]) => void) {
  const e = join(jamId);
  e.me = me;
  if (e.subscribed) e.ch.track(me);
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
    e.ch.send({ type: "broadcast", event: "draft", payload: { ...me, text: pending } satisfies Draft });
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
