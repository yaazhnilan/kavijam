"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { FORMS, LANGUAGES } from "@/lib/forms";
import { authorTints, timeAgo } from "@/lib/queries";
import type { Jam, MiniProfile } from "@/lib/types";
import { browserClient, myId } from "@/lib/supabase/client";
import { togglePin } from "@/app/actions/profile";

/** Deep two-tone backdrops. Each poem gets one, picked from its id, so it keeps it everywhere. */
const MOODS = [
  ["#23255c", "#6a3a8a"], // dusk
  ["#8f4313", "#5e1a2b"], // ember
  ["#134656", "#1d6a66"], // monsoon
  ["#2c531d", "#17433a"], // leaf
  ["#1b2a4a", "#2b5f93"], // night sea
  ["#6f1f43", "#36205a"], // jamun
] as const;

function moodFor(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return MOODS[h % MOODS.length];
}

/** The ruled strip used while a jam is being written: one row per line, tinted by poet. */
export function PoemLines({ jam }: { jam: Jam }) {
  const tints = authorTints(jam);
  return (
    <ol className="leaf px-5 py-3 font-serif">
      {jam.lines.map((l) => {
        const tint = tints.get(l.author_id ?? "gone") ?? 1;
        return (
          <li key={l.id} className="flex min-h-[2.2rem] items-baseline justify-between gap-3 py-1">
            <span dir="auto" className="text-[1.08rem] leading-snug" style={{ borderInlineStart: `3px solid var(--tint-${tint})`, paddingInlineStart: "0.6rem" }}>
              {l.body}
            </span>
            {l.author ? (
              <Link href={`/u/${l.author.pen_name}`} className="shrink-0 font-sans text-xs font-medium hover:underline" style={{ color: `var(--tint-${tint})` }}>
                {l.author.pen_name}
                {l.author.is_bot && <span className="ml-1 rounded bg-paper-2 px-1 text-[0.6rem] uppercase tracking-wide text-muted">bot</span>}
              </Link>
            ) : (
              <span className="shrink-0 font-sans text-xs text-muted">former poet</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function poetsOf(jam: Jam): MiniProfile[] {
  const seen = new Map<string, MiniProfile>();
  for (const l of jam.lines) if (l.author && !seen.has(l.author.id)) seen.set(l.author.id, l.author);
  return [...seen.values()];
}

function Initial({ p, ring }: { p: MiniProfile; ring: string }) {
  const name = p.display_name || p.pen_name;
  return p.avatar_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={p.avatar_url} alt="" className="h-7 w-7 rounded-full object-cover" style={{ boxShadow: `0 0 0 2px ${ring}` }} />
  ) : (
    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/20 font-serif text-xs font-semibold" style={{ boxShadow: `0 0 0 2px ${ring}` }}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function PoemCard({
  jam,
  liked = false,
  saved = false,
  pinned,
  fresh = false,
}: {
  jam: Jam;
  liked?: boolean;
  saved?: boolean;
  /** When set, shows a pin/unpin button (own profile). */
  pinned?: boolean;
  /** Plays the arrival animation (a poem that just landed in the live feed). */
  fresh?: boolean;
}) {
  const form = FORMS[jam.form];
  const [from, to] = moodFor(jam.id);
  const poets = poetsOf(jam);
  const finished = jam.status === "finished";
  const [isLiked, setLiked] = useState(liked);
  const [count, setCount] = useState(jam.likes?.[0]?.count ?? 0);
  const [isSaved, setSaved] = useState(saved);
  const [burst, setBurst] = useState(0);
  const [shareNote, setShareNote] = useState("");
  const busy = useRef(false);

  // Keep in step when the server sends fresher data (e.g. after a refresh).
  const [seen, setSeen] = useState({ liked, saved, likes: jam.likes });
  if (seen.liked !== liked || seen.saved !== saved || seen.likes !== jam.likes) {
    setSeen({ liked, saved, likes: jam.likes });
    setLiked(liked);
    setSaved(saved);
    setCount(jam.likes?.[0]?.count ?? 0);
  }

  async function toggleLike(force?: boolean) {
    const next = force ?? !isLiked;
    if (next) setBurst((b) => b + 1);
    if (next === isLiked || busy.current) return;
    busy.current = true;
    setLiked(next);
    setCount((c) => c + (next ? 1 : -1));
    const uid = await myId();
    const db = browserClient();
    const { error } = next
      ? await db.from("likes").insert({ jam_id: jam.id, user_id: uid })
      : await db.from("likes").delete().eq("jam_id", jam.id).eq("user_id", uid);
    if (error && !error.message.includes("duplicate")) {
      setLiked(!next);
      setCount((c) => c + (next ? -1 : 1));
    }
    busy.current = false;
  }

  async function toggleSave() {
    const next = !isSaved;
    setSaved(next);
    const uid = await myId();
    const db = browserClient();
    const { error } = next
      ? await db.from("saves").insert({ jam_id: jam.id, user_id: uid })
      : await db.from("saves").delete().eq("jam_id", jam.id).eq("user_id", uid);
    if (error && !error.message.includes("duplicate")) setSaved(!next);
  }

  async function share() {
    const url = `${window.location.origin}/jams/${jam.id}`;
    const text = jam.lines.map((l) => l.body).join("\n");
    try {
      if (navigator.share) await navigator.share({ title: jam.title || "A poem on Kavijam", text, url });
      else {
        await navigator.clipboard.writeText(url);
        setShareNote("Link copied");
        setTimeout(() => setShareNote(""), 1800);
      }
    } catch {
      /* share sheet closed */
    }
  }

  return (
    <article
      data-testid="poem-card"
      className={`poem-poster relative overflow-hidden rounded-[1.75rem] text-[#fbf6ec] shadow-[0_10px_30px_-12px_rgba(20,16,40,0.55)] ${fresh ? "poem-enter" : ""}`}
      style={{ background: `radial-gradient(120% 80% at 100% 0%, rgba(240,181,82,0.28), transparent 55%), linear-gradient(155deg, ${from}, ${to})` }}
    >
      <LeafWatermark />
      <header className="relative flex items-center gap-2 px-5 pt-5 text-[0.72rem] font-medium">
        <span className="rounded-full bg-white/15 px-2.5 py-1 backdrop-blur-sm">
          {form.name}
          {form.nativeName ? ` · ${form.nativeName}` : ""}
        </span>
        {jam.language !== "en" && <span className="rounded-full bg-white/15 px-2.5 py-1 backdrop-blur-sm">{LANGUAGES[jam.language]}</span>}
        <span className="ml-auto text-white/70" suppressHydrationWarning>
          {finished ? (jam.finished_at ? timeAgo(jam.finished_at) : "") : `${jam.lines.length} of ${jam.line_count} lines`}
        </span>
      </header>

      <Link href={`/jams/${jam.id}`} className="relative block px-6 pb-2 pt-5 text-center" onDoubleClick={(e) => { e.preventDefault(); if (finished) toggleLike(true); }}>
        <h2 className="font-serif text-[1.35rem] font-semibold leading-tight">{jam.title || `Untitled ${form.name.toLowerCase()}`}</h2>
        {jam.prompt && <p className="mt-1 text-sm italic text-white/70">{jam.prompt}</p>}
        <ol className="mx-auto mt-5 max-w-md space-y-3 font-serif">
          {jam.lines.map((l) => (
            <li key={l.id} className={form.couplets && l.position % 2 === 0 && l.position < jam.line_count ? "pb-4" : ""}>
              <p dir="auto" className="text-[1.2rem] leading-snug">{l.body}</p>
              <p className="mt-0.5 font-sans text-[0.68rem] tracking-wide text-white/60">
                {l.author ? `${l.author.pen_name}${l.author.is_bot ? " · bot" : ""}` : "former poet"}
              </p>
            </li>
          ))}
          {!finished &&
            Array.from({ length: Math.max(0, jam.line_count - jam.lines.length) }, (_, i) => (
              <li key={`gap-${i}`} aria-hidden="true" className="mx-auto h-[1.6rem] w-2/3 rounded-full border border-dashed border-white/25" />
            ))}
        </ol>
        {burst > 0 && <span key={burst} className="heart-burst pointer-events-none absolute left-1/2 top-1/2 text-6xl" aria-hidden="true">♥</span>}
      </Link>

      <div className="relative mt-3 flex flex-wrap items-center gap-2 px-5 pb-4">
        <div className="flex -space-x-2">
          {poets.slice(0, 5).map((p) => (
            <Link key={p.id} href={`/u/${p.pen_name}`} title={p.pen_name}>
              <Initial p={p} ring={to} />
            </Link>
          ))}
        </div>
        {poets.length === 1 && <span className="truncate text-xs text-white/75">{poets[0].pen_name}</span>}
        <span className="sr-only">{poets.length} poets</span>

        {finished && (
          <div className="ml-auto flex items-center gap-1">
            <button onClick={() => toggleLike()} aria-pressed={isLiked} aria-label={isLiked ? "Unlike" : "Like"} className="poster-btn">
              <span className={isLiked ? "heart-on text-[#f7c25c]" : ""}>{isLiked ? "♥" : "♡"}</span>
              <span className="tabular-nums">{count}</span>
            </button>
            <Link href={`/jams/${jam.id}#comments-h`} aria-label={`Comments (${jam.comments?.[0]?.count ?? 0})`} className="poster-btn">
              <CommentIcon />
              <span className="tabular-nums">{jam.comments?.[0]?.count ?? 0}</span>
            </Link>
            <button onClick={toggleSave} aria-pressed={isSaved} aria-label={isSaved ? "Unsave" : "Save"} className="poster-btn">
              <BookmarkIcon filled={isSaved} />
            </button>
            <button onClick={share} aria-label="Share" className="poster-btn">
              <ShareIcon />
            </button>
            {pinned !== undefined && (
              <form action={togglePin}>
                <input type="hidden" name="jam_id" value={jam.id} />
                <button className="poster-btn text-xs">{pinned ? "Unpin" : "Pin"}</button>
              </form>
            )}
          </div>
        )}
      </div>
      {shareNote && <p role="status" className="absolute bottom-16 right-5 rounded-full bg-black/40 px-3 py-1 text-xs">{shareNote}</p>}
    </article>
  );
}

function LeafWatermark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 64 64" className="pointer-events-none absolute -bottom-6 -left-6 h-40 w-40 opacity-[0.07]">
      <path d="M46 10C30 12 18 24 16 42c-.4 3.6-.6 7-.6 10 3-.2 6.4-.6 10-1.2C42.6 48 52 34 52 16c0-2.2-.4-4.2-1-6-1.6 0-3.2 0-5 0z" fill="currentColor" />
    </svg>
  );
}

function BookmarkIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 3h12v18l-6-4-6 4z" />
    </svg>
  );
}

function CommentIcon() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
    </svg>
  );
}
