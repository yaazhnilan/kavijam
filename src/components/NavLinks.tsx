"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useUnread } from "./UnreadProvider";

const icons: Record<string, React.ReactNode> = {
  feed: <path d="M4 6h16M4 12h12M4 18h8" />,
  jams: <path d="M20 4C12 5 7 10 6 18l-2 2M6 18c5-1 9-5 10-10" />,
  new: <path d="M12 5v14M5 12h14" />,
  messages: <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />,
  profile: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
};

export function NavLinks({ variant, penName }: { variant: "top" | "bottom"; penName: string }) {
  const path = usePathname();
  const { chats: unreadChats } = useUnread();
  const items = [
    { key: "feed", href: "/feed", label: "Feed" },
    { key: "jams", href: "/jams", label: "Jams" },
    { key: "new", href: "/jams/new", label: "New jam" },
    { key: "messages", href: "/messages", label: "Messages", badge: unreadChats },
    { key: "profile", href: `/u/${penName}`, label: "Profile" },
  ];
  const isActive = (href: string) =>
    href === "/jams" ? path === "/jams" || (path.startsWith("/jams/") && path !== "/jams/new") : path === href || path.startsWith(href + "/");

  return (
    <>
      {items
        .filter((i) => variant === "bottom" || i.key !== "profile")
        .map((i) => {
          const active = isActive(i.href);
          if (variant === "top") {
            return (
              <Link
                key={i.key}
                href={i.href}
                aria-current={active ? "page" : undefined}
                className={`relative rounded-full px-3 py-1.5 text-sm font-medium ${active ? "bg-paper-2 text-ink" : "text-ink-soft hover:text-ink"} ${i.key === "new" ? "btn-primary" : ""}`}
              >
                {i.label}
                {!!i.badge && <span className="ml-1 rounded-full bg-marigold px-1.5 text-[0.7rem] font-bold text-on-marigold">{i.badge}<span className="sr-only"> unread</span></span>}
              </Link>
            );
          }
          if (i.key === "new") {
            return (
              <Link key={i.key} href={i.href} aria-label={i.label} className="flex h-[46px] w-[60px] shrink-0 items-center justify-center rounded-2xl bg-marigold text-on-marigold active:scale-95">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">{icons.new}</svg>
              </Link>
            );
          }
          return (
            <Link key={i.key} href={i.href} aria-label={i.badge ? `${i.label}, ${i.badge} unread` : i.label} className={`relative flex h-[52px] w-[58px] flex-col items-center justify-center ${active ? "text-ink" : "text-muted"}`} aria-current={active ? "page" : undefined}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {icons[i.key]}
              </svg>
              <span className={`mt-0.5 text-[0.8rem] leading-none ${active ? "font-bold" : ""}`} aria-hidden="true">{i.label}</span>
              {!!i.badge && <span className="absolute right-0.5 top-0.5 min-w-4 rounded-full bg-marigold px-1 text-center text-[0.65rem] font-bold text-on-marigold">{i.badge}</span>}
            </Link>
          );
        })}
    </>
  );
}
