import Link from "next/link";
import { requireProfile } from "@/lib/session";
import { Wordmark } from "@/components/Logo";
import { Avatar } from "@/components/Avatar";
import { NavLinks } from "@/components/NavLinks";
import { NotificationBadge, UnreadProvider } from "@/components/UnreadProvider";
import { WaitingLines } from "@/components/WaitingLines";
import { viewerTimeZone } from "@/lib/today";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, profile } = await requireProfile();

  // Streaks follow the poet's own midnight, so keep their time zone up to date.
  const tz = await viewerTimeZone();
  if (tz !== "UTC" && tz !== profile.time_zone) {
    await supabase.from("profiles").update({ time_zone: tz }).eq("id", profile.id);
  }

  // The unread notification count is kept on the profile by a trigger, so no counting here.
  const unreadNotifications = profile.unread_notifications;
  const { data: memberships } = await supabase
    .from("conversation_members")
    .select("last_read_at, status, conversations(last_message_at)")
    .eq("user_id", profile.id);

  const unreadChats = (memberships ?? []).filter((m) => {
    const conv = m.conversations as unknown as { last_message_at: string } | null;
    return conv && new Date(conv.last_message_at) > new Date(m.last_read_at);
  }).length;

  return (
    <UnreadProvider meId={profile.id} initial={{ notifications: unreadNotifications ?? 0, chats: unreadChats }}>
      <div className="themed" data-theme={profile.theme} data-font={profile.poem_font}>
      <div className="mx-auto flex min-h-dvh max-w-2xl flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-2 bg-paper/90 px-5 pb-2 pt-3 backdrop-blur">
          <Link href="/feed" aria-label="Kavijam home">
            <Wordmark />
          </Link>
          <nav aria-label="Main" className="ml-auto hidden items-center gap-1 sm:flex">
            <NavLinks variant="top" penName={profile.pen_name} />
          </nav>
          <Link href="/search" className="ml-auto rounded-full p-2 hover:bg-paper-2 sm:ml-0" aria-label="Search">
            <SearchIcon />
          </Link>
          <Link href="/notifications" className="relative rounded-full p-2 hover:bg-paper-2">
            <BellIcon />
            <span className="sr-only">Notifications </span>
            <NotificationBadge />
          </Link>
          <Link href={`/u/${profile.pen_name}`} aria-label="Your profile" className="hidden sm:block">
            <Avatar profile={profile} size={32} />
          </Link>
        </header>

        {profile.suspended_at && (
          <p className="bg-danger/10 px-4 py-2 text-sm text-danger">Your account is suspended. You can read, but not write, follow or message.</p>
        )}

        <main id="content" tabIndex={-1} className="flex-1 px-5 pb-32 pt-2 sm:pb-10">
          <WaitingLines meId={profile.id} />
          {children}
        </main>

        <nav aria-label="Main" className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 sm:hidden">
          <div className="mx-auto flex h-[64px] max-w-md items-center justify-around rounded-full bg-card px-2 shadow-[var(--shadow)] ring-1 ring-rule">
            <NavLinks variant="bottom" penName={profile.pen_name} />
          </div>
        </nav>
      </div>
      </div>
    </UnreadProvider>
  );
}

function BellIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}
