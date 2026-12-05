import type { FormId } from "./types";

export type FormDef = {
  id: FormId;
  name: string;
  tamilName?: string;
  description: string;
  lines: number | null;
  /** Target syllables per line (English) or seers per line (Tamil kural). */
  pattern?: number[];
  unit: "syllables" | "seers" | null;
};

export const FORMS: Record<FormId, FormDef> = {
  haiku: {
    id: "haiku",
    name: "Haiku",
    description: "Three lines of 5, 7 and 5 syllables.",
    lines: 3,
    pattern: [5, 7, 5],
    unit: "syllables",
  },
  tanka: {
    id: "tanka",
    name: "Tanka",
    description: "Five lines of 5, 7, 5, 7 and 7 syllables.",
    lines: 5,
    pattern: [5, 7, 5, 7, 7],
    unit: "syllables",
  },
  kural: {
    id: "kural",
    name: "Kural",
    tamilName: "குறள்",
    description: "Two lines: four seers (words) then three, in the style of the Thirukkural.",
    lines: 2,
    pattern: [4, 3],
    unit: "seers",
  },
  free: {
    id: "free",
    name: "Free verse",
    description: "Any number of lines from 2 to 12, no fixed meter.",
    lines: null,
    unit: null,
  },
};

/**
 * Languages a jam can be written in: English first, then the 22 languages of
 * India's Eighth Schedule (roughly by number of speakers), then "mixed".
 * Keep in sync with the check constraint in supabase/migrations.
 */
export const LANGUAGES = {
  en: "English",
  hi: "Hindi · हिन्दी",
  bn: "Bengali · বাংলা",
  mr: "Marathi · मराठी",
  te: "Telugu · తెలుగు",
  ta: "Tamil · தமிழ்",
  gu: "Gujarati · ગુજરાતી",
  ur: "Urdu · اردو",
  kn: "Kannada · ಕನ್ನಡ",
  or: "Odia · ଓଡ଼ିଆ",
  ml: "Malayalam · മലയാളം",
  pa: "Punjabi · ਪੰਜਾਬੀ",
  as: "Assamese · অসমীয়া",
  mai: "Maithili · मैथिली",
  sat: "Santali · ᱥᱟᱱᱛᱟᱲᱤ",
  ks: "Kashmiri · کٲشُر",
  ne: "Nepali · नेपाली",
  sd: "Sindhi · سنڌي",
  kok: "Konkani · कोंकणी",
  doi: "Dogri · डोगरी",
  mni: "Manipuri · ꯃꯤꯇꯩꯂꯣꯟ",
  brx: "Bodo · बड़ो",
  sa: "Sanskrit · संस्कृतम्",
  mixed: "Mixed languages",
} as const;

export type LanguageId = keyof typeof LANGUAGES;
export const LANGUAGE_IDS = Object.keys(LANGUAGES) as LanguageId[];
export const isLanguage = (id: string): id is LanguageId => id in LANGUAGES;

/** Rough English syllable count for one word. */
export function countWordSyllables(word: string): number {
  let w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  if (w.length <= 3) return 1;
  w = w.replace(/(?:[^laeiouy]es|[^laeiouy]ed|[^laeiouy]e)$/, "");
  w = w.replace(/^y/, "");
  const groups = w.match(/[aeiouy]+/g)?.length ?? 1;
  // Vowel pairs that usually split into two syllables (po-e-try, ri-ot, ra-di-o).
  const splits = w.match(/(?:ia|iu|eo|oe|ua|uo|io(?!n))/g)?.length ?? 0;
  return Math.max(1, groups + splits);
}

const LATIN = /[a-z]/i;
// Brahmic scripts used for Indian languages (Devanagari … Malayalam, Ol Chiki, Meetei Mayek).
const BRAHMIC = /[\u0900-\u0D7F\u1C50-\u1C7F\uABC0-\uABFF]/;
// Vowel-killer signs (virama / halant / pulli): the letter before one has no vowel of its own.
const VIRAMA = /[\u094D\u09CD\u0A4D\u0ACD\u0B4D\u0BCD\u0C4D\u0CCD\u0D4D\uABED]/;
// Malayalam chillu letters are consonants that close a syllable.
const CHILLU = /[\u0D54-\u0D56\u0D7A-\u0D7F]/;

/**
 * Rough syllable count for one word in an Indian script: one per akshara,
 * i.e. each consonant or independent vowel that isn't silenced by a virama.
 */
export function countAksharas(word: string): number {
  const chars = [...word];
  let n = 0;
  chars.forEach((c, i) => {
    if (/\p{Lo}/u.test(c) && !CHILLU.test(c) && !VIRAMA.test(chars[i + 1] ?? "")) n++;
  });
  return Math.max(1, n);
}

/**
 * Seers (kural) are counted as words. Syllables are counted per word:
 * English by vowel groups, Indian scripts by aksharas, and anything else
 * (for example Urdu, Kashmiri or Sindhi, whose short vowels aren't written)
 * as one per word. All of these are estimates.
 */
export function countUnits(text: string, unit: FormDef["unit"]): number {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (unit === "seers") return words.length;
  return words.reduce((sum, w) => {
    if (BRAHMIC.test(w)) return sum + countAksharas(w);
    if (LATIN.test(w)) return sum + countWordSyllables(w);
    return sum + (/\p{L}/u.test(w) ? 1 : 0);
  }, 0);
}

export function targetFor(form: FormId, position: number): number | undefined {
  return FORMS[form].pattern?.[position - 1];
}
