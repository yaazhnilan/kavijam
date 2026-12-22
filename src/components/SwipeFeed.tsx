"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { browserClient } from "@/lib/supabase/client";
import { FEED_PAGE, type FeedTab } from "@/lib/feed";
import { viewerMarks } from "@/lib/viewer";
import type { Jam } from "@/lib/types";
import { PoemCard } from "./PoemCard";
import { loadPage, scrollMotion } from "./FeedList";

/** One poem per screen. Swipe (or scroll, or press the arrow keys) to move on. Uses the same cached feed pages as the list. */
export function SwipeFeed({
  tab,
  meId,
  initial,
  initialLiked,
  initialSaved,
}: {
  tab: FeedTab;
  meId: string;
  initial: Jam[];
  initialLiked: string[];
  initialSaved: string[];
}) {
  const [items, setItems] = useState(initial);
  const [liked, setLiked] = useState(() => new Set(initialLiked));
  const [saved, setSaved] = useState(() => new Set(initialSaved));
  const [index, setIndex] = useState(0);
  const [hasMore, setHasMore] = useState(initial.length >= FEED_PAGE);
  const loading = useRef(false);
  const box = useRef<HTMLDivElement>(null);

  const loadMore = useCallback(async () => {
    if (loading.current || !hasMore) return;
    loading.current = true;
    const before = items[items.length - 1]?.finished_at;
    const { jams, error } = await loadPage(tab, before);
    if (!error) {
      const known = new Set(items.map((j) => j.id));
      const fresh = jams.filter((j) => !known.has(j.id));
      setItems((prev) => [...prev, ...fresh]);
      setHasMore(jams.length >= FEED_PAGE);
      const marks = await viewerMarks(browserClient(), meId, fresh.map((j) => j.id));
      setLiked((prev) => new Set([...prev, ...marks.liked]));
      setSaved((prev) => new Set([...prev, ...marks.saved]));
    }
    loading.current = false;
  }, [hasMore, items, meId, tab]);

  function onScroll() {
    const el = box.current;
    if (!el) return;
    const i = Math.round(el.scrollTop / el.clientHeight);
    if (i !== index) setIndex(i);
    if (i >= items.length - 3) loadMore();
  }

  const go = useCallback((step: number) => {
    const el = box.current;
    if (el) el.scrollTo({ top: (index + step) * el.clientHeight, behavior: scrollMotion() });
  }, [index]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      if (e.key === "ArrowDown" || e.key === "j" || e.key === "PageDown") { e.preventDefault(); go(1); }
      if (e.key === "ArrowUp" || e.key === "k" || e.key === "PageUp") { e.preventDefault(); go(-1); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  if (items.length === 0) return <p className="text-muted">No poems here yet.</p>;

  return (
    <div className="relative">
      <div ref={box} onScroll={onScroll} className="swipe" data-testid="swipe-feed" role="region" tabIndex={0} aria-roledescription="carousel" aria-label="Poems, one at a time">
        {items.map((j, i) => (
          <section key={j.id} className="swipe-slide" role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${items.length}${hasMore ? "+" : ""}`}>
            <PoemCard jam={j} liked={liked.has(j.id)} saved={saved.has(j.id)} />
          </section>
        ))}
      </div>
      <div className="pointer-events-none absolute -right-14 top-1/2 hidden -translate-y-1/2 flex-col gap-2 lg:flex">
        <button type="button" onClick={() => go(-1)} disabled={index === 0} aria-label="Previous poem" className="pointer-events-auto icon-btn sheet h-9 w-9 justify-center disabled:opacity-30">↑</button>
        <button type="button" onClick={() => go(1)} disabled={index >= items.length - 1 && !hasMore} aria-label="Next poem" className="pointer-events-auto icon-btn sheet h-9 w-9 justify-center disabled:opacity-30">↓</button>
      </div>
      <p className="mt-2 text-center text-xs text-muted">
        <span role="status">Poem {index + 1} of {items.length}{hasMore ? "+" : ""}</span> · swipe up for the next poem
      </p>
    </div>
  );
}
