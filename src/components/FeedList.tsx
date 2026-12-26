"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { browserClient } from "@/lib/supabase/client";
import { fetchFeedPage, FEED_PAGE, type FeedTab } from "@/lib/feed";
import { viewerMarks } from "@/lib/viewer";
import type { Jam } from "@/lib/types";
import { PoemCard } from "./PoemCard";

const PULL_TRIGGER = 70;
const STALE_AFTER_MS = 30_000;
/** How often an open feed asks "anything new?". The answer is cached and shared, so this is cheap. */
const POLL_MS = 10_000;

/**
 * One page of the feed. "For you" comes from the shared cached endpoint;
 * "Following" is personal, so it reads the database directly.
 */
export async function loadPage(tab: FeedTab, before?: string | null): Promise<{ jams: Jam[]; error: unknown }> {
  if (tab === "following") return fetchFeedPage(browserClient(), tab, before);
  try {
    const res = await fetch(`/api/feed${before ? `?before=${encodeURIComponent(before)}` : ""}`);
    const body = (await res.json()) as { jams: Jam[]; error: string | null };
    return { jams: body.jams ?? [], error: res.ok ? null : body.error ?? "failed" };
  } catch (e) {
    return { jams: [], error: e };
  }
}

/** Smooth scrolling, unless the device asks for less motion. */
export const scrollMotion = (): ScrollBehavior => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

const time = (iso?: string | null) => (iso ? Date.parse(iso) : 0);

export function FeedList({
  tab,
  meId,
  initial,
  initialLiked,
  initialSaved,
  between,
}: {
  tab: FeedTab;
  meId: string;
  initial: Jam[];
  initialLiked: string[];
  initialSaved: string[];
  /** Shown after the first two poems. */
  between?: React.ReactNode;
}) {
  const [items, setItems] = useState(initial);
  const [liked, setLiked] = useState(() => new Set(initialLiked));
  const [saved, setSaved] = useState(() => new Set(initialSaved));
  const [pending, setPending] = useState<Jam[]>([]);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [hasMore, setHasMore] = useState(initial.length >= FEED_PAGE);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [pull, setPull] = useState(0);
  const [offline, setOffline] = useState(false);

  const itemsRef = useRef(items);
  const pendingRef = useRef(pending);
  useEffect(() => {
    itemsRef.current = items;
    pendingRef.current = pending;
  }, [items, pending]);
  const sentinel = useRef<HTMLDivElement>(null);

  const addMarks = useCallback(
    async (jams: Jam[], replace = false) => {
      const marks = await viewerMarks(browserClient(), meId, jams.map((j) => j.id));
      setLiked((prev) => (replace ? marks.liked : new Set([...prev, ...marks.liked])));
      setSaved((prev) => (replace ? marks.saved : new Set([...prev, ...marks.saved])));
    },
    [meId],
  );

  /** Put new poems on top with a soft arrival animation. */
  const reveal = useCallback((jams: Jam[]) => {
    if (jams.length === 0) return;
    setItems((prev) => {
      const known = new Set(prev.map((j) => j.id));
      return [...jams.filter((j) => !known.has(j.id)), ...prev];
    });
    setFresh(new Set(jams.map((j) => j.id)));
    setPending([]);
  }, []);

  const showPending = () => {
    reveal(pendingRef.current);
    window.scrollTo({ top: 0, behavior: scrollMotion() });
  };

  /** Reload the newest page, keeping what's already on screen in place. */
  const refresh = useCallback(async () => {
    setRefreshing(true);
    const { jams, error } = await loadPage(tab);
    setRefreshing(false);
    if (error) {
      setOffline(true);
      return;
    }
    setOffline(false);
    await addMarks(jams);
    const known = new Set(itemsRef.current.map((j) => j.id));
    const newOnes = jams.filter((j) => !known.has(j.id));
    // Refresh like counts and lines of poems already shown.
    const byId = new Map(jams.map((j) => [j.id, j]));
    setItems((prev) => prev.map((j) => byId.get(j.id) ?? j));
    reveal([...pendingRef.current.filter((p) => !byId.has(p.id)), ...newOnes].sort((a, b) => (b.finished_at ?? "").localeCompare(a.finished_at ?? "")));
  }, [tab, addMarks, reveal]);

  // Near-live: every few seconds, ask when the newest poem was finished. Only if
  // that's newer than what's on screen, fetch the first page and show the new ones.
  useEffect(() => {
    let busy = false;
    const check = async () => {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      try {
        const res = await fetch("/api/feed/latest");
        const { latest } = (await res.json()) as { latest: string | null };
        setOffline(false);
        const shown = [...pendingRef.current, ...itemsRef.current];
        const newest = Math.max(0, ...shown.map((j) => time(j.finished_at)));
        if (!latest || time(latest) <= newest) return;
        const { jams, error } = await loadPage(tab);
        if (error) return;
        const known = new Set(shown.map((j) => j.id));
        const newOnes = jams.filter((j) => !known.has(j.id));
        if (newOnes.length === 0) return;
        await addMarks(newOnes);
        // At the top of the page: slide them straight in. Further down: offer a pill, so reading isn't disturbed.
        if (window.scrollY < 120 && pendingRef.current.length === 0) reveal(newOnes);
        else setPending((p) => [...newOnes.filter((j) => !p.some((x) => x.id === j.id)), ...p]);
      } catch {
        setOffline(true);
      } finally {
        busy = false;
      }
    };
    const timer = setInterval(check, POLL_MS);
    return () => clearInterval(timer);
  }, [tab, addMarks, reveal]);

  // Catch up after the app was in the background or the phone was offline.
  useEffect(() => {
    let hiddenAt = 0;
    const onVis = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > STALE_AFTER_MS) refresh();
    };
    const onOnline = () => refresh();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("online", onOnline);
    };
  }, [refresh]);

  // Endless scroll: load the next page before the reader reaches the end.
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting || loadingMore) return;
        setLoadingMore(true);
        const last = itemsRef.current[itemsRef.current.length - 1];
        const { jams, error } = await loadPage(tab, last?.finished_at);
        if (!error) {
          await addMarks(jams);
          setItems((prev) => {
            const known = new Set(prev.map((j) => j.id));
            return [...prev, ...jams.filter((j) => !known.has(j.id))];
          });
          setHasMore(jams.length >= FEED_PAGE);
        }
        setLoadingMore(false);
      },
      { rootMargin: "800px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [tab, hasMore, loadingMore, addMarks]);

  // Pull to refresh (touch screens).
  useEffect(() => {
    let startY: number | null = null;
    let dist = 0;
    const down = (e: TouchEvent) => {
      startY = window.scrollY <= 0 ? e.touches[0].clientY : null;
      dist = 0;
    };
    const move = (e: TouchEvent) => {
      if (startY === null) return;
      dist = Math.max(0, e.touches[0].clientY - startY);
      setPull(Math.min(110, dist * 0.5));
    };
    const up = () => {
      if (startY !== null && dist * 0.5 >= PULL_TRIGGER) refresh();
      startY = null;
      setPull(0);
    };
    window.addEventListener("touchstart", down, { passive: true });
    window.addEventListener("touchmove", move, { passive: true });
    window.addEventListener("touchend", up);
    return () => {
      window.removeEventListener("touchstart", down);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", up);
    };
  }, [refresh]);

  const ready = pull >= PULL_TRIGGER;

  return (
    <div className="relative">
      {/* Pull indicator */}
      <div
        className="flex items-end justify-center overflow-hidden text-xs text-muted transition-[height] duration-150"
        style={{ height: refreshing ? 44 : pull }}
        aria-hidden={!refreshing}
      >
        <span className="mb-2 flex items-center gap-2">
          <Spinner spinning={refreshing} angle={pull * 3} />
          {refreshing ? "Refreshing…" : ready ? "Release to refresh" : "Pull to refresh"}
        </span>
      </div>

      <div className="mb-3 flex items-center gap-2 text-muted">
        <h2 className="mr-auto text-[1.1rem] font-bold text-ink-soft">New poems</h2>
        <span role="status" className="text-danger">{offline && "Offline. Showing what you have."}</span>
        <button onClick={refresh} disabled={refreshing} className="icon-btn" aria-label="Refresh feed">
          <Spinner spinning={refreshing} angle={0} />
        </button>
      </div>

      <p role="status" className="sr-only">{pending.length > 0 && `New poems are ready at the top: ${pending.length}`}</p>
      {pending.length > 0 && (
        <button
          onClick={showPending}
          className="poem-enter sticky top-20 z-20 mx-auto mb-4 flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper shadow-lg"
        >
          ↑ {pending.length} new {pending.length === 1 ? "poem" : "poems"}
        </button>
      )}

      {items.length === 0 ? (
        <div className="card space-y-3 p-6 text-center">
          <p className="font-serif text-lg">{tab === "following" ? "No poems from people you follow yet." : "No finished poems yet. Be the first."}</p>
          <div className="flex justify-center gap-2">
            <Link href="/jams/new" className="btn btn-primary">Start a jam</Link>
            <Link href="/jams" className="btn btn-ghost">Join one</Link>
          </div>
        </div>
      ) : (
        <div className="space-y-10">
          {items.map((j, i) => (
            <Fragment key={j.id}>
              {i === Math.min(2, items.length - 1) && between}
              <PoemCard jam={j} liked={liked.has(j.id)} saved={saved.has(j.id)} fresh={fresh.has(j.id)} />
            </Fragment>
          ))}
        </div>
      )}

      <div ref={sentinel} />
      {loadingMore && <FeedSkeleton count={1} />}
      {!hasMore && items.length > 0 && <p className="py-8 text-center text-xs text-muted">You&apos;ve reached the first poems. Write the next one?</p>}
    </div>
  );
}

function Spinner({ spinning, angle }: { spinning: boolean; angle: number }) {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"
      className={spinning ? "spin" : ""} style={{ transform: spinning ? undefined : `rotate(${angle}deg)` }}>
      <path d="M21 12a9 9 0 1 1-3-6.7M21 4v5h-5" />
    </svg>
  );
}

export function FeedSkeleton({ count = 2 }: { count?: number }) {
  return (
    <div className="mt-6 space-y-6" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton h-80 rounded-[1.75rem]" />
      ))}
    </div>
  );
}
