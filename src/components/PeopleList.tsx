import Link from "next/link";
import { Avatar } from "./Avatar";
import type { MiniProfile } from "@/lib/types";

export function PeopleList({ people, empty, action }: { people: MiniProfile[]; empty: string; action?: (p: MiniProfile) => React.ReactNode }) {
  if (people.length === 0) return <p className="text-muted">{empty}</p>;
  return (
    <ul className="divide-y divide-rule">
      {people.map((p) => (
        <li key={p.id} className="flex items-center gap-3 py-3">
          <Link href={`/u/${p.pen_name}`} className="flex flex-1 items-center gap-3">
            <Avatar profile={p} size={40} />
            <span>
              <span className="block font-medium">{p.display_name || p.pen_name}</span>
              <span className="block text-sm text-muted">@{p.pen_name}</span>
            </span>
          </Link>
          {action?.(p)}
        </li>
      ))}
    </ul>
  );
}
