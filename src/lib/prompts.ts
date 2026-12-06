/**
 * Daily prompts. Everyone sees the same prompt for their own calendar day,
 * so it changes at each writer's local midnight. Prompts are short and work
 * in any language and place.
 */
export const PROMPTS = [
  "The first rain of the season",
  "A sound from your childhood home",
  "Your grandmother's hands",
  "The last train of the night",
  "Something the river remembers",
  "A kitchen at dawn",
  "The smell of flowers after dark",
  "A letter you never sent",
  "The colour of a celebration",
  "What the moon saw last night",
  "A street you walked every day",
  "Tea that has gone cold",
  "A power cut on a hot night",
  "The name of a friend you lost touch with",
  "Storm clouds over the city",
  "A lullaby half remembered",
  "Your mother tongue",
  "A rooftop at midnight",
  "A bird on the wire",
  "Waiting at a bus stop",
  "The first day of school",
  "A bell in the distance",
  "Salt and sea wind",
  "An old photograph",
  "Hands that taught you something",
  "An old tree in your neighbourhood",
  "The silence after an argument",
  "The first fruit of summer",
  "A song on the radio",
  "Leaving home",
  "Coming home",
  "The market at closing time",
  "A kite caught in a tree",
  "Footprints on wet sand",
  "A light left on for someone",
  "A game in the street",
  "The sound of someone cooking",
  "A city you have never seen",
  "Dust in afternoon light",
  "The last line of a story",
  "Something you were afraid of as a child",
  "Fields after the harvest",
  "A window seat",
  "Fog in the hills",
  "The scent of old books",
  "What your father never said",
  "A wedding, from the back row",
  "Birds before the rain",
  "Midnight in a hospital corridor",
  "A promise",
  "A borrowed umbrella",
  "Stars from a quiet place",
  "The first time you saw the sea",
  "A quiet morning ritual",
  "A door left open",
  "Snow on a city street",
  "Your favourite word",
  "A bicycle ride downhill",
  "Winter sun on a balcony",
  "The person you were ten years ago",
] as const;

/** The calendar date (YYYY-MM-DD) in a time zone; UTC when the zone is unknown. */
export function localDate(now = new Date(), timeZone = "UTC") {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

/** Days since 1 Jan 2025 in the given time zone. */
function dayNumber(now: Date, timeZone: string) {
  return Math.floor((Date.parse(localDate(now, timeZone)) - Date.UTC(2025, 0, 1)) / 86_400_000);
}

export function promptForDay(now = new Date(), timeZone = "UTC") {
  const n = dayNumber(now, timeZone);
  return PROMPTS[((n % PROMPTS.length) + PROMPTS.length) % PROMPTS.length];
}
