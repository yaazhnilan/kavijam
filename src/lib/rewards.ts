/** Badges a poet can earn. Ids match the database. */
export const BADGES = {
  first_line: { name: "First line", about: "Wrote a first line" },
  first_poem: { name: "First poem", about: "Finished a first poem" },
  ten_poems: { name: "Ten poems", about: "Wrote in 10 finished poems" },
  fifty_poems: { name: "Fifty poems", about: "Wrote in 50 finished poems" },
  streak_7: { name: "Week of words", about: "Wrote 7 days in a row" },
  streak_30: { name: "Month of words", about: "Wrote 30 days in a row" },
  karma_100: { name: "Kind soul", about: "Reached 100 karma" },
  karma_1000: { name: "Pillar", about: "Reached 1,000 karma" },
  many_tongues: { name: "Many tongues", about: "Finished poems in 3 languages" },
  challenger: { name: "Took the challenge", about: "Finished a weekly challenge poem" },
  challenge_winner: { name: "Challenge winner", about: "Wrote the most loved poem of a weekly challenge" },
  picked: { name: "Editors' pick", about: "Wrote in a poem the editors picked" },
} as const;
export type BadgeId = keyof typeof BADGES;
export const badgeName = (id: string) => BADGES[id as BadgeId]?.name ?? id;

/** How karma is earned, shown on the profile. */
export const KARMA_RULES = [
  ["Write a line", 1],
  ["Finish a poem", 5],
  ["Love someone else's poem", 1],
  ["Someone loves your poem", 1],
  ["Comment on someone else's poem", 2],
  ["Your poem is an editors' pick", 10],
  ["Win a weekly challenge", 25],
] as const;

/** Moods readers can give a finished poem. Ids match the database. */
export const MOODS = {
  joy: { name: "Joy", tint: 4 },
  calm: { name: "Calm", tint: 2 },
  love: { name: "Love", tint: 6 },
  longing: { name: "Longing", tint: 3 },
  sorrow: { name: "Sorrow", tint: 1 },
  wonder: { name: "Wonder", tint: 5 },
} as const;
export type MoodId = keyof typeof MOODS;
export const MOOD_IDS = Object.keys(MOODS) as MoodId[];
export const isMood = (m: string): m is MoodId => m in MOODS;

/** The date (YYYY-MM-DD) in a time zone, falling back to UTC. */
export function localDay(tz: string, now = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

/** A streak still counts if the poet wrote today or yesterday (their time). */
export function currentStreak(p: { streak_days: number; last_write_day: string | null; time_zone: string }, now = new Date()): number {
  if (!p.last_write_day) return 0;
  const today = localDay(p.time_zone, now);
  const yesterday = localDay(p.time_zone, new Date(now.getTime() - 86_400_000));
  return p.last_write_day === today || p.last_write_day === yesterday ? p.streak_days : 0;
}
