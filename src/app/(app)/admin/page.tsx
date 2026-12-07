import { notFound } from "next/navigation";
import Link from "next/link";
import { requireProfile } from "@/lib/session";
import { timeAgo } from "@/lib/queries";
import { SubmitButton } from "@/components/SubmitButton";
import { removeContent, setReportStatus, setSuspended } from "@/app/actions/admin";

export const metadata = { title: "Admin" };

type Report = {
  id: string;
  target_type: "user" | "jam" | "line" | "message" | "comment";
  target_id: string;
  reason: string;
  status: string;
  created_at: string;
  reporter: { pen_name: string } | null;
};

export default async function Admin({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { supabase, profile } = await requireProfile();
  if (!profile.is_admin) notFound();
  const status = (await searchParams).status === "closed" ? "closed" : "open";

  let q = supabase.from("reports").select("id, target_type, target_id, reason, status, created_at, reporter:profiles!reports_reporter_id_fkey(pen_name)").order("created_at", { ascending: false }).limit(100);
  q = status === "open" ? q.eq("status", "open") : q.neq("status", "open");
  const { data } = await q;
  const reports = (data ?? []) as unknown as Report[];

  // Look up what each report points at, so moderators can see it in place.
  const ids = (t: Report["target_type"]) => reports.filter((r) => r.target_type === t).map((r) => r.target_id);
  const [users, lines, messages, comments] = await Promise.all([
    ids("user").length ? supabase.from("profiles").select("id, pen_name, suspended_at").in("id", ids("user")) : Promise.resolve({ data: [] }),
    ids("line").length ? supabase.from("lines").select("id, body, jam_id, author_id, author:profiles(id, pen_name, suspended_at)").in("id", ids("line")) : Promise.resolve({ data: [] }),
    ids("message").length ? supabase.from("messages").select("id, body, sender_id, sender:profiles(id, pen_name, suspended_at)").in("id", ids("message")) : Promise.resolve({ data: [] }),
    ids("comment").length ? supabase.from("comments").select("id, body, jam_id, author:profiles(id, pen_name, suspended_at)").in("id", ids("comment")) : Promise.resolve({ data: [] }),
  ]);
  type Target = { label: string; href?: string; userId?: string; suspended?: boolean; removable?: boolean };
  const targets = new Map<string, Target>();
  for (const u of (users.data ?? []) as { id: string; pen_name: string; suspended_at: string | null }[]) {
    targets.set(u.id, { label: `@${u.pen_name}`, href: `/u/${u.pen_name}`, userId: u.id, suspended: !!u.suspended_at });
  }
  for (const l of (lines.data ?? []) as unknown as { id: string; body: string; jam_id: string; author: { id: string; pen_name: string; suspended_at: string | null } | null }[]) {
    targets.set(l.id, { label: `“${l.body}” by @${l.author?.pen_name ?? "?"}`, href: `/jams/${l.jam_id}`, userId: l.author?.id, suspended: !!l.author?.suspended_at, removable: true });
  }
  for (const m of (messages.data ?? []) as unknown as { id: string; body: string; sender: { id: string; pen_name: string; suspended_at: string | null } | null }[]) {
    targets.set(m.id, { label: `“${m.body}” from @${m.sender?.pen_name ?? "?"}`, userId: m.sender?.id, suspended: !!m.sender?.suspended_at, removable: true });
  }

  for (const c of (comments.data ?? []) as unknown as { id: string; body: string; jam_id: string; author: { id: string; pen_name: string; suspended_at: string | null } | null }[]) {
    targets.set(c.id, { label: `Comment “${c.body}” by @${c.author?.pen_name ?? "?"}`, href: `/jams/${c.jam_id}#comments-h`, userId: c.author?.id, suspended: !!c.author?.suspended_at, removable: true });
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Moderation</h1>
      <Link href="/admin/orders" className="text-sm underline">Print and book orders</Link>
      <div className="flex gap-2">
        <Link href="/admin" className={`btn ${status === "open" ? "btn-ink" : "btn-ghost"} px-4 py-1.5`}>Open</Link>
        <Link href="/admin?status=closed" className={`btn ${status === "closed" ? "btn-ink" : "btn-ghost"} px-4 py-1.5`}>Closed</Link>
      </div>
      {reports.length === 0 && <p className="text-muted">No {status} reports.</p>}
      <ul className="space-y-3">
        {reports.map((r) => {
          const t = r.target_type === "jam" ? { label: "A poem", href: `/jams/${r.target_id}` } : targets.get(r.target_id);
          return (
            <li key={r.id} className="card space-y-2 p-4 text-sm">
              <div className="flex items-center gap-2">
                <span className="chip">{r.target_type}</span>
                <span className="text-muted">by @{r.reporter?.pen_name ?? "?"} · {timeAgo(r.created_at)}</span>
                {r.status !== "open" && <span className="chip ml-auto">{r.status}</span>}
              </div>
              <p className="font-medium">{t ? (t.href ? <Link href={t.href} className="underline">{t.label}</Link> : t.label) : "Content no longer exists"}</p>
              <p className="text-ink-soft">Reason: {r.reason}</p>
              <div className="flex flex-wrap gap-2">
                {t && "removable" in t && t.removable && (
                  <form action={removeContent}>
                    <input type="hidden" name="target_type" value={r.target_type} />
                    <input type="hidden" name="target_id" value={r.target_id} />
                    <SubmitButton className="btn btn-danger px-3 py-1 text-xs">Remove {r.target_type}</SubmitButton>
                  </form>
                )}
                {t && "userId" in t && t.userId && (
                  <form action={setSuspended}>
                    <input type="hidden" name="user_id" value={t.userId} />
                    <input type="hidden" name="suspend" value={t.suspended ? "0" : "1"} />
                    <SubmitButton className="btn btn-ghost px-3 py-1 text-xs">{t.suspended ? "Restore account" : "Suspend account"}</SubmitButton>
                  </form>
                )}
                {r.status === "open" && (
                  <>
                    <form action={setReportStatus}>
                      <input type="hidden" name="report_id" value={r.id} />
                      <input type="hidden" name="status" value="resolved" />
                      <SubmitButton className="btn btn-primary px-3 py-1 text-xs">Mark resolved</SubmitButton>
                    </form>
                    <form action={setReportStatus}>
                      <input type="hidden" name="report_id" value={r.id} />
                      <input type="hidden" name="status" value="dismissed" />
                      <SubmitButton className="btn btn-ghost px-3 py-1 text-xs">Dismiss</SubmitButton>
                    </form>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
