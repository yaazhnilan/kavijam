import Link from "next/link";
import type { Jam } from "@/lib/types";
import { FORMS, poemLang } from "@/lib/forms";
import { photoUrl } from "@/lib/queries";

/** A sideways row of poems the team has picked. */
export function EditorsPicks({ jams }: { jams: Jam[] }) {
  if (jams.length === 0) return null;
  return (
    <section aria-labelledby="picks-h" className="space-y-2">
      <h2 id="picks-h" className="text-sm font-semibold text-ink-soft">Editors&apos; picks</h2>
      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1">
        {jams.map((jam) => {
          const photo = photoUrl(jam.photo_path);
          return (
            <li key={jam.id} className="snap-start">
              <Link href={`/jams/${jam.id}`} className={`sheet relative flex h-40 w-56 max-w-[80vw] flex-col justify-between overflow-hidden p-4 ${photo ? "poem-photo" : ""}`}>
                {photo && (
                  <div className="photo-bg" aria-hidden="true">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photo} alt="" loading="lazy" />
                  </div>
                )}
                <p dir="auto" lang={poemLang(jam.language)} className="line-clamp-4 font-serif text-[1.1rem] leading-[1.2]">
                  {jam.lines.map((l) => l.body).join(" / ")}
                </p>
                <p lang={jam.title ? poemLang(jam.language) : undefined} className="truncate text-xs text-muted">
                  {jam.title || `Untitled ${FORMS[jam.form].name.toLowerCase()}`}
                </p>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
