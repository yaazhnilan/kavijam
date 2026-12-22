"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { browserClient } from "@/lib/supabase/client";
import { timeAgo } from "@/lib/queries";
import type { Comment } from "@/lib/types";
import { addComment, deleteComment } from "@/app/actions/jams";
import { Avatar } from "./Avatar";
import { MentionText } from "./MentionText";
import { SubmitButton } from "./SubmitButton";
import { ReportForm } from "./ReportForm";

const COMMENT_SELECT = "id, jam_id, author_id, body, created_at, author:profiles(id, pen_name, display_name, avatar_url, is_bot)";

/** Comments under a finished poem. New ones from other readers arrive live. */
export function Comments({
  jamId,
  meId,
  canModerate,
  initial,
}: {
  jamId: string;
  meId: string;
  /** Poets of the poem (and admins) may remove any comment. */
  canModerate: boolean;
  initial: Comment[];
}) {
  const [items, setItems] = useState(initial);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [text, setText] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  // New comments from the server (after posting or a refresh) replace the list.
  const [seenInitial, setSeenInitial] = useState(initial);
  if (initial !== seenInitial) {
    setSeenInitial(initial);
    setItems(initial);
  }

  useEffect(() => {
    const db = browserClient();
    const channel = db
      .channel(`comments:${jamId}`)
      .on("broadcast", { event: "insert" }, async ({ payload }) => {
        const id = (payload as { id: string }).id;
        const { data } = await db.from("comments").select(COMMENT_SELECT).eq("id", id).maybeSingle();
        if (!data) return; // hidden (e.g. blocked)
        setItems((prev) => (prev.some((c) => c.id === id) ? prev : [...prev, data as unknown as Comment]));
        setFresh((f) => new Set(f).add(id));
      })
      .on("broadcast", { event: "delete" }, ({ payload }) => {
        const id = (payload as { id?: string }).id;
        if (id) setItems((prev) => prev.filter((c) => c.id !== id));
      })
      .subscribe();
    return () => {
      db.removeChannel(channel);
    };
  }, [jamId]);

  return (
    <section className="space-y-3" aria-labelledby="comments-h">
      <h2 id="comments-h" className="text-sm font-semibold text-ink-soft">
        Comments {items.length > 0 && <span className="text-muted">({items.length})</span>}
      </h2>

      {items.length === 0 && <p className="text-sm text-muted">No comments yet. Tell the poets what this poem did to you.</p>}

      <ul className="space-y-3" aria-live="polite">
        {items.map((c) => (
          <li key={c.id} className={`flex gap-3 ${fresh.has(c.id) ? "poem-enter" : ""}`}>
            {c.author ? (
              <Link href={`/u/${c.author.pen_name}`} className="shrink-0" tabIndex={-1} aria-hidden="true"><Avatar profile={c.author} size={32} /></Link>
            ) : (
              <Avatar profile={null} size={32} />
            )}
            <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm bg-paper-2 px-3 py-2">
              <div className="flex flex-wrap items-baseline gap-x-2 text-xs">
                {c.author ? <Link href={`/u/${c.author.pen_name}`} className="font-semibold hover:underline">{c.author.pen_name}</Link> : <span className="text-muted">former poet</span>}
                <span className="text-muted" suppressHydrationWarning>{timeAgo(c.created_at)}</span>
                <span className="ml-auto flex items-center gap-3">
                  {(c.author_id === meId || canModerate) && (
                    <form action={deleteComment}>
                      <input type="hidden" name="comment_id" value={c.id} />
                      <button className="text-muted hover:text-danger">Delete<span className="sr-only"> comment</span></button>
                    </form>
                  )}
                  {c.author_id !== meId && <ReportForm targetType="comment" targetId={c.id} label="Report" />}
                </span>
              </div>
              <p dir="auto" className="mt-0.5 whitespace-pre-wrap break-words text-[0.95rem]"><MentionText text={c.body} /></p>
            </div>
          </li>
        ))}
      </ul>

      <form ref={formRef} action={addComment} onSubmit={() => setTimeout(() => setText(""), 0)} className="flex items-end gap-2">
        <input type="hidden" name="jam_id" value={jamId} />
        <textarea
          name="body"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              if (text.trim()) formRef.current?.requestSubmit();
            }
          }}
          required
          maxLength={500}
          rows={1}
          dir="auto"
          className="field min-h-[2.75rem] resize-none"
          placeholder="Add a comment…"
          aria-label="Add a comment"
        />
        <SubmitButton className="btn btn-primary" pendingText="…">Post</SubmitButton>
      </form>
    </section>
  );
}
