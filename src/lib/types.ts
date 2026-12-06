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
