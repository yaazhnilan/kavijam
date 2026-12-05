/**
 * Daily prompts. Everyone sees the same prompt on the same day (India time),
 * cycling through the list. Prompts are short and work in any language.
 */
export const PROMPTS = [
  "The first rain of the season",
  "A sound from your childhood home",
  "Your grandmother's hands",
  "The last train of the night",
  "Something the river remembers",
  "A kitchen at dawn",
  "The smell of jasmine after dark",
  "A letter you never sent",
  "The colour of a festival",
  "What the moon saw last night",
  "A street you walked every day",
  "Tea that has gone cold",
  "A power cut in summer",
  "The name of a friend you lost touch with",
  "Monsoon clouds over the city",
  "A lullaby half remembered",
  "Your mother tongue",
  "The terrace at midnight",
  "A crow on the electric wire",
  "Waiting at a bus stop",
  "The first day of school",
  "A temple bell in the distance",
  "Salt and sea wind",
  "An old photograph",
  "Hands covered in mehndi",
  "A banyan tree",
  "The silence after an argument",
  "Mangoes in May",
  "A song on the radio",
  "Leaving home",
  "Coming home",
  "The market at closing time",
  "A kite caught in a tree",
  "Footprints on wet sand",
  "Lamps on the doorstep",
  "A cricket match in the lane",
  "The sound of a pressure cooker",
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
  "Peacocks before the rain",
  "Midnight in a hospital corridor",
  "A promise",
  "A borrowed umbrella",
  "Stars from a village rooftop",
  "The ocean you met for the first time",
  "Early morning prayer",
  "A door left open",
  "Rangoli at the threshold",
  "Your favourite word",
  "A bicycle ride downhill",
  "Winter sun on the balcony",
  "The person you were ten years ago",
] as const;

/** Days since 1 Jan 2025 in India time, so the prompt changes at midnight IST. */
function dayNumber(now = new Date()) {
  const ist = new Date(now.getTime() + 5.5 * 3600_000);
  const start = Date.UTC(2025, 0, 1);
  return Math.floor((Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) - start) / 86_400_000);
}

export function promptForDay(now = new Date()) {
  const n = dayNumber(now);
  return PROMPTS[((n % PROMPTS.length) + PROMPTS.length) % PROMPTS.length];
}
