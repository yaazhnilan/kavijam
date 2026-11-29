import type { MiniProfile } from "@/lib/types";

export function Avatar({ profile, size = 36 }: { profile: Pick<MiniProfile, "pen_name" | "avatar_url" | "display_name"> | null; size?: number }) {
  const name = profile?.display_name || profile?.pen_name || "?";
  if (profile?.avatar_url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={profile.avatar_url} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-paper-2 font-serif font-semibold text-ink-soft"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
