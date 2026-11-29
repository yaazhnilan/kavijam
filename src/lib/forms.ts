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

export const LANGUAGES = {
  en: "English",
  ta: "தமிழ் Tamil",
  mixed: "Tamil + English",
} as const;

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

const TAMIL = /[஀-௿]/;

/** Counts syllables for Latin text; counts words (seers) for Tamil or for kural. */
export function countUnits(text: string, unit: FormDef["unit"]): number {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (unit === "seers" || TAMIL.test(text)) return words.length;
  return words.reduce((sum, w) => sum + countWordSyllables(w), 0);
}

export function targetFor(form: FormId, position: number): number | undefined {
  return FORMS[form].pattern?.[position - 1];
}
