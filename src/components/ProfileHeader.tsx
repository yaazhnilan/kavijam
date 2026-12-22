import Link from "next/link";
import { Avatar } from "./Avatar";
import { SubmitButton } from "./SubmitButton";
import { ReportForm } from "./ReportForm";
import { block, follow, unblock, unfollow } from "@/app/actions/social";
import { startConversation } from "@/app/actions/messages";
import { FORMS, languageName } from "@/lib/forms";
import type { loadProfileContext } from "@/lib/profile";
import type { FormId } from "@/lib/types";
import { BADGES, currentStreak, type BadgeId } from "@/lib/rewards";
import { MoodBars } from "./MoodBars";

type Ctx = Awaited<ReturnType<typeof loadProfileContext>>;

export function ProfileHeader({ ctx }: { ctx: Ctx }) {
  const { target: p, isMe, stats, followStatus, followsMe, iBlocked, canView, badges, moods } = ctx;
  const streak = currentStreak(p);
  const friends = followStatus === "accepted" && followsMe;
  const canMessage = !isMe && !iBlocked && !p.is_bot && p.dm_policy !== "nobody" && (p.dm_policy === "everyone" || followsMe);

  return (
    <section className="space-y-4">
      <div className="relative">
        <div
          className="h-32 rounded-2xl bg-paper-2 bg-cover bg-center sm:h-40"
          style={p.cover_url ? { backgroundImage: `url(${p.cover_url})` } : { backgroundImage: "linear-gradient(120deg, var(--paper-2), var(--marigold) 160%)" }}
          role="img"
          aria-label="Cover image"
        />
        <div className="absolute -bottom-10 left-4 rounded-full border-4 border-paper">
          <Avatar profile={p} size={84} />
        </div>
      </div>

      <div className="flex min-h-10 justify-end gap-2">
        {isMe ? (
          <>
            <Link href="/settings" className="btn btn-ghost">Edit profile</Link>
          </>
        ) : iBlocked ? (
          <form action={unblock}>
            <input type="hidden" name="user_id" value={p.id} />
            <SubmitButton className="btn btn-ghost">Unblock</SubmitButton>
          </form>
        ) : (
          <>
            {canMessage && (
              <form action={startConversation}>
                <input type="hidden" name="user_id" value={p.id} />
                <SubmitButton className="btn btn-ghost" pendingText="…">Message</SubmitButton>
              </form>
            )}
            {followStatus ? (
              <form action={unfollow}>
                <input type="hidden" name="user_id" value={p.id} />
                <SubmitButton className="btn btn-ghost">{followStatus === "pending" ? "Requested" : friends ? "Friends" : "Following"}<span className="sr-only">{followStatus === "pending" ? ", cancel request" : ", unfollow"}</span></SubmitButton>
              </form>
            ) : (
              <form action={follow}>
                <input type="hidden" name="user_id" value={p.id} />
                <SubmitButton className="btn btn-primary">
                  {followsMe ? "Follow back" : p.is_private ? "Request to follow" : "Follow"}
                </SubmitButton>
              </form>
            )}
          </>
        )}
      </div>

      <div className="space-y-2">
        <div>
          <h1 className="text-2xl font-semibold">{p.display_name || p.pen_name}</h1>
          <p className="text-sm text-muted">
            @{p.pen_name}
            {p.is_bot && " · bot account"}
            {p.is_private && " · private account"}
            {followsMe && !isMe && " · follows you"}
          </p>
        </div>
        {p.bio && <p className="whitespace-pre-line">{p.bio}</p>}
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-soft">
          {p.city && <span>{p.city}</span>}
          {p.link_url && (
            <a href={p.link_url} rel="nofollow noopener noreferrer" target="_blank" className="underline">
              {p.link_url.replace(/^https?:\/\//, "").replace(/\/$/, "")}
            </a>
          )}
          <span>Joined {new Date(p.created_at).toLocaleDateString("en", { month: "short", year: "numeric" })}</span>
        </div>
        {(p.languages.length > 0 || p.favourite_forms.length > 0) && (
          <div className="flex flex-wrap gap-1.5">
            {p.languages.map((l) => (
              <span key={l} className="chip">{languageName(l)}</span>
            ))}
            {p.favourite_forms.map((f) => (
              <span key={f} className="chip">♥ {FORMS[f as FormId]?.name ?? f}</span>
            ))}
          </div>
        )}
      </div>

      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,4.6rem),1fr))] gap-2 text-center">
        {[
          ["Poems", stats.poems, null],
          ["Jams", stats.jams, null],
          ["Followers", stats.followers, canView ? `/u/${p.pen_name}/followers` : null],
          ["Following", stats.following, canView ? `/u/${p.pen_name}/following` : null],
        ].map(([label, n, href]) => {
          const inner = (
            <>
              <span className="text-xs text-muted">{label as string} </span>
              <span className="text-xl font-semibold">{n as number}</span>
            </>
          );
          return (
            <li key={label as string}>
              {href ? (
                <Link href={href as string} className="card flex flex-col py-2 hover:bg-paper-2">{inner}</Link>
              ) : (
                <div className="card flex flex-col py-2">{inner}</div>
              )}
            </li>
          );
        })}
      </ul>

      {!p.is_bot && (
        <div className="sheet space-y-3 p-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
            <span><strong className="text-lg tabular-nums">{(p.karma ?? 0).toLocaleString("en")}</strong> <span className="text-muted">karma</span></span>
            <span><strong className="text-lg tabular-nums">{streak}</strong> <span className="text-muted">{streak === 1 ? "day" : "days"} writing in a row</span></span>
            {(p.best_streak ?? 0) > streak && <span className="text-muted">best {p.best_streak}</span>}
            {isMe && <Link href="/rewards" className="ml-auto text-sm font-medium underline">How karma works</Link>}
          </div>
          {badges.length > 0 && (
            <ul className="flex flex-wrap gap-1.5" aria-label="Badges">
              {badges.map((b) => (
                <li key={b} className="chip" title={BADGES[b as BadgeId]?.about}>★ {BADGES[b as BadgeId]?.name ?? b}</li>
              ))}
            </ul>
          )}
          {canView && <MoodBars counts={moods} label="How readers feel their poems" />}
        </div>
      )}

      {!isMe && !iBlocked && (
        <div className="flex justify-end gap-4">
          <ReportForm targetType="user" targetId={p.id} label="Report" />
          <details name="menu" className="relative text-sm">
            <summary className="cursor-pointer list-none text-muted hover:text-danger">Block</summary>
            <form action={block} className="card fixed inset-x-4 bottom-[96px] z-40 mx-auto max-w-sm space-y-2 p-3 shadow-lg">
              <input type="hidden" name="user_id" value={p.id} />
              <p>Block @{p.pen_name}? They won&apos;t be able to follow you, message you or join your jams.</p>
              <SubmitButton className="btn btn-danger w-full">Block</SubmitButton>
            </form>
          </details>
        </div>
      )}
    </section>
  );
}
