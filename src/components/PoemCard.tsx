import Link from "next/link";
import { FORMS, LANGUAGES } from "@/lib/forms";
import { authorTints, timeAgo } from "@/lib/queries";
import type { Jam } from "@/lib/types";
import { toggleLike, toggleSave } from "@/app/actions/jams";
import { togglePin } from "@/app/actions/profile";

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

export function PoemCard({
  jam,
  liked = false,
  saved = false,
  pinned,
}: {
  jam: Jam;
  liked?: boolean;
  saved?: boolean;
  /** When set, shows a pin/unpin button (own profile). */
  pinned?: boolean;
}) {
  const likeCount = jam.likes?.[0]?.count ?? 0;
  const form = FORMS[jam.form];
  return (
    <article className="space-y-2" data-testid="poem-card">
      <header className="flex flex-wrap items-center gap-2 px-1">
        <Link href={`/jams/${jam.id}`} className="font-serif text-lg font-semibold hover:underline">
          {jam.title || `Untitled ${form.name.toLowerCase()}`}
        </Link>
        <span className="chip">{form.name}{form.tamilName ? ` · ${form.tamilName}` : ""}</span>
        <span className="chip">{LANGUAGES[jam.language]}</span>
        {jam.finished_at && <span className="ml-auto text-xs text-muted">{timeAgo(jam.finished_at)}</span>}
      </header>
      {jam.prompt && <p className="px-1 text-sm italic text-ink-soft">Prompt: {jam.prompt}</p>}
      <PoemLines jam={jam} />
      {jam.status === "finished" && (
        <footer className="flex items-center gap-1 px-1 text-sm">
          <form action={toggleLike}>
            <input type="hidden" name="jam_id" value={jam.id} />
            <input type="hidden" name="liked" value={liked ? "1" : "0"} />
            <button className={`btn btn-ghost px-3 py-1 ${liked ? "text-marigold-ink" : ""}`} aria-pressed={liked} aria-label={liked ? "Unlike" : "Like"}>
              {liked ? "♥" : "♡"} {likeCount}
            </button>
          </form>
          <form action={toggleSave}>
            <input type="hidden" name="jam_id" value={jam.id} />
            <input type="hidden" name="saved" value={saved ? "1" : "0"} />
            <button className="btn btn-ghost px-3 py-1" aria-pressed={saved}>{saved ? "Saved" : "Save"}</button>
          </form>
          {pinned !== undefined && (
            <form action={togglePin}>
              <input type="hidden" name="jam_id" value={jam.id} />
              <button className="btn btn-ghost px-3 py-1">{pinned ? "Unpin" : "Pin"}</button>
            </form>
          )}
          <Link href={`/jams/${jam.id}`} className="btn btn-ghost ml-auto px-3 py-1">Open</Link>
        </footer>
      )}
    </article>
  );
}
