import { describe, expect, it } from "vitest";
import { promptForDay } from "@/lib/prompts";
import { countAksharas, countMatras, countUnits, countWordSyllables, FORMS, isLanguage, LANGUAGE_IDS, targetFor } from "@/lib/forms";
import { containsProfanity } from "@/lib/profanity";

describe("syllable counter", () => {
  it.each([
    ["the", 1],
    ["monsoon", 2],
    ["grandmother", 3],
    ["poetry", 3],
    ["rain", 1],
    ["beautiful", 3],
  ])("%s has %i syllables", (word, n) => {
    expect(countWordSyllables(word)).toBe(n);
  });

  it("counts a classic 5-7-5 haiku", () => {
    expect(countUnits("an old silent pond", "syllables")).toBe(5);
    expect(countUnits("a frog jumps into the pond", "syllables")).toBe(7);
    expect(countUnits("splash! silence again", "syllables")).toBe(5);
  });

  it("counts kural seers as words", () => {
    expect(countUnits("அகர முதல எழுத்தெல்லாம் ஆதி", "seers")).toBe(4);
    expect(countUnits("பகவன் முதற்றே உலகு", "seers")).toBe(3);
  });

  it.each([
    ["बारिश", 3], // ba-ri-sha (Hindi drops the last vowel in speech; counts are estimates)
    ["चाँद", 2],
    ["স্বপ্ন", 2], // Bengali: sva-pna
    ["మనసు", 3], // Telugu: ma-na-su
    ["மழை", 2], // Tamil: ma-zhai
    ["நிலவு", 3],
    ["ಮಳೆ", 2], // Kannada
    ["മഴ", 2], // Malayalam
    ["അവൾ", 2], // Malayalam chillu closes a syllable
  ])("%s has about %i syllables", (word, n) => {
    expect(countAksharas(word)).toBe(n);
  });

  it("mixes scripts in one line", () => {
    expect(countUnits("monsoon बारिश", "syllables")).toBe(5);
    expect(countUnits("چاند", "syllables")).toBe(1); // Urdu: one per word as a rough guess
  });
});

describe("languages", () => {
  it("lists English first and all 22 scheduled Indian languages", () => {
    expect(LANGUAGE_IDS[0]).toBe("en");
    expect(LANGUAGE_IDS.filter((l) => l !== "en" && l !== "mixed")).toHaveLength(22);
    expect(isLanguage("hi")).toBe(true);
    expect(isLanguage("xx")).toBe(false);
  });
});

describe("forms", () => {
  it("knows each form's target per line", () => {
    expect(targetFor("haiku", 2)).toBe(7);
    expect(targetFor("kural", 1)).toBe(4);
    expect(targetFor("kural", 2)).toBe(3);
    expect(targetFor("free", 1)).toBeUndefined();
    expect(FORMS.tanka.lines).toBe(5);
  });
});

describe("profanity filter", () => {
  it("flags blocked words but not innocent ones", () => {
    expect(containsProfanity("what the shit")).toBe(true);
    expect(containsProfanity("a quiet evening by the sea")).toBe(false);
    expect(containsProfanity("Scunthorpe assessment")).toBe(false);
  });
});

describe("matras (doha)", () => {
  it.each([
    ["राम", 3], // रा(2) म(1)
    ["कमल", 3], // 1+1+1
    ["संत", 3], // सं(2) त(1)
    ["सत्य", 3], // स(2, before a cluster) य(1)
    ["गुरु", 2],
    ["दुख", 2],
    ["काल", 3],
  ])("%s has %i matras", (w, n) => {
    expect(countMatras(w)).toBe(n);
  });

  it("counts a line of Rahim's doha as 13 + 11 = 24", () => {
    expect(countUnits("रहिमन धागा प्रेम का", "matras")).toBe(13);
    expect(countUnits("मत तोड़ो चटकाय", "matras")).toBe(11);
    expect(countUnits("रहिमन धागा प्रेम का मत तोड़ो चटकाय", "matras")).toBe(24);
  });
});

describe("daily prompt", () => {
  it("is the same all day in India and changes at midnight IST", () => {
    const morning = promptForDay(new Date("2026-12-05T01:00:00Z")); // 6:30 AM IST
    const evening = promptForDay(new Date("2026-12-05T18:00:00Z")); // 11:30 PM IST
    const next = promptForDay(new Date("2026-12-05T18:31:00Z")); // 12:01 AM IST, next day
    expect(morning).toBe(evening);
    expect(next).not.toBe(evening);
  });
});
