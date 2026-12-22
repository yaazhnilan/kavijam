import Link from "next/link";
import { requireProfile } from "@/lib/session";
import { JAM_SELECT, withSortedLines } from "@/lib/queries";
import { viewerMarks } from "@/lib/viewer";
import { isLanguage, LANGUAGES } from "@/lib/forms";
import { PoemCard } from "@/components/PoemCard";
import { PeopleList } from "@/components/PeopleList";
import type { Jam, MiniProfile } from "@/lib/types";

export const metadata = { title: "Search" };

export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string; tab?: string; lang?: string }> }) {
  const { supabase, profile } = await requireProfile();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const tab = sp.tab === "poems" ? "poems" : "poets";
  const lang = sp.lang && isLanguage(sp.lang) ? sp.lang : "";
  const tooShort = q.length > 0 && q.length < 2;

  let people: MiniProfile[] = [];
  let jams: Jam[] = [];
  let marks = { liked: new Set<string>(), saved: new Set<string>() };
  if (q.length >= 2) {
    if (tab === "poets") {
      const { data } = await supabase.rpc("search_people", { p_q: q }).select("id, pen_name, display_name, avatar_url, is_bot");
      people = (data ?? []) as MiniProfile[];
    } else {
      const { data } = await supabase.rpc("search_poems", { p_q: q, p_language: lang || null }).select(JAM_SELECT);
      jams = ((data ?? []) as unknown as Jam[]).map(withSortedLines);
      marks = await viewerMarks(supabase, profile.id, jams.map((j) => j.id));
    }
  }
  const href = (t: string) => `/search?${new URLSearchParams({ q, tab: t, ...(lang ? { lang } : {}) })}`;

  return (
    <div className="space-y-5">
      <form action="/search" className="space-y-3" role="search">
        <input type="hidden" name="tab" value={tab} />
        <div className="flex gap-2">
          <input
            name="q"
            type="search"
            defaultValue={q}
            autoFocus={!q}
            className="field"
            placeholder={tab === "poets" ? "Search poets by name" : "Search poems by a word or title"}
            aria-label="Search"
            enterKeyHint="search"
          />
          <button className="btn btn-ink">Search</button>
        </div>
        {tab === "poems" && (
          <select name="lang" defaultValue={lang} className="field" aria-label="Language">
            <option value="">All languages</option>
            {Object.entries(LANGUAGES).map(([id, name]) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </select>
        )}
      </form>

      <nav className="flex flex-wrap gap-2" aria-label="Search in">
        {(["poets", "poems"] as const).map((t) => (
          <Link key={t} href={href(t)} aria-current={tab === t ? "page" : undefined} className={`btn ${tab === t ? "btn-ink" : "btn-ghost"} px-4 py-1.5`}>
            {t === "poets" ? "Poets" : "Poems"}
          </Link>
        ))}
      </nav>

      {tooShort && <p className="text-muted">Type at least 2 letters.</p>}
      {!q && <p className="text-muted">Find poets by pen name or name, or poems by any word in a line or title. Works in every language.</p>}

      {q.length >= 2 && tab === "poets" && <PeopleList people={people} empty={`No poets match “${q}”.`} />}
      {q.length >= 2 && tab === "poems" && (
        jams.length === 0 ? (
          <p className="text-muted">No poems match “{q}”.</p>
        ) : (
          <div className="space-y-6">
            {jams.map((j) => (
              <PoemCard key={j.id} jam={j} liked={marks.liked.has(j.id)} saved={marks.saved.has(j.id)} />
            ))}
          </div>
        )
      )}
    </div>
  );
}
