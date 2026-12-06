import Link from "next/link";
import { splitMentions } from "@/lib/queries";

/** Text with each @pen_name linked to that poet's profile. */
export function MentionText({ text }: { text: string }) {
  return (
    <>
      {splitMentions(text).map((p, i) =>
        p.pen ? (
          <Link key={i} href={`/u/${p.pen}`} className="mention" onClick={(e) => e.stopPropagation()}>
            {p.text}
          </Link>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
}
