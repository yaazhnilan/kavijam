"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { FORMS, languageName, poemLang, promptLang } from "@/lib/forms";
import { authorTints, photoUrl, timeAgo } from "@/lib/queries";
import { MentionText } from "./MentionText";
import { MOODS, isMood } from "@/lib/rewards";
import type { Jam, MiniProfile } from "@/lib/types";
import { browserClient, myId } from "@/lib/supabase/client";
import { togglePin } from "@/app/actions/profile";

function Letter({ name, tint }: { name: string; tint: number }) {
  return <span className="poet-letter" style={{ "--t": `var(--tint-${tint})` } as React.CSSProperties} aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>;
}

/** The lines of a poem, each with its writer's initial. With `live`, a screen reader hears each new line once. */
export function PoemLines({ jam, size = "lg", live = false, blanks = true }: { jam: Jam; size?: "lg" | "md"; live?: boolean; blanks?: boolean }) {
  const tints = authorTints(jam);
  const form = FORMS[jam.form];
  return (
    <ol className="space-y-2" aria-live={live ? "polite" : undefined}>
      {jam.lines.map((l) => {
        const tint = tints.get(l.author_id ?? "gone") ?? 1;
        const who = l.author ? `${l.author.pen_name}${l.author.is_bot ? " (bot)" : ""}` : "former poet";
        return (
          <li key={l.id} className={`flex items-start gap-2.5 ${form.couplets && l.position % 2 === 0 && l.position < jam.line_count ? "pb-3" : ""}`}>
            {l.author ? (
              <Link href={`/u/${l.author.pen_name}`} title={who} className="mt-[0.6rem] flex" onClick={(e) => e.stopPropagation()}>
                <Letter name={l.author.display_name || l.author.pen_name} tint={tint} />
              </Link>
            ) : (
              <span className="mt-[0.6rem] flex"><Letter name="?" tint={tint} /></span>
            )}
            <p dir="auto" lang={poemLang(jam.language)} className={`min-w-0 text-pretty break-words font-serif leading-[1.3] ${size === "lg" ? "text-[1.5rem]" : "text-[1.25rem]"}`}>
              <MentionText text={l.body} />
              <span className="sr-only" lang="en"> by {who}</span>
            </p>
          </li>
        );
      })}
      {blanks && Array.from({ length: jam.line_count - jam.lines.length }, (_, i) => (
        <li key={`blank-${i}`} aria-hidden="true" className="pl-[1.6rem]"><span className={`blank-line ${i === 0 ? "next" : ""}`} /></li>
      ))}
    </ol>
  );
}

function poetsOf(jam: Jam): MiniProfile[] {
  const seen = new Map<string, MiniProfile>();
  for (const l of jam.lines) if (l.author && !seen.has(l.author.id)) seen.set(l.author.id, l.author);
  return [...seen.values()];
}

export function PoemCard({
  jam,
  liked = false,
  saved = false,
  pinned,
  fresh = false,
  showJoin = true,
  blanks = true,
}: {
  jam: Jam;
  liked?: boolean;
  saved?: boolean;
  /** When set, shows a pin/unpin button (own profile). */
  pinned?: boolean;
  /** Plays the arrival animation (a poem that just landed in the live feed). */
  fresh?: boolean;
  /** Show the Join button on open jams (off on the jam's own page). */
  showJoin?: boolean;
  /** Rule the lines that are still to be written. */
  blanks?: boolean;
}) {
  const form = FORMS[jam.form];
  const poets = poetsOf(jam);
  const finished = jam.status === "finished";
  const [isLiked, setLiked] = useState(liked);
  const [count, setCount] = useState(jam.like_count ?? 0);
  const [isSaved, setSaved] = useState(saved);
  const [burst, setBurst] = useState(0);
  const [shareNote, setShareNote] = useState("");
  const busy = useRef(false);

  // Keep in step when the server sends fresher data (e.g. after a refresh).
  const [seen, setSeen] = useState({ liked, saved, likes: jam.like_count });
  if (seen.liked !== liked || seen.saved !== saved || seen.likes !== jam.like_count) {
    setSeen({ liked, saved, likes: jam.like_count });
    setLiked(liked);
    setSaved(saved);
    setCount(jam.like_count ?? 0);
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
    const title = jam.title || "A poem on Kavijam";
    try {
      // Finished poems share as a picture where the phone allows it.
      if (finished && navigator.canShare) {
        const res = await fetch(`/api/poems/${jam.id}/image`);
        if (res.ok) {
          const file = new File([await res.blob()], "kavijam-poem.png", { type: "image/png" });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title, url });
            return;
          }
        }
      }
      if (navigator.share) await navigator.share({ title, text: jam.lines.map((l) => l.body).join("\n"), url });
      else {
        await navigator.clipboard.writeText(url);
        setShareNote("Link copied");
        setTimeout(() => setShareNote(""), 1800);
      }
    } catch {
      /* share sheet closed */
    }
  }

  const comments = jam.comment_count ?? 0;
  const photo = photoUrl(jam.photo_path);

  return (
    <article data-testid="poem-card" className={`poem-card relative ${photo ? "poem-photo" : ""} ${fresh ? "poem-enter" : ""}`}>
      {photo && (
        <div className="photo-bg" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo} alt="" loading="lazy" decoding="async" />
        </div>
      )}
      <header className="flex items-start gap-3">
        <h2 className="min-w-0 flex-1 text-[1.35rem] font-bold leading-tight">
          <Link href={`/jams/${jam.id}`} lang={jam.title ? poemLang(jam.language) : undefined}>{jam.title || `Untitled ${form.name.toLowerCase()}`}</Link>{" "}
          <span className="inline-block max-w-full align-middle font-sans text-sm font-normal text-muted">
            {form.name}
            {jam.language !== "en" && ` · ${languageName(jam.language).split(" · ")[0]}`}
            {jam.mood && isMood(jam.mood) && ` · ${MOODS[jam.mood].name}`}
          </span>
        </h2>
        {!finished && <span className="sr-only" role="img" aria-label={`${jam.lines.length} of ${jam.line_count} lines written`} />}
      </header>
      {jam.prompt && <p lang={promptLang(jam)} className="mt-1 text-sm italic text-muted">{jam.prompt}</p>}

      <div className="relative mt-3" onDoubleClick={() => { if (finished) toggleLike(true); }}>
        <PoemLines jam={jam} live={!showJoin} blanks={blanks} />
        {burst > 0 && <span key={burst} className="heart-burst pointer-events-none absolute left-1/2 top-1/2 text-6xl" aria-hidden="true">♥</span>}
      </div>

      {finished && (
        <p className="mt-3 text-[0.95rem] text-muted">
          by {poets.map((p, i) => <span key={p.id}>{i > 0 && (i === poets.length - 1 ? " and " : ", ")}<Link href={`/u/${p.pen_name}`} className="text-ink-soft underline-offset-4 hover:underline">{p.display_name || p.pen_name}{p.is_bot && " (bot)"}</Link></span>)}
        </p>
      )}
      {(finished || blanks) && <footer className="mt-3 flex flex-wrap items-center gap-1">
        {finished ? (
          <>
            <button onClick={() => toggleLike()} className="icon-btn -ml-1.5">
              <HeartIcon filled={isLiked} />
              <span className="sr-only">{isLiked ? "Unlike" : "Like"} </span>
              <span className="tabular-nums">{count}</span>
            </button>
            <Link href={`/jams/${jam.id}#comments-h`} className="icon-btn">
              <CommentIcon />
              <span className="sr-only">Comments </span>
              <span className="tabular-nums">{comments}</span>
            </Link>
            <span className="ml-auto text-xs text-muted" suppressHydrationWarning>{jam.finished_at ? timeAgo(jam.finished_at) : ""}</span>
            <button onClick={toggleSave} aria-label={isSaved ? "Unsave" : "Save"} className="icon-btn">
              <BookmarkIcon filled={isSaved} />
            </button>
            <button onClick={share} aria-label="Share" className="icon-btn -mr-1.5">
              <ShareIcon />
            </button>
            {pinned !== undefined && (
              <form action={togglePin} className="ml-2">
                <input type="hidden" name="jam_id" value={jam.id} />
                <button className="btn btn-ghost px-3 py-1 text-xs">{pinned ? "Unpin" : "Pin"}<span className="sr-only"> on your profile</span></button>
              </form>
            )}
          </>
        ) : (
          <>
            <span className="text-[0.95rem] text-muted">Line {jam.lines.length + 1} of {jam.line_count} is open</span>
            {showJoin && <Link href={`/jams/${jam.id}`} className="btn btn-primary ml-auto px-4 py-1.5 text-[0.85rem]">Join</Link>}
          </>
        )}
      </footer>}
      <p role="status" className={shareNote ? "absolute bottom-14 right-4 z-10 rounded-full bg-ink px-3 py-1 text-xs text-paper" : "sr-only"}>{shareNote}</p>
    </article>
  );
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="21" height="21" fill={filled ? "var(--tint-1)" : "none"} stroke={filled ? "var(--tint-1)" : "currentColor"} strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true" className={filled ? "heart-on" : ""}>
      <path d="M12 20s-7.5-4.6-9.2-9.3C1.7 7.5 3.8 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.2 0 5.3 3 4.2 6.2C19.5 15.4 12 20 12 20z" />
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
