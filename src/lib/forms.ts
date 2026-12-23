import type { FormId } from "./types";
import { PROMPTS } from "./prompts";

export type FormDef = {
  id: FormId;
  name: string;
  description: string;
  /** Fixed number of lines, or null when the starter chooses. */
  lines: number | null;
  /** Target units per line. */
  pattern?: number[];
  unit: "syllables" | "seers" | "matras" | null;
  /** Most words allowed in one line. */
  wordLimit?: number;
  /** Written in two-line couplets (shown with a gap after each pair). */
  couplets?: boolean;
  /** For forms where the starter picks the length: allowed line counts. */
  lineChoices?: number[];
  /** Listed under "More forms" instead of with the main choices. */
  more?: boolean;
};

/** Most words in one line of a quick jam. Keep in sync with supabase/migrations. */
export const QUICK_WORD_LIMIT = 17;

export const FORMS: Record<FormId, FormDef> = {
  quick: {
    id: "quick",
    name: "Quick jam",
    description: `Three writers, one line each, up to ${QUICK_WORD_LIMIT} words a line.`,
    lines: 3,
    unit: null,
    wordLimit: QUICK_WORD_LIMIT,
  },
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
  ghazal: {
    id: "ghazal",
    name: "Ghazal",
    description: "Three to six couplets sharing a refrain. Each couplet stands on its own.",
    lines: null,
    lineChoices: [6, 8, 10, 12],
    unit: null,
    couplets: true,
  },
  free: {
    id: "free",
    name: "Free verse",
    description: "Any number of lines from 2 to 12, no fixed meter.",
    lines: null,
    unit: null,
  },
  kural: {
    id: "kural",
    name: "Kural",
    description: "A couplet of seven words: four, then three.",
    lines: 2,
    pattern: [4, 3],
    unit: "seers",
    couplets: true,
    more: true,
  },
  doha: {
    id: "doha",
    name: "Doha",
    description: "A rhyming couplet, each line split 13 + 11 beats.",
    lines: 2,
    pattern: [24, 24],
    unit: "matras",
    couplets: true,
    more: true,
  },
  sher: {
    id: "sher",
    name: "Sher",
    description: "A single couplet: two lines that make one complete thought.",
    lines: 2,
    unit: null,
    couplets: true,
    more: true,
  },
  shloka: {
    id: "shloka",
    name: "Shloka",
    description: "Four quarters of 8 syllables each.",
    lines: 4,
    pattern: [8, 8, 8, 8],
    unit: "syllables",
    more: true,
  },
};

export const MAIN_FORMS = Object.values(FORMS).filter((f) => !f.more);
export const MORE_FORMS = Object.values(FORMS).filter((f) => f.more);

/**
 * Languages a new jam can be written in: the launch list, then "mixed".
 * More are added by demand. Keep in sync with the check constraint in
 * supabase/migrations.
 */
export const LANGUAGES = {
  en: "English",
  es: "Spanish · Español",
  fr: "French · Français",
  pt: "Portuguese · Português",
  de: "German · Deutsch",
  ar: "Arabic · العربية",
  hi: "Hindi · हिन्दी",
  zh: "Chinese · 中文",
  ja: "Japanese · 日本語",
  id: "Indonesian · Bahasa Indonesia",
  mixed: "Mixed languages",
} as const;

/** Languages of older poems. They still display, but new jams use LANGUAGES. */
const EARLIER_LANGUAGES = {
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
} as const;

export const ALL_LANGUAGES = { ...LANGUAGES, ...EARLIER_LANGUAGES };

export type LanguageId = keyof typeof ALL_LANGUAGES;
export type LaunchLanguageId = keyof typeof LANGUAGES;
export const LANGUAGE_IDS = Object.keys(LANGUAGES) as LaunchLanguageId[];
/** Any language a poem may carry, including older ones. */
export const isLanguage = (id: string): id is LanguageId => id in ALL_LANGUAGES;
/** A language a new jam or profile can choose. */
export const isLaunchLanguage = (id: string): id is LaunchLanguageId => id in LANGUAGES;
export const languageName = (id: string) => ALL_LANGUAGES[id as LanguageId] ?? id;

/**
 * The `lang` for a poem's own words, so screen readers use the right voice.
 * Empty means "not known": it stops the page's English from applying to a mixed poem.
 */
export const poemLang = (language: string) => (language === "mixed" || !isLanguage(language) ? "" : language);

/** The prompt's language: the app's own prompts are English, a poet's prompt is in the poem's language. */
export const promptLang = (jam: { language: string; prompt: string | null; challenge_id: string | null }) =>
  jam.challenge_id || (PROMPTS as readonly string[]).includes(jam.prompt ?? "") ? "en" : poemLang(jam.language);

/** Words in one line. Text without spaces between words (Chinese, Japanese) counts as one. */
export const countWords = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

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
// Brahmic scripts (Devanagari … Malayalam, Ol Chiki, Meetei Mayek) (Devanagari … Malayalam, Ol Chiki, Meetei Mayek).
const BRAHMIC = /[\u0900-\u0D7F\u1C50-\u1C7F\uABC0-\uABFF]/;
// Vowel-killer signs (virama / halant / pulli): the letter before one has no vowel of its own.
const VIRAMA = /[\u094D\u09CD\u0A4D\u0ACD\u0B4D\u0BCD\u0C4D\u0CCD\u0D4D\uABED]/;
// Malayalam chillu letters are consonants that close a syllable.
const CHILLU = /[\u0D54-\u0D56\u0D7A-\u0D7F]/;

/**
 * Rough syllable count for one word in a Brahmic script: one per akshara,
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

const DEV_CONSONANT = /[\u0915-\u0939\u0958-\u095F]/;
const DEV_SHORT_VOWEL = /[\u0905\u0907\u0909\u090B\u090C]/;
const DEV_LONG_VOWEL = /[\u0906\u0908\u090A\u090D-\u0914]/;
const DEV_SHORT_SIGN = /[\u093F\u0941\u0943\u0962]/;
const DEV_LONG_SIGN = /[\u093E\u0940\u0942\u0944\u0945-\u094C]/;

/**
 * Matras (morae) in one Devanagari word, for the doha: a short syllable
 * (laghu) is 1, a long one (guru) is 2. A syllable is long if its vowel is
 * long, if it carries anusvara or visarga, or if a consonant cluster follows.
 */
export function countMatras(word: string): number {
  const chars = [...word];
  const syl: number[] = [];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (DEV_CONSONANT.test(c)) {
      let j = i + 1;
      if (chars[j] === "\u093C") j++; // nukta
      if (chars[j] === "\u094D") {
        // Half consonant: closes the previous syllable, making it long.
        if (syl.length) syl[syl.length - 1] = 2;
        i = j;
        continue;
      }
      const sign = chars[j] ?? "";
      if (DEV_LONG_SIGN.test(sign)) { syl.push(2); i = j; }
      else if (DEV_SHORT_SIGN.test(sign)) { syl.push(1); i = j; }
      else { syl.push(1); i = j - 1; }
    } else if (DEV_LONG_VOWEL.test(c)) syl.push(2);
    else if (DEV_SHORT_VOWEL.test(c)) syl.push(1);
    else if ((c === "\u0902" || c === "\u0903") && syl.length) syl[syl.length - 1] = 2;
  }
  return syl.reduce((a, b) => a + b, 0);
}

const DEVANAGARI = /[\u0900-\u097F]/;

/**
 * Seers (kural) are counted as words. Matras (doha) are counted for
 * Devanagari; other scripts fall back to syllables. Syllables are counted per word:
 * Latin script by vowel groups, Brahmic scripts by aksharas, and anything else
 * (for example Urdu, Kashmiri or Sindhi, whose short vowels aren't written)
 * as one per word. All of these are estimates.
 */
export function countUnits(text: string, unit: FormDef["unit"]): number {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (unit === "seers") return words.length;
  return words.reduce((sum, w) => {
    if (unit === "matras" && DEVANAGARI.test(w)) return sum + countMatras(w);
    if (BRAHMIC.test(w)) return sum + countAksharas(w);
    if (LATIN.test(w)) return sum + countWordSyllables(w);
    return sum + (/\p{L}/u.test(w) ? 1 : 0);
  }, 0);
}

export function targetFor(form: FormId, position: number): number | undefined {
  return FORMS[form].pattern?.[position - 1];
}
