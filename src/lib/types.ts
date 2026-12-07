import type { LanguageId } from "./forms";
export type Profile = {
  id: string;
  pen_name: string;
  display_name: string | null;
  avatar_url: string | null;
  cover_url: string | null;
  bio: string | null;
  languages: string[];
  favourite_forms: string[];
  city: string | null;
  link_url: string | null;
  pinned_jam_ids: string[];
  is_private: boolean;
  dm_policy: "everyone" | "following" | "nobody";
  is_admin: boolean;
  is_bot: boolean;
  onboarded_at: string | null;
  pledged_at: string | null;
  suspended_at: string | null;
  created_at: string;
  /** Kept by a database trigger. */
  unread_notifications: number;
  /** Kept by the database's rewards job. */
  karma: number;
  streak_days: number;
  best_streak: number;
  last_write_day: string | null;
  time_zone: string;
  /** Kept by the payments webhook. */
  plus_until: string | null;
  theme: "classic" | "dusk" | "forest" | "rose";
  poem_font: "classic" | "book" | "plain";
  allow_prints: boolean;
};

export type MiniProfile = Pick<Profile, "id" | "pen_name" | "display_name" | "avatar_url"> & { is_bot?: boolean };

export type Line = {
  id: string;
  position: number;
  body: string;
  author_id: string | null;
  author: MiniProfile | null;
};

export type Jam = {
  id: string;
  created_by: string | null;
  form: FormId;
  language: LanguageId;
  title: string | null;
  prompt: string | null;
  line_count: number;
  status: "open" | "finished";
  invite_code: string;
  created_at: string;
  finished_at: string | null;
  /** A picture behind the poem, in the jam-photos storage bucket. */
  photo_path: string | null;
  /** This week's challenge the poem was entered in. */
  challenge_id: string | null;
  /** Set for a circle's private jam. */
  circle_id: string | null;
  /** The leading mood readers gave it, and every mood's count. */
  mood: string | null;
  mood_counts: Record<string, number>;
  lines: Line[];
  /** Kept by database triggers. */
  like_count: number;
  comment_count: number;
};

export type FormId = "quick" | "haiku" | "tanka" | "kural" | "doha" | "sher" | "ghazal" | "shloka" | "free";

export type Comment = {
  id: string;
  jam_id: string;
  author_id: string;
  body: string;
  created_at: string;
  author: MiniProfile | null;
};

export type Challenge = {
  id: string;
  week_start: string;
  title: string;
  prompt: string;
  winner_jam_id: string | null;
};

export type Circle = {
  id: string;
  name: string;
  about: string | null;
  owner_id: string | null;
  invite_code: string;
  member_count: number;
  last_message_at: string | null;
  created_at: string;
};
