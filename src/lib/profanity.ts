// A small starter list. Extend it, or swap in a moderation service later.
const BLOCKED = ["fuck", "shit", "bitch", "cunt", "nigger", "faggot", "whore", "slut", "retard"];

const pattern = new RegExp(`\\b(${BLOCKED.join("|")})\\w*`, "i");

export function containsProfanity(text: string): boolean {
  return pattern.test(text);
}
